from datetime import date, timedelta
from fastapi import APIRouter, Depends, Query, HTTPException

from app.database.session import get_database
from app.core.dependencies import get_current_user

router = APIRouter(prefix="/analytics", tags=["Analytics"])


def get_date_range(period: str):
    today = date.today()

    if period == "today":
        return today, today

    if period == "week":
        start_date = today - timedelta(days=today.weekday())
        return start_date, today

    if period == "month":
        start_date = today.replace(day=1)
        return start_date, today

    if period == "year":
        start_date = today.replace(month=1, day=1)
        return start_date, today

    if period == "all":
        return date(2000, 1, 1), today

    start_date = today.replace(day=1)
    return start_date, today


def safe_float(value) -> float:
    return float(value or 0)


def to_date_string(value: date | None) -> str | None:
    if value is None:
        return None
    return value.isoformat()


def previous_month_same_day_or_last(day_source: date) -> date:
    if day_source.month == 1:
        prev_year = day_source.year - 1
        prev_month = 12
    else:
        prev_year = day_source.year
        prev_month = day_source.month - 1

    if prev_month == 12:
        next_month_start = date(prev_year + 1, 1, 1)
    else:
        next_month_start = date(prev_year, prev_month + 1, 1)

    prev_month_last_day = next_month_start - timedelta(days=1)
    target_day = min(day_source.day, prev_month_last_day.day)
    return date(prev_year, prev_month, target_day)


def get_month_window(target: date):
    start = target.replace(day=1)
    if start.month == 12:
        next_start = date(start.year + 1, 1, 1)
    else:
        next_start = date(start.year, start.month + 1, 1)
    end = next_start - timedelta(days=1)
    return start, end, next_start


def serialize_recent_transaction(expense: dict, category_map: dict) -> dict:
    return {
        "id": str(expense["_id"]),
        "amount": safe_float(expense.get("amount")),
        "description": expense.get("description"),
        "vendor_name": expense.get("vendor_name"),
        "expense_date": expense.get("expense_date"),
        "payment_type": expense.get("payment_type"),
        "payment_bank": expense.get("payment_bank"),
        "payment_by": expense.get("payment_by"),
        "is_recurring": bool(expense.get("is_recurring", False)),
        "category": category_map.get(expense.get("category_id"), "Unknown"),
    }


@router.get("/summary")
async def get_expense_summary(
    period: str = Query(default="month"),
    month: int = Query(default=None),
    year: int = Query(default=None),
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    try:
        if month and year:
            start_date = date(year, month, 1)
            if month == 12:
                end_date = date(year + 1, 1, 1) - timedelta(days=1)
            else:
                end_date = date(year, month + 1, 1) - timedelta(days=1)
        else:
            start_date, end_date = get_date_range(period)
            
        start_date_str = to_date_string(start_date)
        end_date_str = to_date_string(end_date)

        expenses = await db.expenses.find({
            "user_id": current_user["_id"],
            "expense_date": {
                "$gte": start_date_str,
                "$lte": end_date_str,
            }
        }).to_list(length=None)

        category_ids = list({
            expense["category_id"]
            for expense in expenses
            if expense.get("category_id") is not None
        })

        categories = []
        if category_ids:
            categories = await db.categories.find({
                "_id": {"$in": category_ids}
            }).to_list(length=None)

        category_map = {
            category["_id"]: category.get("category_name", "Unknown")
            for category in categories
        }

        total_spent = sum(safe_float(item.get("amount")) for item in expenses)
        total_count = len(expenses)
        average_spent = total_spent / total_count if total_count > 0 else 0

        category_totals = {}
        for expense in expenses:
            category_id = expense.get("category_id")
            category_name = category_map.get(category_id, "Unknown")
            category_totals[category_name] = category_totals.get(category_name, 0) + safe_float(expense.get("amount"))

        sorted_categories = sorted(
            category_totals.items(),
            key=lambda x: x[1],
            reverse=True
        )

        top_category = (
            {
                "name": sorted_categories[0][0],
                "amount": float(sorted_categories[0][1]),
            }
            if sorted_categories else
            {
                "name": "None",
                "amount": 0,
            }
        )

        payment_totals = {}
        for expense in expenses:
            payment_type = expense.get("payment_type") or "Unknown"
            payment_totals[payment_type] = payment_totals.get(payment_type, 0) + safe_float(expense.get("amount"))

        payment_summary = [
            {
                "payment_type": key,
                "amount": float(value),
            }
            for key, value in sorted(payment_totals.items(), key=lambda x: x[1], reverse=True)
        ]

        category_breakdown = [
            {
                "category": key,
                "amount": float(value),
            }
            for key, value in sorted(category_totals.items(), key=lambda x: x[1], reverse=True)
        ]

        bank_totals = {}
        for expense in expenses:
            payment_bank = expense.get("payment_bank")
            if payment_bank:
                bank_totals[payment_bank] = bank_totals.get(payment_bank, 0) + safe_float(expense.get("amount"))

        bank_summary = [
            {
                "payment_bank": key,
                "amount": float(value),
            }
            for key, value in sorted(bank_totals.items(), key=lambda x: x[1], reverse=True)
        ]

        payment_by_totals = {}
        for expense in expenses:
            payment_by = expense.get("payment_by")
            if payment_by:
                payment_by_totals[payment_by] = payment_by_totals.get(payment_by, 0) + safe_float(expense.get("amount"))

        expense_by_person = [
            {
                "payment_by": key,
                "amount": float(value),
            }
            for key, value in sorted(payment_by_totals.items(), key=lambda x: x[1], reverse=True)
        ]

        recurring_vs_one_time = {
            "recurring": round(
                sum(safe_float(item.get("amount")) for item in expenses if item.get("is_recurring")),
                2
            ),
            "one_time": round(
                sum(safe_float(item.get("amount")) for item in expenses if not item.get("is_recurring")),
                2
            ),
        }

        if month and year:
            current_month_start_str = to_date_string(date(year, month, 1))
            if month == 12:
                today_str = to_date_string(date(year + 1, 1, 1) - timedelta(days=1))
            else:
                today_str = to_date_string(date(year, month + 1, 1) - timedelta(days=1))
        else:
            current_month_start_str = to_date_string(date.today().replace(day=1))
            today_str = to_date_string(date.today())

        current_month_recurring_expenses = await db.expenses.find({
            "user_id": current_user["_id"],
            "expense_date": {
                "$gte": current_month_start_str,
                "$lte": today_str,
            },
            "is_recurring": True,
        }).to_list(length=None)

        monthly_recurring_total = sum(
            safe_float(item.get("amount")) for item in current_month_recurring_expenses
        )

        recurring_category_totals = {}
        for expense in expenses:
            if expense.get("is_recurring"):
                category_name = category_map.get(expense.get("category_id"), "Unknown")
                recurring_category_totals[category_name] = recurring_category_totals.get(category_name, 0) + safe_float(expense.get("amount"))

        recurring_category_breakdown = [
            {
                "category": key,
                "amount": float(value),
            }
            for key, value in sorted(recurring_category_totals.items(), key=lambda x: x[1], reverse=True)
        ]

        payment_mode_breakdown = {
            "cash": round(
                sum(safe_float(item.get("amount")) for item in expenses if item.get("payment_type") == "Cash"),
                2
            ),
            "bank": round(
                sum(
                    safe_float(item.get("amount"))
                    for item in expenses
                    if item.get("payment_type") in ["Bank Transfer", "Card"]
                ),
                2
            ),
            "upi": round(
                sum(safe_float(item.get("amount")) for item in expenses if item.get("payment_type") == "UPI"),
                2
            ),
        }

        upcoming_expenses = await db.expenses.find({
            "user_id": current_user["_id"],
            "is_recurring": True,
            "expense_date": {"$gte": today_str},
        }).sort("expense_date", 1).limit(10).to_list(length=10)

        upcoming_recurring_payments = [
            {
                "id": str(item["_id"]),
                "vendor_name": item.get("vendor_name"),
                "description": item.get("description"),
                "amount": safe_float(item.get("amount")),
                "expense_date": item.get("expense_date"),
                "recurring_frequency": item.get("recurring_frequency"),
                "category": category_map.get(item.get("category_id"), "Unknown"),
            }
            for item in upcoming_expenses
        ]

        day_totals = {}
        for expense in expenses:
            expense_day = expense.get("expense_date")
            if expense_day:
                day_totals[expense_day] = day_totals.get(expense_day, 0) + safe_float(expense.get("amount"))

        highest_spending_day = (
            {
                "date": max(day_totals, key=day_totals.get),
                "amount": round(float(max(day_totals.values())), 2),
            }
            if day_totals else
            {
                "date": None,
                "amount": 0,
            }
        )

        recent_expenses = sorted(
            expenses,
            key=lambda x: (x.get("expense_date") or "", str(x.get("_id"))),
            reverse=True
        )[:5]

        recent_transactions = [
            serialize_recent_transaction(item, category_map)
            for item in recent_expenses
        ]

        category_trend = []
        for category_name, amount_value in sorted(category_totals.items(), key=lambda x: x[1], reverse=True)[:5]:
            category_trend.append({
                "category": category_name,
                "amount": round(float(amount_value), 2),
            })

        return {
            "period": period,
            "start_date": start_date_str,
            "end_date": end_date_str,
            "total_spent": round(total_spent, 2),
            "total_count": total_count,
            "average_spent": round(average_spent, 2),
            "top_category": top_category,
            "payment_summary": payment_summary,
            "category_breakdown": category_breakdown,
            "bank_summary": bank_summary,
            "expense_by_person": expense_by_person,
            "recurring_vs_one_time": recurring_vs_one_time,
            "monthly_recurring_total": round(float(monthly_recurring_total or 0), 2),
            "recurring_category_breakdown": recurring_category_breakdown,
            "payment_mode_breakdown": payment_mode_breakdown,
            "upcoming_recurring_payments": upcoming_recurring_payments,
            "highest_spending_day": highest_spending_day,
            "recent_transactions": recent_transactions,
            "category_trend": category_trend,
        }

    except Exception as e:
        print("Analytics summary error:", repr(e))
        raise HTTPException(status_code=500, detail=f"Failed to fetch analytics summary: {str(e)}")


@router.get("/monthly-trend")
async def get_monthly_trend(
    months: int = Query(default=6, ge=1, le=12),
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    try:
        today = date.today()
        results = []

        for i in range(months - 1, -1, -1):
            month_anchor = date(today.year, today.month, 1)

            year = month_anchor.year
            month = month_anchor.month - i
            while month <= 0:
                month += 12
                year -= 1

            start_date = date(year, month, 1)

            if month == 12:
                next_start = date(year + 1, 1, 1)
            else:
                next_start = date(year, month + 1, 1)

            start_date_str = to_date_string(start_date)
            next_start_str = to_date_string(next_start)

            month_expenses = await db.expenses.find({
                "user_id": current_user["_id"],
                "expense_date": {
                    "$gte": start_date_str,
                    "$lt": next_start_str,
                }
            }).to_list(length=None)

            total = sum(safe_float(item.get("amount")) for item in month_expenses)
            recurring_total = sum(
                safe_float(item.get("amount"))
                for item in month_expenses
                if item.get("is_recurring") is True
            )

            one_time_total = float(total) - float(recurring_total)

            results.append({
                "label": start_date.strftime("%b %Y"),
                "amount": float(total),
                "recurring_amount": float(recurring_total),
                "one_time_amount": float(one_time_total),
            })

        return results

    except Exception as e:
        print("Analytics monthly trend error:", repr(e))
        raise HTTPException(status_code=500, detail=f"Failed to fetch monthly trend: {str(e)}")


@router.get("/comparison")
async def get_period_comparison(
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    try:
        today = date.today()
        current_month_start = today.replace(day=1)

        if current_month_start.month == 1:
            previous_month_start = date(current_month_start.year - 1, 12, 1)
        else:
            previous_month_start = date(current_month_start.year, current_month_start.month - 1, 1)

        previous_month_end = current_month_start - timedelta(days=1)
        previous_month_same_day = previous_month_same_day_or_last(today)

        current_month_expenses = await db.expenses.find({
            "user_id": current_user["_id"],
            "expense_date": {
                "$gte": to_date_string(current_month_start),
                "$lte": to_date_string(today),
            }
        }).to_list(length=None)

        previous_month_expenses = await db.expenses.find({
            "user_id": current_user["_id"],
            "expense_date": {
                "$gte": to_date_string(previous_month_start),
                "$lte": to_date_string(previous_month_end),
            }
        }).to_list(length=None)

        current_total = sum(safe_float(item.get("amount")) for item in current_month_expenses)
        previous_total = sum(safe_float(item.get("amount")) for item in previous_month_expenses)

        current_recurring_total = sum(
            safe_float(item.get("amount"))
            for item in current_month_expenses
            if item.get("is_recurring") is True
        )

        previous_recurring_total = sum(
            safe_float(item.get("amount"))
            for item in previous_month_expenses
            if item.get("is_recurring") is True
        )

        change_amount = current_total - previous_total
        change_percent = (change_amount / previous_total * 100) if previous_total > 0 else 0

        recurring_change_amount = current_recurring_total - previous_recurring_total
        recurring_change_percent = (
            (recurring_change_amount / previous_recurring_total * 100)
            if previous_recurring_total > 0 else 0
        )

        active_recurring_items = await db.recurring_expenses.find({
            "user_id": current_user["_id"],
            "is_active": True,
        }).to_list(length=None)

        scheduled_current_month_recurring_total = 0.0
        scheduled_previous_month_recurring_total = 0.0

        for item in active_recurring_items:
            frequency = (item.get("frequency") or "").strip().lower()
            amount_value = safe_float(item.get("amount"))
            next_due_date_str = item.get("next_due_date")

            if frequency == "monthly":
                scheduled_current_month_recurring_total += amount_value
                scheduled_previous_month_recurring_total += amount_value

            elif frequency == "yearly":
                try:
                    due_date = date.fromisoformat(next_due_date_str) if next_due_date_str else None
                except Exception:
                    due_date = None

                if due_date and due_date.month == today.month:
                    scheduled_current_month_recurring_total += amount_value

                if due_date and due_date.month == previous_month_start.month:
                    scheduled_previous_month_recurring_total += amount_value

            elif frequency == "weekly":
                try:
                    due_date = date.fromisoformat(next_due_date_str) if next_due_date_str else None
                except Exception:
                    due_date = None

                if due_date:
                    if due_date.year == today.year and due_date.month == today.month:
                        scheduled_current_month_recurring_total += amount_value
                    elif due_date <= today and due_date.month == today.month:
                        scheduled_current_month_recurring_total += amount_value

                    if due_date.year == previous_month_same_day.year and due_date.month == previous_month_same_day.month:
                        scheduled_previous_month_recurring_total += amount_value
                    elif due_date <= previous_month_same_day and due_date.month == previous_month_same_day.month:
                        scheduled_previous_month_recurring_total += amount_value

        scheduled_recurring_change_amount = (
            scheduled_current_month_recurring_total - scheduled_previous_month_recurring_total
        )
        scheduled_recurring_change_percent = (
            (scheduled_recurring_change_amount / scheduled_previous_month_recurring_total * 100)
            if scheduled_previous_month_recurring_total > 0 else 0
        )

        return {
            "current_month_total": round(current_total, 2),
            "previous_month_total": round(previous_total, 2),
            "change_amount": round(change_amount, 2),
            "change_percent": round(change_percent, 2),
            "current_month_recurring_total": round(current_recurring_total, 2),
            "previous_month_recurring_total": round(previous_recurring_total, 2),
            "recurring_change_amount": round(recurring_change_amount, 2),
            "recurring_change_percent": round(recurring_change_percent, 2),
            "scheduled_current_month_recurring_total": round(scheduled_current_month_recurring_total, 2),
            "scheduled_previous_month_recurring_total": round(scheduled_previous_month_recurring_total, 2),
            "scheduled_recurring_change_amount": round(scheduled_recurring_change_amount, 2),
            "scheduled_recurring_change_percent": round(scheduled_recurring_change_percent, 2),
        }

    except Exception as e:
        print("Analytics comparison error:", repr(e))
        raise HTTPException(status_code=500, detail=f"Failed to fetch comparison analytics: {str(e)}")