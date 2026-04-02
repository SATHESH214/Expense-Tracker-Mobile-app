from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from datetime import date, timedelta, datetime, timezone
from typing import Optional
from bson import ObjectId
import os
import uuid

from app.database.session import get_database
from app.schemas.expense import ExpenseCreate, ExpenseUpdate, ExpenseResponse
from app.core.dependencies import get_current_user
from app.services.activity_log_service import log_activity

router = APIRouter(prefix="/expenses", tags=["Expenses"])

ALLOWED_MIME_TYPES = {
    "application/pdf": ".pdf",
    "image/jpeg": ".jpg",
    "image/png": ".png",
}

ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png"}
MAX_FILE_SIZE = 5 * 1024 * 1024
DUPLICATE_WINDOW_SECONDS = 10

UPLOAD_DIR = "uploads"
RECEIPT_DIR = os.path.join(UPLOAD_DIR, "receipts")
os.makedirs(RECEIPT_DIR, exist_ok=True)

ALLOWED_PAYMENT_TYPES = {"Cash", "Bank Transfer", "UPI", "Card"}
BANK_REQUIRED_PAYMENT_TYPES = {"Bank Transfer", "UPI", "Card"}
ALLOWED_RECURRING_FREQUENCIES = {"Monthly", "Yearly"}


def normalize_text(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned if cleaned else None


def to_date_string(value) -> str | None:
    if value is None:
        return None
    return value.isoformat()


def to_time_string(value) -> str | None:
    if value is None:
        return None
    return value.isoformat()


def delete_receipt_file(receipt_path: Optional[str]) -> None:
    if not receipt_path:
        return

    normalized_path = receipt_path.replace("\\", "/")
    filename = os.path.basename(normalized_path)
    if not filename:
        return

    safe_path = os.path.join(RECEIPT_DIR, filename)

    if os.path.exists(safe_path):
        try:
            os.remove(safe_path)
        except Exception as e:
            print("Receipt delete error:", repr(e))


def validate_expense_payload(expense: ExpenseCreate | ExpenseUpdate) -> None:
    if expense.payment_type not in ALLOWED_PAYMENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Invalid payment type"
        )

    if expense.payment_type == "Cash":
        if expense.payment_bank:
            raise HTTPException(
                status_code=400,
                detail="Payment bank should not be provided for cash payments"
            )
    else:
        if not normalize_text(expense.payment_bank):
            raise HTTPException(
                status_code=400,
                detail="Payment bank is required for non-cash payments"
            )

    if expense.is_recurring:
        if expense.recurring_frequency not in ALLOWED_RECURRING_FREQUENCIES:
            raise HTTPException(
                status_code=400,
                detail="Recurring frequency must be Monthly or Yearly"
            )
    else:
        if expense.recurring_frequency is not None:
            raise HTTPException(
                status_code=400,
                detail="Recurring frequency should be null when is_recurring is false"
            )


def serialize_expense(expense: dict) -> dict:
    return {
        "id": str(expense["_id"]),
        "user_id": str(expense["user_id"]) if expense.get("user_id") else None,
        "category_id": str(expense["category_id"]) if expense.get("category_id") else None,
        "amount": float(expense.get("amount", 0)),
        "description": expense.get("description"),
        "vendor_name": expense.get("vendor_name"),
        "payment_type": expense.get("payment_type"),
        "payment_bank": expense.get("payment_bank"),
        "payment_by": expense.get("payment_by"),
        "notes": expense.get("notes"),
        "receipt_path": expense.get("receipt_path"),
        "receipt_file_name": expense.get("receipt_file_name"),
        "receipt_mime_type": expense.get("receipt_mime_type"),
        "expense_date": expense.get("expense_date"),
        "expense_time": expense.get("expense_time"),
        "is_recurring": expense.get("is_recurring", False),
        "recurring_frequency": expense.get("recurring_frequency"),
        "created_at": expense.get("created_at"),
        "updated_at": expense.get("updated_at"),
    }


@router.post("/", response_model=ExpenseResponse)
async def create_expense(
    expense: ExpenseCreate,
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    try:
        if not ObjectId.is_valid(expense.category_id):
            raise HTTPException(status_code=400, detail="Invalid category id")

        validate_expense_payload(expense)

        normalized_vendor_name = normalize_text(expense.vendor_name)
        normalized_notes = normalize_text(expense.notes)
        normalized_description = normalize_text(expense.description)
        normalized_payment_by = normalize_text(expense.payment_by)
        normalized_payment_bank = normalize_text(expense.payment_bank)

        expense_date_str = to_date_string(expense.expense_date)
        expense_time_str = to_time_string(expense.expense_time)

        category_object_id = ObjectId(expense.category_id)

        category = await db.categories.find_one({"_id": category_object_id})
        if not category:
            raise HTTPException(status_code=404, detail="Category not found")

        recent_threshold = datetime.now(timezone.utc) - timedelta(seconds=DUPLICATE_WINDOW_SECONDS)

        existing_expense = await db.expenses.find_one({
            "user_id": current_user["_id"],
            "category_id": category_object_id,
            "amount": float(expense.amount),
            "expense_date": expense_date_str,
            "vendor_name": normalized_vendor_name,
            "payment_type": expense.payment_type,
            "payment_bank": normalized_payment_bank,
            "payment_by": normalized_payment_by,
            "notes": normalized_notes,
            "description": normalized_description,
            "expense_time": expense_time_str,
            "is_recurring": expense.is_recurring,
            "recurring_frequency": expense.recurring_frequency,
            "created_at": {"$gte": recent_threshold},
        })

        if existing_expense:
            raise HTTPException(
                status_code=409,
                detail="Duplicate expense detected. This expense was already saved a moment ago."
            )

        now = datetime.now(timezone.utc)

        new_expense = {
            "user_id": current_user["_id"],
            "category_id": category_object_id,
            "amount": float(expense.amount),
            "description": normalized_description,
            "vendor_name": normalized_vendor_name,
            "payment_type": expense.payment_type,
            "payment_bank": normalized_payment_bank,
            "payment_by": normalized_payment_by,
            "notes": normalized_notes,
            "receipt_path": expense.receipt_path,
            "receipt_file_name": expense.receipt_file_name,
            "receipt_mime_type": expense.receipt_mime_type,
            "expense_date": expense_date_str,
            "expense_time": expense_time_str,
            "is_recurring": expense.is_recurring,
            "recurring_frequency": expense.recurring_frequency,
            "created_at": now,
            "updated_at": now,
        }

        result = await db.expenses.insert_one(new_expense)
        created_expense = await db.expenses.find_one({"_id": result.inserted_id})

        try:
            await log_activity(
                db=db,
                user_id=str(current_user["_id"]),
                action="EXPENSE_CREATED",
                module="EXPENSES",
                details=(
                    f"Expense created: id={str(created_expense['_id'])}, amount={created_expense['amount']}, "
                    f"category_id={str(created_expense['category_id'])}, payment_type={created_expense['payment_type']}, "
                    f"payment_bank={created_expense['payment_bank']}, payment_by={created_expense['payment_by']}, "
                    f"is_recurring={created_expense['is_recurring']}, recurring_frequency={created_expense['recurring_frequency']}"
                )
            )
        except Exception as log_error:
            print("Expense log activity error:", repr(log_error))

        return serialize_expense(created_expense)

    except HTTPException:
        raise
    except Exception as e:
        print("Create expense error:", repr(e))
        raise HTTPException(status_code=500, detail=f"Create expense failed: {str(e)}")


@router.post("/{expense_id}/receipt", response_model=ExpenseResponse)
async def upload_expense_receipt(
    expense_id: str,
    receipt: UploadFile = File(...),
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    if not ObjectId.is_valid(expense_id):
        raise HTTPException(status_code=400, detail="Invalid expense id")

    db_expense = await db.expenses.find_one({
        "_id": ObjectId(expense_id),
        "user_id": current_user["_id"]
    })

    if not db_expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    original_filename = receipt.filename or ""
    original_ext = os.path.splitext(original_filename)[1].lower()

    if receipt.content_type not in ALLOWED_MIME_TYPES and original_ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, JPG, JPEG, and PNG files are allowed"
        )

    file_bytes = await receipt.read()

    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail="File size must not exceed 5 MB"
        )

    if receipt.content_type in ALLOWED_MIME_TYPES:
        ext = ALLOWED_MIME_TYPES[receipt.content_type]
    elif original_ext in ALLOWED_EXTENSIONS:
        ext = ".jpg" if original_ext == ".jpeg" else original_ext
    else:
        raise HTTPException(status_code=400, detail="Invalid file type")

    safe_filename = f"{uuid.uuid4().hex}{ext}"
    file_path = os.path.join(RECEIPT_DIR, safe_filename)

    with open(file_path, "wb") as f:
        f.write(file_bytes)

    delete_receipt_file(db_expense.get("receipt_path"))

    await db.expenses.update_one(
        {"_id": ObjectId(expense_id)},
        {
            "$set": {
                "receipt_path": f"/uploads/receipts/{safe_filename}",
                "receipt_file_name": original_filename,
                "receipt_mime_type": receipt.content_type,
                "updated_at": datetime.now(timezone.utc),
            }
        }
    )

    updated_expense = await db.expenses.find_one({"_id": ObjectId(expense_id)})

    await log_activity(
        db=db,
        user_id=str(current_user["_id"]),
        action="RECEIPT_UPLOADED",
        module="EXPENSES",
        details=f"Receipt uploaded for expense id={expense_id}, file={original_filename}"
    )

    return serialize_expense(updated_expense)


@router.get("/", response_model=list[ExpenseResponse])
async def get_expenses(
    filter: str = Query(default="all"),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    category_id: Optional[str] = Query(default=None),
    payment_type: Optional[str] = Query(default=None),
    payment_bank: Optional[str] = Query(default=None),
    payment_by: Optional[str] = Query(default=None),
    is_recurring: Optional[bool] = Query(default=None),
    search: Optional[str] = Query(default=None),
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    query: dict = {"user_id": current_user["_id"]}

    today = date.today()
    date_filter = {}

    if filter == "today":
        date_filter["$eq"] = today.isoformat()
    elif filter == "week":
        start_of_week = today - timedelta(days=today.weekday())
        date_filter["$gte"] = start_of_week.isoformat()
        date_filter["$lte"] = today.isoformat()
    elif filter == "month":
        start_of_month = today.replace(day=1)
        date_filter["$gte"] = start_of_month.isoformat()
        date_filter["$lte"] = today.isoformat()

    if start_date:
        date_filter["$gte"] = start_date.isoformat()

    if end_date:
        date_filter["$lte"] = end_date.isoformat()

    if date_filter:
        query["expense_date"] = date_filter

    if category_id:
        if not ObjectId.is_valid(category_id):
            raise HTTPException(status_code=400, detail="Invalid category id")
        query["category_id"] = ObjectId(category_id)

    if payment_type:
        query["payment_type"] = payment_type

    if payment_bank:
        query["payment_bank"] = payment_bank

    if payment_by and payment_by.strip():
        query["payment_by"] = payment_by.strip()

    if is_recurring is not None:
        query["is_recurring"] = is_recurring

    if search and search.strip():
        search_text = search.strip()
        query["$or"] = [
            {"vendor_name": {"$regex": search_text, "$options": "i"}},
            {"notes": {"$regex": search_text, "$options": "i"}},
            {"description": {"$regex": search_text, "$options": "i"}},
            {"payment_by": {"$regex": search_text, "$options": "i"}},
            {"payment_bank": {"$regex": search_text, "$options": "i"}},
        ]

    expenses = await db.expenses.find(query).sort([
        ("expense_date", -1),
        ("expense_time", -1),
        ("created_at", -1),
    ]).to_list(length=None)

    return [serialize_expense(expense) for expense in expenses]


@router.get("/{expense_id}", response_model=ExpenseResponse)
async def get_expense_by_id(
    expense_id: str,
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    if not ObjectId.is_valid(expense_id):
        raise HTTPException(status_code=400, detail="Invalid expense id")

    db_expense = await db.expenses.find_one({
        "_id": ObjectId(expense_id),
        "user_id": current_user["_id"]
    })

    if not db_expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    return serialize_expense(db_expense)


@router.put("/{expense_id}", response_model=ExpenseResponse)
async def update_expense(
    expense_id: str,
    expense: ExpenseUpdate,
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    if not ObjectId.is_valid(expense_id):
        raise HTTPException(status_code=400, detail="Invalid expense id")

    if not ObjectId.is_valid(expense.category_id):
        raise HTTPException(status_code=400, detail="Invalid category id")

    validate_expense_payload(expense)

    db_expense = await db.expenses.find_one({
        "_id": ObjectId(expense_id),
        "user_id": current_user["_id"]
    })

    if not db_expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    category = await db.categories.find_one({"_id": ObjectId(expense.category_id)})
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    receipt_path = expense.receipt_path
    if db_expense.get("receipt_path") and not receipt_path:
        delete_receipt_file(db_expense.get("receipt_path"))

    update_data = {
        "category_id": ObjectId(expense.category_id),
        "amount": float(expense.amount),
        "description": normalize_text(expense.description),
        "vendor_name": normalize_text(expense.vendor_name),
        "payment_type": expense.payment_type,
        "payment_bank": normalize_text(expense.payment_bank),
        "payment_by": normalize_text(expense.payment_by),
        "notes": normalize_text(expense.notes),
        "receipt_path": receipt_path,
        "receipt_file_name": expense.receipt_file_name,
        "receipt_mime_type": expense.receipt_mime_type,
        "expense_date": to_date_string(expense.expense_date),
        "expense_time": to_time_string(expense.expense_time),
        "is_recurring": expense.is_recurring,
        "recurring_frequency": expense.recurring_frequency,
        "updated_at": datetime.now(timezone.utc),
    }

    await db.expenses.update_one(
        {"_id": ObjectId(expense_id)},
        {"$set": update_data}
    )

    updated_expense = await db.expenses.find_one({"_id": ObjectId(expense_id)})

    await log_activity(
        db=db,
        user_id=str(current_user["_id"]),
        action="EXPENSE_UPDATED",
        module="EXPENSES",
        details=(
            f"Expense updated: id={expense_id}, amount={updated_expense['amount']}, "
            f"category_id={str(updated_expense['category_id'])}, payment_type={updated_expense['payment_type']}, "
            f"payment_bank={updated_expense['payment_bank']}, payment_by={updated_expense['payment_by']}, "
            f"is_recurring={updated_expense['is_recurring']}, recurring_frequency={updated_expense['recurring_frequency']}"
        )
    )

    return serialize_expense(updated_expense)


@router.delete("/{expense_id}")
async def delete_expense(
    expense_id: str,
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    if not ObjectId.is_valid(expense_id):
        raise HTTPException(status_code=400, detail="Invalid expense id")

    db_expense = await db.expenses.find_one({
        "_id": ObjectId(expense_id),
        "user_id": current_user["_id"]
    })

    if not db_expense:
        raise HTTPException(status_code=404, detail="Expense not found")

    delete_receipt_file(db_expense.get("receipt_path"))

    await db.expenses.delete_one({"_id": ObjectId(expense_id)})

    await log_activity(
        db=db,
        user_id=str(current_user["_id"]),
        action="EXPENSE_DELETED",
        module="EXPENSES",
        details=(
            f"Expense deleted: id={expense_id}, amount={db_expense['amount']}, "
            f"category_id={str(db_expense['category_id'])}"
        )
    )

    return {"message": "Expense deleted"} 