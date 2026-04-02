from fastapi import APIRouter, Depends, HTTPException
from bson import ObjectId

from app.database.session import get_database
from app.core.admin_dependencies import get_admin_user
from app.services.activity_log_service import log_activity

router = APIRouter(prefix="/categories", tags=["Categories"])


def serialize_category(category: dict) -> dict:
    return {
        "id": str(category["_id"]),
        "category_name": category["category_name"],
        "created_by": str(category["created_by"]) if category.get("created_by") else None,
        "created_at": category.get("created_at"),
    }


@router.get("/")
async def get_categories(db=Depends(get_database)):
    categories = await db.categories.find().sort("_id", 1).to_list(length=None)
    return [serialize_category(category) for category in categories]


@router.post("/")
async def create_category(
    data: dict,
    db=Depends(get_database),
    admin_user: dict = Depends(get_admin_user)
):
    category_name = data.get("category_name")

    if not category_name or not category_name.strip():
        raise HTTPException(status_code=400, detail="Category name is required")

    category_name = category_name.strip()

    existing = await db.categories.find_one({"category_name": category_name})
    if existing:
        raise HTTPException(status_code=400, detail="Category already exists")

    new_category = {
        "category_name": category_name,
        "created_by": admin_user["_id"],
    }

    result = await db.categories.insert_one(new_category)
    created_category = await db.categories.find_one({"_id": result.inserted_id})

    await log_activity(
        db=db,
        user_id=str(admin_user["_id"]),
        action="CREATE_CATEGORY",
        module="CATEGORIES",
        details=f"Created category: {category_name}"
    )

    return {
        "message": "Category created successfully",
        "category": serialize_category(created_category)
    }


@router.put("/{category_id}")
async def update_category(
    category_id: str,
    data: dict,
    db=Depends(get_database),
    admin_user: dict = Depends(get_admin_user)
):
    if not ObjectId.is_valid(category_id):
        raise HTTPException(status_code=400, detail="Invalid category id")

    category = await db.categories.find_one({"_id": ObjectId(category_id)})

    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    category_name = data.get("category_name")
    if not category_name or not category_name.strip():
        raise HTTPException(status_code=400, detail="Category name is required")

    category_name = category_name.strip()

    existing = await db.categories.find_one({
        "category_name": category_name,
        "_id": {"$ne": ObjectId(category_id)}
    })
    if existing:
        raise HTTPException(status_code=400, detail="Category already exists")

    await db.categories.update_one(
        {"_id": ObjectId(category_id)},
        {"$set": {"category_name": category_name}}
    )

    updated_category = await db.categories.find_one({"_id": ObjectId(category_id)})

    await log_activity(
        db=db,
        user_id=str(admin_user["_id"]),
        action="UPDATE_CATEGORY",
        module="CATEGORIES",
        details=f"Updated category to: {category_name}"
    )

    return {
        "message": "Category updated successfully",
        "category": serialize_category(updated_category)
    }


@router.delete("/{category_id}")
async def delete_category(
    category_id: str,
    db=Depends(get_database),
    admin_user: dict = Depends(get_admin_user)
):
    if not ObjectId.is_valid(category_id):
        raise HTTPException(status_code=400, detail="Invalid category id")

    category = await db.categories.find_one({"_id": ObjectId(category_id)})

    if not category:
        raise HTTPException(status_code=404, detail="Category not found")

    expense_using_category = await db.expenses.find_one({"category_id": ObjectId(category_id)})
    if expense_using_category:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete category because it is used in expenses"
        )

    recurring_using_category = await db.recurring_expenses.find_one({"category_id": ObjectId(category_id)})
    if recurring_using_category:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete category because it is used in recurring expenses"
        )

    await db.categories.delete_one({"_id": ObjectId(category_id)})

    await log_activity(
        db=db,
        user_id=str(admin_user["_id"]),
        action="DELETE_CATEGORY",
        module="CATEGORIES",
        details=f"Deleted category: {category['category_name']}"
    )

    return {"message": "Category deleted successfully"}