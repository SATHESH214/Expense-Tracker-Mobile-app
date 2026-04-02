from fastapi import APIRouter, Depends, HTTPException
from bson import ObjectId
from datetime import datetime, timezone

from app.database.session import get_database
from app.schemas.review import ReviewCreate, ReviewResponse
from app.core.dependencies import get_current_user
from app.services.activity_log_service import log_activity

router = APIRouter(prefix="/reviews", tags=["Reviews"])


def serialize_review(review: dict) -> dict:
    return {
        "id": str(review["_id"]),
        "user_id": str(review["user_id"]) if review.get("user_id") else None,
        "rating": review["rating"],
        "review_text": review["review_text"],
        "created_at": review.get("created_at"),
    }


@router.post("/", response_model=ReviewResponse)
async def create_review(
    payload: ReviewCreate,
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    review_text = payload.review_text.strip()

    if len(review_text) < 10:
        raise HTTPException(
            status_code=400,
            detail="Review must be at least 10 characters long"
        )

    new_review = {
        "user_id": current_user["_id"],
        "rating": payload.rating,
        "review_text": review_text,
        "created_at": datetime.now(timezone.utc),
    }

    result = await db.reviews.insert_one(new_review)
    created_review = await db.reviews.find_one({"_id": result.inserted_id})

    await log_activity(
        db=db,
        user_id=str(current_user["_id"]),
        action="CREATE_REVIEW",
        module="REVIEWS",
        details=f"Created review id={str(created_review['_id'])}, rating={created_review['rating']}"
    )

    return serialize_review(created_review)


@router.get("/my", response_model=list[ReviewResponse])
async def get_my_reviews(
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    reviews = await db.reviews.find(
        {"user_id": current_user["_id"]}
    ).sort("created_at", -1).to_list(length=None)

    return [serialize_review(review) for review in reviews]


@router.put("/{review_id}", response_model=ReviewResponse)
async def update_my_review(
    review_id: str,
    payload: ReviewCreate,
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    if not ObjectId.is_valid(review_id):
        raise HTTPException(status_code=400, detail="Invalid review id")

    review = await db.reviews.find_one({
        "_id": ObjectId(review_id),
        "user_id": current_user["_id"]
    })

    if not review:
        raise HTTPException(status_code=404, detail="Review not found")

    review_text = payload.review_text.strip()

    if len(review_text) < 10:
        raise HTTPException(
            status_code=400,
            detail="Review must be at least 10 characters long"
        )

    await db.reviews.update_one(
        {"_id": ObjectId(review_id)},
        {
            "$set": {
                "rating": payload.rating,
                "review_text": review_text
            }
        }
    )

    updated_review = await db.reviews.find_one({"_id": ObjectId(review_id)})

    await log_activity(
        db=db,
        user_id=str(current_user["_id"]),
        action="UPDATE_REVIEW",
        module="REVIEWS",
        details=f"Updated review id={review_id}, rating={updated_review['rating']}"
    )

    return serialize_review(updated_review)


@router.delete("/{review_id}")
async def delete_my_review(
    review_id: str,
    db=Depends(get_database),
    current_user: dict = Depends(get_current_user)
):
    if not ObjectId.is_valid(review_id):
        raise HTTPException(status_code=400, detail="Invalid review id")

    review = await db.reviews.find_one({
        "_id": ObjectId(review_id),
        "user_id": current_user["_id"]
    })

    if not review:
        raise HTTPException(status_code=404, detail="Review not found")

    await db.reviews.delete_one({"_id": ObjectId(review_id)})

    await log_activity(
        db=db,
        user_id=str(current_user["_id"]),
        action="DELETE_REVIEW",
        module="REVIEWS",
        details=f"Deleted review id={review_id}"
    )

    return {"message": "Review deleted successfully"}