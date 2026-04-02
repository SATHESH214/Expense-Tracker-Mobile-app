from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class CategoryResponse(BaseModel):
    id: int
    category_name: str
    created_by: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True