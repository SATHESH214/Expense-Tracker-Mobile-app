from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from typing import Optional
from io import StringIO, BytesIO
from datetime import date
import csv

from bson import ObjectId
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from app.database.session import get_database
from app.core.admin_dependencies import get_admin_user
from app.services.activity_log_service import log_activity

router = APIRouter(prefix="/admin", tags=["Admin"])


def serialize_user(user: dict) -> dict:
    return {
        "id": str(user["_id"]),
        "name": user.get("name"),
        "email": user.get("email"),
        "role": user.get("role", "user"),
        "is_active": user.get("is_active", True),
        "created_at": user.get("created_at"),
    }


def serialize_log(log: dict) -> dict:
    return {
        "id": str(log["_id"]),
        "user_id": str(log["user_id"]) if log.get("user_id") else None,
        "action": log.get("action"),
        "module": log.get("module"),
        "details": log.get("details"),
        "created_at": log.get("created_at"),
    }


def serialize_review(review: dict, user: dict) -> dict:
    return {
        "id": str(review["_id"]),
        "user_id": str(review["user_id"]),
        "user_name": user.get("name"),
        "user_email": user.get("email"),
        "rating": review.get("rating"),
        "review_text": review.get("review_text"),
        "created_at": review.get("created_at"),
    }


def get_month_start(target_date: date) -> date:
    return date(target_date.year, target_date.month, 1)


def shift_months(base_date: date, months_back: int) -> date:
    year = base_date.year
    month = base_date.month - months_back

    while month <= 0:
        month += 12
        year -= 1

    return date(year, month, 1)


def to_date_string(value: date | None) -> str | None:
    if value is None:
        return None
    return value.isoformat()


async def get_filtered_users(
    db,
    search: Optional[str] = None,
    role: Optional[str] = None,
    is_active: Optional[bool] = None,
    limit: Optional[int] = None,
):
    query = {}

    if role:
        query["role"] = role

    if is_active is not None:
        query["is_active"] = is_active

    cursor = db.users.find(query).sort("created_at", -1)

    if limit:
        cursor = cursor.limit(limit)

    users = await cursor.to_list(length=limit or None)

    if search and search.strip():
        search_text = search.strip().lower()
        users = [
            user for user in users
            if search_text in (user.get("name") or "").lower()
            or search_text in (user.get("email") or "").lower()
        ]

    return users


async def get_filtered_logs(
    db,
    action: Optional[str] = None,
    module: Optional[str] = None,
    user_id: Optional[str] = None,
    limit: Optional[int] = None,
):
    query = {}

    if action:
        query["action"] = action

    if module:
        query["module"] = module

    if user_id:
        if not ObjectId.is_valid(user_id):
            raise HTTPException(status_code=400, detail="Invalid user id")
        query["user_id"] = ObjectId(user_id)

    cursor = db.activity_logs.find(query).sort("created_at", -1)

    if limit:
        cursor = cursor.limit(limit)

    logs = await cursor.to_list(length=limit or None)
    return logs


async def get_filtered_reviews(
    db,
    user_id: Optional[str] = None,
    rating: Optional[int] = None,
    search: Optional[str] = None,
    limit: Optional[int] = None,
):
    query = {}

    if user_id:
        if not ObjectId.is_valid(user_id):
            raise HTTPException(status_code=400, detail="Invalid user id")
        query["user_id"] = ObjectId(user_id)

    if rating:
        query["rating"] = rating

    reviews_cursor = db.reviews.find(query).sort("created_at", -1)
    if limit:
        reviews_cursor = reviews_cursor.limit(limit)

    reviews = await reviews_cursor.to_list(length=limit or None)

    if search and search.strip():
        search_text = search.strip().lower()
        filtered_rows = []
        for review in reviews:
            user = await db.users.find_one({"_id": review["user_id"]})
            if not user:
                continue

            user_name = (user.get("name") or "").lower()
            user_email = (user.get("email") or "").lower()

            if search_text in user_name or search_text in user_email:
                filtered_rows.append((review, user))
        return filtered_rows

    rows = []
    for review in reviews:
        user = await db.users.find_one({"_id": review["user_id"]})
        if user:
            rows.append((review, user))

    return rows


@router.get("/users")
async def get_all_users(
    search: Optional[str] = Query(default=None),
    role: Optional[str] = Query(default=None),
    is_active: Optional[bool] = Query(default=None),
    limit: int = Query(default=200, ge=1, le=1000),
    db=Depends(get_database),
    admin_user: dict = Depends(get_admin_user)
):
    users = await get_filtered_users(
        db,
        search=search,
        role=role,
        is_active=is_active,
        limit=limit,
    )
    return [serialize_user(user) for user in users]


@router.get("/users/export/csv")
async def export_users_csv(
    search: Optional[str] = Query(default=None),
    role: Optional[str] = Query(default=None),
    is_active: Optional[bool] = Query(default=None),
    db=Depends(get_database),
    admin_user: dict = Depends(get_admin_user)
):
    users = await get_filtered_users(
        db,
        search=search,
        role=role,
        is_active=is_active,
        limit=None,
    )

    output = StringIO()
    writer = csv.writer(output)

    writer.writerow([
        "User ID",
        "Name",
        "Email",
        "Role",
        "Is Active",
        "Created At",
    ])

    for user in users:
        writer.writerow([
            str(user["_id"]),
            user.get("name"),
            user.get("email"),
            user.get("role", "user"),
            user.get("is_active", True),
            user.get("created_at"),
        ])

    output.seek(0)

    await log_activity(
        db=db,
        user_id=str(admin_user["_id"]),
        action="EXPORT_USERS_CSV",
        module="ADMIN",
        details="Exported users CSV"
    )

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": "attachment; filename=admin_users_export.csv"
        },
    )


@router.put("/users/{user_id}/toggle-active")
async def toggle_user_active(
    user_id: str,
    db=Depends(get_database),
    admin_user: dict = Depends(get_admin_user)
):
    if not ObjectId.is_valid(user_id):
        raise HTTPException(status_code=400, detail="Invalid user id")

    user = await db.users.find_one({"_id": ObjectId(user_id)})

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    new_status = not user.get("is_active", True)

    await db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"is_active": new_status}}
    )

    updated_user = await db.users.find_one({"_id": ObjectId(user_id)})

    await log_activity(
        db=db,
        user_id=str(admin_user["_id"]),
        action="TOGGLE_USER_ACTIVE",
        module="ADMIN",
        details=f"Toggled user {updated_user.get('email')} active status to {new_status}"
    )

    return {
        "message": "User status updated successfully",
        "user": serialize_user(updated_user)
    }


@router.delete("/users/{user_id}")
async def delete_user(
    user_id: str,
    db=Depends(get_database),
    admin_user: dict = Depends(get_admin_user)
):
    if not ObjectId.is_valid(user_id):
        raise HTTPException(status_code=400, detail="Invalid user id")

    user = await db.users.find_one({"_id": ObjectId(user_id)})

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    await db.expenses.delete_many({"user_id": ObjectId(user_id)})
    await db.budgets.delete_many({"user_id": ObjectId(user_id)})
    await db.recurring_expenses.delete_many({"user_id": ObjectId(user_id)})
    await db.password_reset_tokens.delete_many({"user_id": ObjectId(user_id)})
    await db.reviews.delete_many({"user_id": ObjectId(user_id)})
    await db.activity_logs.delete_many({"user_id": ObjectId(user_id)})
    await db.users.delete_one({"_id": ObjectId(user_id)})

    await log_activity(
        db=db,
        user_id=str(admin_user["_id"]),
        action="DELETE_USER",
        module="ADMIN",
        details=f"Deleted user {user.get('email')}"
    )

    return {"message": "User deleted successfully"}


@router.get("/analytics")
async def get_global_analytics(
    db=Depends(get_database),
    admin_user: dict = Depends(get_admin_user)
):
    try:
        total_users = await db.users.count_documents({})
        active_users = await db.users.count_documents({"is_active": True})
        total_expenses = await db.expenses.count_documents({})
        total_reviews = await db.reviews.count_documents({})

        expense_docs = await db.expenses.find().to_list(length=None)
        review_docs = await db.reviews.find().to_list(length=None)
        category_docs = await db.categories.find().to_list(length=None)
        activity_docs = await db.activity_logs.find().to_list(length=None)

        total_spending = sum(float(item.get("amount", 0)) for item in expense_docs)
        average_expense_amount = (
            total_spending / total_expenses if total_expenses > 0 else 0
        )

        average_review_rating = (
            sum(int(item.get("rating", 0)) for item in review_docs) / total_reviews
            if total_reviews > 0 else 0
        )

        category_map = {str(cat["_id"]): cat.get("category_name", "Unknown") for cat in category_docs}
        category_stats = {}

        for expense in expense_docs:
            category_id = expense.get("category_id")
            if not category_id:
                continue

            key = str(category_id)
            if key not in category_stats:
                category_stats[key] = {
                    "category": category_map.get(key, "Unknown"),
                    "count": 0,
                    "amount": 0.0,
                }

            category_stats[key]["count"] += 1
            category_stats[key]["amount"] += float(expense.get("amount", 0))

        category_usage = sorted(
            category_stats.values(),
            key=lambda x: x["amount"],
            reverse=True
        )

        top_expense_category = (
            category_usage[0]
            if category_usage
            else {"category": "None", "count": 0, "amount": 0}
        )

        payment_stats = {}
        for expense in expense_docs:
            payment_type = expense.get("payment_type") or "Unknown"
            if payment_type not in payment_stats:
                payment_stats[payment_type] = {
                    "payment_type": payment_type,
                    "count": 0,
                    "amount": 0.0,
                }

            payment_stats[payment_type]["count"] += 1
            payment_stats[payment_type]["amount"] += float(expense.get("amount", 0))

        payment_summary = sorted(
            payment_stats.values(),
            key=lambda x: x["amount"],
            reverse=True
        )

        rating_map = {1: 0, 2: 0, 3: 0, 4: 0, 5: 0}
        for review in review_docs:
            rating = int(review.get("rating", 0))
            if rating in rating_map:
                rating_map[rating] += 1

        rating_distribution = [
            {"rating": 1, "count": rating_map[1]},
            {"rating": 2, "count": rating_map[2]},
            {"rating": 3, "count": rating_map[3]},
            {"rating": 4, "count": rating_map[4]},
            {"rating": 5, "count": rating_map[5]},
        ]

        recent_activity_summary = {
            "logins": sum(1 for log in activity_docs if log.get("action") == "USER_LOGIN"),
            "expense_created": sum(1 for log in activity_docs if log.get("action") == "EXPENSE_CREATED"),
            "expense_updated": sum(1 for log in activity_docs if log.get("action") == "EXPENSE_UPDATED"),
            "expense_deleted": sum(1 for log in activity_docs if log.get("action") == "EXPENSE_DELETED"),
            "report_downloads": sum(
                1 for log in activity_docs
                if log.get("action") in ["REPORT_DOWNLOAD_CSV", "REPORT_DOWNLOAD_PDF"]
            ),
            "receipt_uploads": sum(1 for log in activity_docs if log.get("action") == "RECEIPT_UPLOADED"),
        }

        today = date.today()
        current_month_start = get_month_start(today)

        monthly_expense_trend = []
        for i in range(5, -1, -1):
            month_start = shift_months(current_month_start, i)

            if month_start.month == 12:
                next_month_start = date(month_start.year + 1, 1, 1)
            else:
                next_month_start = date(month_start.year, month_start.month + 1, 1)

            month_start_str = to_date_string(month_start)
            next_month_start_str = to_date_string(next_month_start)

            month_docs = [
                exp for exp in expense_docs
                if exp.get("expense_date") and month_start_str <= exp["expense_date"] < next_month_start_str
            ]

            month_total = sum(float(exp.get("amount", 0)) for exp in month_docs)
            month_count = len(month_docs)

            monthly_expense_trend.append({
                "label": month_start.strftime("%b %Y"),
                "amount": float(month_total),
                "count": int(month_count),
            })

        newest_users = sorted(
            [serialize_user(user) for user in await db.users.find().to_list(length=None)],
            key=lambda x: x.get("created_at") or "",
            reverse=True
        )[:5]

        return {
            "total_users": total_users,
            "active_users": active_users,
            "total_expenses": total_expenses,
            "total_spending": float(total_spending),
            "average_expense_amount": round(float(average_expense_amount), 2),
            "top_expense_category": top_expense_category,
            "payment_summary": payment_summary,
            "total_reviews": total_reviews,
            "average_review_rating": round(float(average_review_rating), 2),
            "category_usage": category_usage,
            "rating_distribution": rating_distribution,
            "recent_activity_summary": recent_activity_summary,
            "monthly_expense_trend": monthly_expense_trend,
            "recent_users": newest_users,
        }

    except Exception as e:
        print("Admin analytics error:", repr(e))
        raise HTTPException(status_code=500, detail=f"Failed to fetch admin analytics: {str(e)}")


@router.get("/activity-logs")
async def get_activity_logs(
    action: Optional[str] = Query(default=None),
    module: Optional[str] = Query(default=None),
    user_id: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    db=Depends(get_database),
    admin_user: dict = Depends(get_admin_user)
):
    logs = await get_filtered_logs(
        db,
        action=action,
        module=module,
        user_id=user_id,
        limit=limit,
    )
    return [serialize_log(log) for log in logs]


@router.get("/activity-logs/export/csv")
async def export_activity_logs_csv(
    action: Optional[str] = Query(default=None),
    module: Optional[str] = Query(default=None),
    user_id: Optional[str] = Query(default=None),
    db=Depends(get_database),
    admin_user: dict = Depends(get_admin_user)
):
    logs = await get_filtered_logs(
        db,
        action=action,
        module=module,
        user_id=user_id,
        limit=None,
    )

    output = StringIO()
    writer = csv.writer(output)

    writer.writerow([
        "Log ID",
        "User ID",
        "Action",
        "Module",
        "Details",
        "Created At",
    ])

    for log in logs:
        writer.writerow([
            str(log["_id"]),
            str(log["user_id"]) if log.get("user_id") else "",
            log.get("action"),
            log.get("module"),
            log.get("details"),
            log.get("created_at"),
        ])

    output.seek(0)

    await log_activity(
        db=db,
        user_id=str(admin_user["_id"]),
        action="EXPORT_ACTIVITY_LOGS_CSV",
        module="ADMIN",
        details="Exported activity logs CSV"
    )

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": "attachment; filename=admin_activity_logs_export.csv"
        },
    )


@router.get("/reviews")
async def get_all_reviews(
    user_id: Optional[str] = Query(default=None),
    rating: Optional[int] = Query(default=None, ge=1, le=5),
    search: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    db=Depends(get_database),
    admin_user: dict = Depends(get_admin_user)
):
    rows = await get_filtered_reviews(db, user_id=user_id, rating=rating, search=search, limit=limit)
    return [serialize_review(review, user) for review, user in rows]


@router.delete("/reviews/{review_id}")
async def delete_review(
    review_id: str,
    db=Depends(get_database),
    admin_user: dict = Depends(get_admin_user)
):
    if not ObjectId.is_valid(review_id):
        raise HTTPException(status_code=400, detail="Invalid review id")

    review = await db.reviews.find_one({"_id": ObjectId(review_id)})

    if not review:
        raise HTTPException(status_code=404, detail="Review not found")

    await db.reviews.delete_one({"_id": ObjectId(review_id)})

    await log_activity(
        db=db,
        user_id=str(admin_user["_id"]),
        action="DELETE_REVIEW_ADMIN",
        module="ADMIN",
        details=f"Deleted review id={review_id}"
    )

    return {"message": "Review deleted successfully"}


@router.get("/reviews/export/csv")
async def export_reviews_csv(
    user_id: Optional[str] = Query(default=None),
    rating: Optional[int] = Query(default=None, ge=1, le=5),
    search: Optional[str] = Query(default=None),
    db=Depends(get_database),
    admin_user: dict = Depends(get_admin_user)
):
    rows = await get_filtered_reviews(db, user_id=user_id, rating=rating, search=search)

    output = StringIO()
    writer = csv.writer(output)

    writer.writerow([
        "Review ID",
        "User ID",
        "User Name",
        "User Email",
        "Rating",
        "Review Text",
        "Created At",
    ])

    for review, user in rows:
        writer.writerow([
            str(review["_id"]),
            str(review["user_id"]),
            user.get("name"),
            user.get("email"),
            review.get("rating"),
            review.get("review_text"),
            review.get("created_at"),
        ])

    output.seek(0)

    await log_activity(
        db=db,
        user_id=str(admin_user["_id"]),
        action="EXPORT_REVIEWS_CSV",
        module="ADMIN",
        details="Exported reviews CSV"
    )

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": "attachment; filename=admin_reviews_export.csv"
        },
    )


@router.get("/reviews/export/pdf")
async def export_reviews_pdf(
    user_id: Optional[str] = Query(default=None),
    rating: Optional[int] = Query(default=None, ge=1, le=5),
    search: Optional[str] = Query(default=None),
    db=Depends(get_database),
    admin_user: dict = Depends(get_admin_user)
):
    rows = await get_filtered_reviews(db, user_id=user_id, rating=rating, search=search)

    buffer = BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=A4)

    width, height = A4
    y = height - 50

    pdf.setFont("Helvetica-Bold", 16)
    pdf.drawString(50, y, "Admin Reviews Report")
    y -= 25

    pdf.setFont("Helvetica", 10)
    pdf.drawString(50, y, f"Total Reviews: {len(rows)}")
    y -= 20

    if rating:
        pdf.drawString(50, y, f"Rating Filter: {rating}")
        y -= 15

    if user_id:
        pdf.drawString(50, y, f"User ID Filter: {user_id}")
        y -= 15

    if search:
        pdf.drawString(50, y, f"Search Filter: {search}")
        y -= 15

    y -= 10

    for review, user in rows:
        if y < 110:
            pdf.showPage()
            y = height - 50

        pdf.setFont("Helvetica-Bold", 11)
        pdf.drawString(50, y, f"Review #{str(review['_id'])} - {user.get('name')} ({user.get('email')})")
        y -= 15

        pdf.setFont("Helvetica", 10)
        pdf.drawString(50, y, f"User ID: {str(review['user_id'])}")
        y -= 14
        pdf.drawString(50, y, f"Rating: {review.get('rating')}/5")
        y -= 14
        pdf.drawString(50, y, f"Created At: {review.get('created_at')}")
        y -= 14

        review_text = review.get("review_text") or ""
        wrapped_lines = [
            review_text[i:i + 95] for i in range(0, len(review_text), 95)
        ]

        pdf.drawString(50, y, "Review:")
        y -= 14

        for line in wrapped_lines[:6]:
            if y < 60:
                pdf.showPage()
                y = height - 50
                pdf.setFont("Helvetica", 10)
            pdf.drawString(60, y, line)
            y -= 13

        y -= 10

    pdf.save()
    buffer.seek(0)

    await log_activity(
        db=db,
        user_id=str(admin_user["_id"]),
        action="EXPORT_REVIEWS_PDF",
        module="ADMIN",
        details="Exported reviews PDF"
    )

    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": "attachment; filename=admin_reviews_export.pdf"
        },
    )