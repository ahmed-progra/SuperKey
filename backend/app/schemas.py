from datetime import date, datetime
from decimal import Decimal
import re
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

from services.common import normalize_line_type, normalize_phone


class GeneratorCreate(BaseModel):
    owner_name: str = Field(min_length=2, max_length=120)
    phone_number: str = Field(min_length=7, max_length=30)
    generator_name: str = Field(min_length=2, max_length=120)
    address: str = Field(min_length=2, max_length=250)

    @field_validator("phone_number")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        return normalize_phone(value, strict_iraqi=False)


class GeneratorResponse(GeneratorCreate):
    id: int
    owner_id: Optional[int] = None
    model_config = ConfigDict(from_attributes=True)


class MonthlyPriceSet(BaseModel):
    billing_month: str
    price_per_amp_normal: Decimal = Field(gt=0)
    price_per_amp_golden: Decimal = Field(gt=0)

    @field_validator("billing_month")
    @classmethod
    def validate_billing_month(cls, value: str) -> str:
        if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", value):
            raise ValueError("billing_month must be in YYYY-MM format")
        return value


class MonthlyPriceResponse(MonthlyPriceSet):
    id: int
    generator_id: int
    model_config = ConfigDict(from_attributes=True)


class SubscriberCreate(BaseModel):
    generator_id: int = Field(gt=0)
    full_name: str = Field(min_length=2, max_length=120)
    phone_number: str = Field(min_length=7, max_length=30)
    ampere_count: int = Field(gt=0)
    line_type: str = "normal"

    @field_validator("phone_number")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        return normalize_phone(value, strict_iraqi=False)

    @field_validator("line_type")
    @classmethod
    def validate_line(cls, value: str) -> str:
        return normalize_line_type(value)


class SubscriberUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone_number: Optional[str] = Field(default=None, min_length=7, max_length=30)
    ampere_count: Optional[int] = Field(default=None, gt=0)
    line_type: Optional[str] = None
    is_active: Optional[bool] = None

    @field_validator("phone_number")
    @classmethod
    def validate_phone(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        return normalize_phone(value, strict_iraqi=False)

    @field_validator("line_type")
    @classmethod
    def validate_line(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        return normalize_line_type(value)


class SubscriberResponse(BaseModel):
    id: int
    generator_id: int
    user_id: Optional[int] = None
    full_name: str
    phone_number: str
    ampere_count: int
    line_type: str
    is_active: bool = True
    model_config = ConfigDict(from_attributes=True)


class BillCreate(BaseModel):
    subscriber_id: int = Field(gt=0)
    billing_month: str
    ampere_count: Optional[int] = Field(default=None, gt=0)
    price_per_ampere: Decimal = Field(gt=0)
    due_date: date

    @field_validator("billing_month")
    @classmethod
    def validate_billing_month(cls, value: str) -> str:
        if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", value):
            raise ValueError("billing_month must be in YYYY-MM format")
        return value


class IssueBillsRequest(BaseModel):
    generator_id: Optional[int] = Field(default=None, gt=0)
    month: str
    price_per_amp_normal: Decimal = Field(gt=0)
    price_per_amp_golden: Decimal = Field(gt=0)
    due_date: Optional[date] = None

    @field_validator("month")
    @classmethod
    def validate_month(cls, value: str) -> str:
        if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", value):
            raise ValueError("month must be in YYYY-MM format")
        return value


class IssueBillsResponse(BaseModel):
    issued: int
    skipped: int
    total_amount: float | int


class BillResponse(BaseModel):
    id: int
    subscriber_id: int
    code: Optional[str] = None
    billing_month: str
    ampere_count: int
    line_type: str = "normal"
    price_per_ampere: Decimal
    total_amount: Decimal
    due_date: date
    status: str
    qr_token: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)


class PaymentCreate(BaseModel):
    bill_id: int = Field(gt=0)
    payment_method: str = "electronic"
    provider: str = "mock"
    outcome: Literal["success", "failure", "pending"] = "success"
    idempotency_key: Optional[str] = None

    @field_validator("payment_method")
    @classmethod
    def validate_payment_method(cls, value: str) -> str:
        value = value.strip().lower()
        if value not in ("cash", "electronic", "superqi"):
            raise ValueError("payment_method must be cash, electronic, or superqi")
        return value


class PaymentResponse(BaseModel):
    id: int
    bill_id: int
    paid_by_user_id: Optional[int] = None
    paid_by_subscriber_id: Optional[int] = None
    amount: Decimal
    payment_method: str
    provider: str = "mock"
    status: str
    transaction_reference: Optional[str] = None
    paid_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)


class ReceiptResponse(BaseModel):
    id: int
    payment_id: int
    bill_id: int
    receipt_no: str
    transaction_no: str
    bill_code: str
    billing_month: str
    subscriber_name: str
    generator_name: str
    ampere_count: int
    line_type: str
    price_per_ampere: Decimal
    amount: Decimal
    payment_method: str
    paid_by_name: Optional[str] = None
    paid_at: datetime
    model_config = ConfigDict(from_attributes=True)


class NotificationResponse(BaseModel):
    id: int
    subscriber_id: Optional[int] = None
    bill_id: Optional[int] = None
    type: str
    title: str
    body: str
    is_read: bool
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class UserRegister(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    phone_number: str = Field(min_length=7, max_length=30)
    password: str = Field(min_length=8, max_length=72)
    role: Literal["customer", "owner"] = "customer"

    @field_validator("phone_number")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        return normalize_phone(value, strict_iraqi=False)


class UserLogin(BaseModel):
    phone_number: str
    password: str


class AdminBootstrapRequest(BaseModel):
    phone_number: str
    bootstrap_token: str


class UserResponse(BaseModel):
    id: int
    full_name: str
    phone_number: str
    role: str
    is_active: bool
    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str


# ---- Frontend contract schemas (README Section 9) ----

class ApiSubscriberInput(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=7, max_length=30)
    amps: int = Field(gt=0)
    line: Literal["normal", "golden"] = "normal"

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        try:
            return normalize_phone(value, strict_iraqi=True)
        except ValueError as exc:
            raise ValueError(str(exc))


class ApiPayRequest(BaseModel):
    bill_id: int = Field(gt=0)
    outcome: Literal["success", "failure", "pending"] = "success"
    idempotency_key: Optional[str] = None
