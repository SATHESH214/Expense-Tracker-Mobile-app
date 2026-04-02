from fastapi import APIRouter, Depends, HTTPException, Query
from datetime import date, datetime, timezone, timedelta

from app.database.session import get_database
from app.schemas.budget import BudgetCreate
from app.core.dependencies import get_current_user
from app.services.activity_log_service import log_activity

router = APIRouter(prefix="/budgets", tags=["Budgets"])


def serialize_budget(budget: dict) -> dict:
    return {
        "id": str(budget["_id"]),
        "user_id": str(budget["user_id"]),
        "monthly_budget": float(budget["monthly_budget"]),
        "month": budget["month"],
        "year": budget["year"],
        "created_at": budget.get("created_at"),
    }


@router.post("/set")
async def set_budget(
    budget: BudgetCreate,
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    if budget.month < 1 or budget.month > 12:
        raise HTTPException(status_code=400, detail="Month must be between 1 and 12")

    if budget.year < 2000 or budget.year > 2100:
        raise HTTPException(status_code=400, detail="Year is invalid")

    existing_budget = await db.budgets.find_one({
        "user_id": current_user["_id"],
        "month": budget.month,
        "year": budget.year
    })

    if existing_budget:
        await db.budgets.update_one(
            {"_id": existing_budget["_id"]},
            {"$set": {"monthly_budget": float(budget.monthly_budget)}}
        )

        updated_budget = await db.budgets.find_one({"_id": existing_budget["_id"]})

        await log_activity(
            db=db,
            user_id=str(current_user["_id"]),
            action="UPDATE_BUDGET",
            module="BUDGETS",
            details=f"Updated budget for {budget.month}/{budget.year}"
        )

        return {
            "message": "Budget updated successfully",
            "budget": serialize_budget(updated_budget)
        }

    new_budget = {
        "user_id": current_user["_id"],
        "monthly_budget": float(budget.monthly_budget),
        "month": budget.month,
        "year": budget.year,
        "created_at": datetime.now(timezone.utc),
    }

    result = await db.budgets.insert_one(new_budget)
    created_budget = await db.budgets.find_one({"_id": result.inserted_id})

    await log_activity(
        db=db,
        user_id=str(current_user["_id"]),
        action="CREATE_BUDGET",
        module="BUDGETS",
        details=f"Created budget for {budget.month}/{budget.year}"
    )

    return {
        "message": "Budget created successfully",
        "budget": serialize_budget(created_budget)
    }


@router.get("/current")
async def get_current_budget(
    month: int = Query(default=None),
    year: int = Query(default=None),
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    try:
        today = date.today()
        current_month = month if month else today.month
        current_year = year if year else today.year
        
        target_date = date(current_year, current_month, 1)
        month_start_str = target_date.isoformat()
        
        if current_month == 12:
            today_str = (date(current_year + 1, 1, 1) - timedelta(days=1)).isoformat()
        else:
            today_str = (date(current_year, current_month + 1, 1) - timedelta(days=1)).isoformat()
            
        if month is None and year is None:
            today_str = today.isoformat() # only restrict to "today" if querying current month

        budget = await db.budgets.find_one({
            "user_id": current_user["_id"],
            "month": current_month,
            "year": current_year
        })

        if not budget:
            budget = await db.budgets.find_one(
                {"user_id": current_user["_id"]},
                sort=[("year", -1), ("month", -1)]
            )

        month_expenses = await db.expenses.find({
            "user_id": current_user["_id"],
            "expense_date": {
                "$gte": month_start_str,
                "$lte": today_str
            }
        }).to_list(length=None)

        spent = sum(float(item.get("amount", 0)) for item in month_expenses)
        monthly_budget = float(budget["monthly_budget"]) if budget else 0.0
        remaining = monthly_budget - spent
        progress = (spent / monthly_budget * 100) if monthly_budget > 0 else 0

        return {
            "month": current_month,
            "year": current_year,
            "monthly_budget": monthly_budget,
            "spent": round(spent, 2),
            "remaining": round(remaining, 2),
            "progress": round(progress, 2),
            "is_exceeded": spent > monthly_budget if monthly_budget > 0 else False
        }

    except Exception as e:
        print("Current budget error:", repr(e))
        raise HTTPException(status_code=500, detail=f"Failed to fetch current budget: {str(e)}")