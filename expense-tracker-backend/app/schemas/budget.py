from pydantic import BaseModel


class BudgetCreate(BaseModel):
    monthly_budget: float
    month: int
    year: int


class BudgetResponse(BaseModel):
    id: str
    user_id: str
    monthly_budget: float
    month: int
    year: int

    class Config:
        from_attributes = True