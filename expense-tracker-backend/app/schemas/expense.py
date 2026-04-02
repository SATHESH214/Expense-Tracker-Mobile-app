from pydantic import BaseModel, Field, model_validator
from datetime import date, datetime, time
from typing import Optional, Literal


PaymentType = Literal["Cash", "Bank Transfer", "UPI", "Card"]
PaymentBankType = Literal["HDFC", "ICICI", "SBI", "IOB"]
RecurringFrequencyType = Literal["Monthly", "Yearly"]


class ExpenseCreate(BaseModel):
    category_id: str
    amount: float = Field(..., gt=0)
    expense_date: date

    vendor_name: Optional[str] = Field(default=None, max_length=255)
    payment_type: PaymentType = "Cash"

    payment_bank: Optional[PaymentBankType] = None
    payment_by: Optional[str] = Field(default=None, max_length=100)

    description: Optional[str] = Field(default=None, max_length=1000)
    notes: Optional[str] = Field(default=None, max_length=2000)
    expense_time: Optional[time] = None

    receipt_path: Optional[str] = None
    receipt_file_name: Optional[str] = Field(default=None, max_length=255)
    receipt_mime_type: Optional[str] = Field(default=None, max_length=100)

    is_recurring: bool = False
    recurring_frequency: Optional[RecurringFrequencyType] = None

    @model_validator(mode="after")
    def validate_recurring_fields(self):
        if self.is_recurring and not self.recurring_frequency:
            raise ValueError("recurring_frequency is required when is_recurring is True")

        if not self.is_recurring:
            self.recurring_frequency = None

        return self


class ExpenseUpdate(BaseModel):
    category_id: str
    amount: float = Field(..., gt=0)
    expense_date: date

    vendor_name: Optional[str] = Field(default=None, max_length=255)
    payment_type: PaymentType = "Cash"

    payment_bank: Optional[PaymentBankType] = None
    payment_by: Optional[str] = Field(default=None, max_length=100)

    description: Optional[str] = Field(default=None, max_length=1000)
    notes: Optional[str] = Field(default=None, max_length=2000)
    expense_time: Optional[time] = None

    receipt_path: Optional[str] = None
    receipt_file_name: Optional[str] = Field(default=None, max_length=255)
    receipt_mime_type: Optional[str] = Field(default=None, max_length=100)

    is_recurring: bool = False
    recurring_frequency: Optional[RecurringFrequencyType] = None

    @model_validator(mode="after")
    def validate_recurring_fields(self):
        if self.is_recurring and not self.recurring_frequency:
            raise ValueError("recurring_frequency is required when is_recurring is True")

        if not self.is_recurring:
            self.recurring_frequency = None

        return self


class ExpenseResponse(BaseModel):
    id: str
    user_id: str
    category_id: str
    amount: float

    description: Optional[str] = None
    vendor_name: Optional[str] = None
    payment_type: PaymentType
    payment_bank: Optional[str] = None
    payment_by: Optional[str] = None
    notes: Optional[str] = None

    receipt_path: Optional[str] = None
    receipt_file_name: Optional[str] = None
    receipt_mime_type: Optional[str] = None

    expense_date: date
    expense_time: Optional[time] = None

    is_recurring: bool = False
    recurring_frequency: Optional[str] = None

    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True