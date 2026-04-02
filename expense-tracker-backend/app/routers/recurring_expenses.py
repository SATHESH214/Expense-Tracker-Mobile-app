from fastapi import APIRouter, Depends, HTTPException, Query
from datetime import date, timedelta, datetime, timezone
import calendar
from bson import ObjectId

from app.database.session import get_database
from app.schemas.recurring_expense import (
    RecurringExpenseCreate,
    RecurringExpenseUpdate,
)
from app.core.dependencies import get_current_user
from app.services.activity_log_service import log_activity

router = APIRouter(prefix="/recurring-expenses", tags=["Recurring Expenses"])


def to_date_string(value) -> str | None:
    if value is None:
        return None
    return value.isoformat()


def parse_date_string(value: str | None) -> date | None:
    if value is None:
        return None
    return date.fromisoformat(value)


def add_months_safe(source_date: date, months: int) -> date:
    month_index = source_date.month - 1 + months
    year = source_date.year + month_index // 12
    month = month_index % 12 + 1
    last_day = calendar.monthrange(year, month)[1]
    day = min(source_date.day, last_day)
    return date(year, month, day)


def add_years_safe(source_date: date, years: int) -> date:
    target_year = source_date.year + years
    last_day = calendar.monthrange(target_year, source_date.month)[1]
    day = min(source_date.day, last_day)
    return date(target_year, source_date.month, day)


def get_next_due_date(current_due_date: date, frequency: str) -> date:
    frequency_value = (frequency or "").strip().lower()

    if frequency_value == "weekly":
        return current_due_date + timedelta(days=7)

    if frequency_value == "monthly":
        return add_months_safe(current_due_date, 1)

    if frequency_value == "yearly":
        return add_years_safe(current_due_date, 1)

    raise HTTPException(
        status_code=400,
        detail="Unsupported recurring frequency. Allowed: weekly, monthly, yearly"
    )


def build_next_billing_preview(next_due_date_str: str | None, frequency: str | None) -> str | None:
    due_date = parse_date_string(next_due_date_str)
    if due_date is None:
        return None

    try:
        return get_next_due_date(due_date, frequency or "").isoformat()
    except Exception:
        return None


def serialize_recurring_expense(item: dict) -> dict:
    next_due_date = item.get("next_due_date")
    frequency = item.get("frequency")

    return {
        "id": str(item["_id"]),
        "user_id": str(item["user_id"]) if item.get("user_id") else None,
        "category_id": str(item["category_id"]) if item.get("category_id") else None,
        "amount": float(item.get("amount", 0)),
        "description": item.get("description"),
        "frequency": frequency,
        "next_due_date": next_due_date,
        "next_billing_preview": build_next_billing_preview(next_due_date, frequency),
        "reminder_days_before": item.get("reminder_days_before"),
        "is_active": item.get("is_active", True),
        "last_processed_date": item.get("last_processed_date"),
        "created_at": item.get("created_at"),
        "updated_at": item.get("updated_at"),
    }


async def validate_category_exists(db, category_id: str):
    if not ObjectId.is_valid(category_id):
        raise HTTPException(status_code=400, detail="Invalid category id")

    category_object_id = ObjectId(category_id)
    category = await db.categories.find_one({"_id": category_object_id})
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    return category_object_id


@router.post("/")
async def create_recurring_expense(
    recurring: RecurringExpenseCreate,
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    try:
        frequency_value = (recurring.frequency or "").strip().lower()

        if frequency_value not in {"weekly", "monthly", "yearly"}:
            raise HTTPException(
                status_code=400,
                detail="Frequency must be weekly, monthly, or yearly"
            )

        if recurring.reminder_days_before not in {0, 1, 3}:
            raise HTTPException(
                status_code=400,
                detail="Reminder days before must be 0, 1, or 3"
            )

        category_object_id = await validate_category_exists(db, recurring.category_id)

        now = datetime.now(timezone.utc)
        new_item = {
            "user_id": current_user["_id"],
            "category_id": category_object_id,
            "amount": float(recurring.amount),
            "description": recurring.description,
            "frequency": frequency_value,
            "next_due_date": to_date_string(recurring.next_due_date),
            "reminder_days_before": recurring.reminder_days_before,
            "is_active": True,
            "last_processed_date": None,
            "created_at": now,
            "updated_at": now,
        }

        result = await db.recurring_expenses.insert_one(new_item)
        created_item = await db.recurring_expenses.find_one({"_id": result.inserted_id})

        await log_activity(
            db=db,
            user_id=str(current_user["_id"]),
            action="CREATE_RECURRING_EXPENSE",
            module="RECURRING_EXPENSES",
            details=f"Created recurring expense id={str(created_item['_id'])}, frequency={created_item['frequency']}"
        )

        return serialize_recurring_expense(created_item)

    except HTTPException:
        raise
    except Exception as e:
        print("Create recurring expense error:", repr(e))
        raise HTTPException(status_code=500, detail=f"Create recurring expense failed: {str(e)}")


@router.get("/")
async def get_recurring_expenses(
    active_only: bool = Query(default=False),
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    query = {"user_id": current_user["_id"]}

    if active_only:
        query["is_active"] = True

    items = await db.recurring_expenses.find(query).sort("next_due_date", 1).to_list(length=None)
    return [serialize_recurring_expense(item) for item in items]


@router.get("/upcoming")
async def get_upcoming_recurring_expenses(
    days: int = Query(default=30, ge=1, le=365),
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    today_str = date.today().isoformat()
    end_date_str = (date.today() + timedelta(days=days)).isoformat()

    query = {
        "user_id": current_user["_id"],
        "is_active": True,
        "next_due_date": {
            "$gte": today_str,
            "$lte": end_date_str,
        }
    }

    items = await db.recurring_expenses.find(query).sort("next_due_date", 1).to_list(length=None)
    return [serialize_recurring_expense(item) for item in items]


@router.put("/{item_id}")
async def update_recurring_expense(
    item_id: str,
    recurring: RecurringExpenseUpdate,
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    try:
        if not ObjectId.is_valid(item_id):
            raise HTTPException(status_code=400, detail="Invalid recurring expense id")

        item = await db.recurring_expenses.find_one({
            "_id": ObjectId(item_id),
            "user_id": current_user["_id"]
        })

        if not item:
            raise HTTPException(status_code=404, detail="Recurring expense not found")

        frequency_value = (recurring.frequency or "").strip().lower()

        if frequency_value not in {"weekly", "monthly", "yearly"}:
            raise HTTPException(
                status_code=400,
                detail="Frequency must be weekly, monthly, or yearly"
            )

        if recurring.reminder_days_before not in {0, 1, 3}:
            raise HTTPException(
                status_code=400,
                detail="Reminder days before must be 0, 1, or 3"
            )

        category_object_id = await validate_category_exists(db, recurring.category_id)

        update_data = {
            "category_id": category_object_id,
            "amount": float(recurring.amount),
            "description": recurring.description,
            "frequency": frequency_value,
            "next_due_date": to_date_string(recurring.next_due_date),
            "reminder_days_before": recurring.reminder_days_before,
            "is_active": recurring.is_active,
            "updated_at": datetime.now(timezone.utc),
        }

        await db.recurring_expenses.update_one(
            {"_id": ObjectId(item_id)},
            {"$set": update_data}
        )

        updated_item = await db.recurring_expenses.find_one({"_id": ObjectId(item_id)})

        await log_activity(
            db=db,
            user_id=str(current_user["_id"]),
            action="UPDATE_RECURRING_EXPENSE",
            module="RECURRING_EXPENSES",
            details=f"Updated recurring expense id={item_id}, frequency={updated_item['frequency']}"
        )

        return serialize_recurring_expense(updated_item)

    except HTTPException:
        raise
    except Exception as e:
        print("Update recurring expense error:", repr(e))
        raise HTTPException(status_code=500, detail=f"Update recurring expense failed: {str(e)}")


@router.patch("/{item_id}/toggle")
async def toggle_recurring_expense_status(
    item_id: str,
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    if not ObjectId.is_valid(item_id):
        raise HTTPException(status_code=400, detail="Invalid recurring expense id")

    item = await db.recurring_expenses.find_one({
        "_id": ObjectId(item_id),
        "user_id": current_user["_id"]
    })

    if not item:
        raise HTTPException(status_code=404, detail="Recurring expense not found")

    new_status = not item.get("is_active", True)

    await db.recurring_expenses.update_one(
        {"_id": ObjectId(item_id)},
        {
            "$set": {
                "is_active": new_status,
                "updated_at": datetime.now(timezone.utc),
            }
        }
    )

    await log_activity(
        db=db,
        user_id=str(current_user["_id"]),
        action="TOGGLE_RECURRING_EXPENSE",
        module="RECURRING_EXPENSES",
        details=f"Toggled recurring expense id={item_id} to is_active={new_status}"
    )

    return {
        "message": "Recurring expense status updated successfully",
        "id": item_id,
        "is_active": new_status,
    }


@router.delete("/{item_id}")
async def delete_recurring_expense(
    item_id: str,
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    if not ObjectId.is_valid(item_id):
        raise HTTPException(status_code=400, detail="Invalid recurring expense id")

    item = await db.recurring_expenses.find_one({
        "_id": ObjectId(item_id),
        "user_id": current_user["_id"]
    })

    if not item:
        raise HTTPException(status_code=404, detail="Recurring expense not found")

    await db.recurring_expenses.delete_one({"_id": ObjectId(item_id)})

    await log_activity(
        db=db,
        user_id=str(current_user["_id"]),
        action="DELETE_RECURRING_EXPENSE",
        module="RECURRING_EXPENSES",
        details=f"Deleted recurring expense id={item_id}"
    )

    return {"message": "Recurring expense deleted"}


@router.post("/process-due")
async def process_due_recurring_expenses(
    process_all_overdue: bool = Query(default=True),
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    try:
        today = date.today()
        today_str = today.isoformat()

        due_items = await db.recurring_expenses.find({
            "user_id": current_user["_id"],
            "is_active": True,
            "next_due_date": {"$lte": today_str}
        }).sort("next_due_date", 1).to_list(length=None)

        created_count = 0
        skipped_duplicates = 0
        processed_items = 0
        processed_occurrences = 0

        for item in due_items:
            current_due_date = parse_date_string(item.get("next_due_date"))
            if current_due_date is None:
                continue

            last_processed_due_date = None

            while current_due_date <= today:
                current_due_date_str = current_due_date.isoformat()

                duplicate_query = {
                    "user_id": current_user["_id"],
                    "category_id": item["category_id"],
                    "amount": float(item["amount"]),
                    "expense_date": current_due_date_str,
                    "description": item.get("description"),
                    "is_recurring": True,
                    "recurring_frequency": item["frequency"].title(),
                }

                existing_expense = await db.expenses.find_one(duplicate_query)

                if existing_expense:
                    skipped_duplicates += 1
                else:
                    now = datetime.now(timezone.utc)
                    new_expense = {
                        "user_id": current_user["_id"],
                        "category_id": item["category_id"],
                        "amount": float(item["amount"]),
                        "description": item.get("description"),
                        "vendor_name": None,
                        "payment_type": "Cash",
                        "payment_bank": None,
                        "payment_by": None,
                        "notes": None,
                        "receipt_path": None,
                        "receipt_file_name": None,
                        "receipt_mime_type": None,
                        "expense_date": current_due_date_str,
                        "expense_time": None,
                        "is_recurring": True,
                        "recurring_frequency": item["frequency"].title(),
                        "created_at": now,
                        "updated_at": now,
                    }
                    await db.expenses.insert_one(new_expense)
                    created_count += 1

                processed_occurrences += 1
                last_processed_due_date = current_due_date_str
                current_due_date = get_next_due_date(current_due_date, item["frequency"])

                if not process_all_overdue:
                    break

            if last_processed_due_date is not None:
                await db.recurring_expenses.update_one(
                    {"_id": item["_id"]},
                    {
                        "$set": {
                            "next_due_date": current_due_date.isoformat(),
                            "last_processed_date": last_processed_due_date,
                            "updated_at": datetime.now(timezone.utc),
                        }
                    }
                )
                processed_items += 1

        await log_activity(
            db=db,
            user_id=str(current_user["_id"]),
            action="PROCESS_DUE_RECURRING_EXPENSES",
            module="RECURRING_EXPENSES",
            details=(
                f"Processed due recurring expenses. "
                f"items={processed_items}, occurrences={processed_occurrences}, "
                f"created={created_count}, skipped_duplicates={skipped_duplicates}"
            )
        )

        return {
            "message": "Due recurring expenses processed successfully",
            "processed_items": processed_items,
            "processed_occurrences": processed_occurrences,
            "created_expenses": created_count,
            "skipped_duplicates": skipped_duplicates,
        }

    except Exception as e:
        print("Process recurring expenses error:", repr(e))
        raise HTTPException(status_code=500, detail=f"Process due recurring expenses failed: {str(e)}")