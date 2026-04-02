from pydantic import BaseModel, Field
from datetime import date, datetime
from enum import Enum
from typing import Literal


class RecurringFrequency(str, Enum):
    weekly = "weekly"
    monthly = "monthly"
    yearly = "yearly"


ReminderDaysBefore = Literal[0, 1, 3]


class RecurringExpenseBase(BaseModel):
    category_id: str
    amount: float = Field(..., gt=0)
    description: str = Field(..., min_length=1, max_length=255)
    frequency: RecurringFrequency
    next_due_date: date
    reminder_days_before: ReminderDaysBefore = 1


class RecurringExpenseCreate(RecurringExpenseBase):
    pass


class RecurringExpenseUpdate(RecurringExpenseBase):
    is_active: bool


class RecurringExpenseResponse(BaseModel):
    id: str
    user_id: str
    category_id: str
    amount: float
    description: str
    frequency: RecurringFrequency
    next_due_date: date
    next_billing_preview: date | None = None
    reminder_days_before: ReminderDaysBefore
    is_active: bool
    last_processed_date: date | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None

    class Config:
        from_attributes = True