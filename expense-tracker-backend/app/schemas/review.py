from pydantic import BaseModel, Field
from datetime import datetime


class ReviewCreate(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    review_text: str = Field(..., min_length=10, max_length=2000)


class ReviewResponse(BaseModel):
    id: str
    user_id: str
    rating: int
    review_text: str
    created_at: datetime

    class Config:
        from_attributes = True