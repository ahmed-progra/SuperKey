from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    # Legacy single-subscription column kept for backward compatibility.
    # Multi-subscription associations use Subscriber.user_id.
    subscriber_id = Column(
        Integer,
        ForeignKey("subscribers.id", use_alter=True, name="fk_users_subscriber_id"),
        unique=True,
        nullable=True,
    )
    full_name = Column(String(120), nullable=False)
    phone_number = Column(String(30), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(30), default="customer", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    generators = relationship("Generator", back_populates="owner")
    subscriptions = relationship(
        "Subscriber",
        back_populates="user",
        foreign_keys="Subscriber.user_id",
    )
    notifications = relationship("Notification", back_populates="user")


class Generator(Base):
    __tablename__ = "generators"

    id = Column(Integer, primary_key=True, index=True)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    owner_name = Column(String(120), nullable=False)
    phone_number = Column(String(30), nullable=False, unique=True)
    generator_name = Column(String(120), nullable=False)
    address = Column(String(250), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    owner = relationship("User", back_populates="generators")
    subscribers = relationship("Subscriber", back_populates="generator")
    monthly_prices = relationship("MonthlyPrice", back_populates="generator")


class MonthlyPrice(Base):
    __tablename__ = "monthly_prices"
    __table_args__ = (
        UniqueConstraint("generator_id", "billing_month", name="uq_monthly_prices_gen_month"),
    )

    id = Column(Integer, primary_key=True, index=True)
    generator_id = Column(Integer, ForeignKey("generators.id"), nullable=False, index=True)
    billing_month = Column(String(7), nullable=False)
    price_per_amp_normal = Column(Numeric(12, 2), nullable=False)
    price_per_amp_golden = Column(Numeric(12, 2), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    generator = relationship("Generator", back_populates="monthly_prices")


class Subscriber(Base):
    __tablename__ = "subscribers"
    __table_args__ = (
        UniqueConstraint("generator_id", "phone_number", name="uq_subscribers_gen_phone"),
    )

    id = Column(Integer, primary_key=True, index=True)
    generator_id = Column(Integer, ForeignKey("generators.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    full_name = Column(String(120), nullable=False)
    phone_number = Column(String(30), nullable=False, index=True)
    ampere_count = Column(Integer, nullable=False)
    line_type = Column(String(20), default="normal", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    generator = relationship("Generator", back_populates="subscribers")
    user = relationship("User", back_populates="subscriptions", foreign_keys=[user_id])
    bills = relationship("Bill", back_populates="subscriber")
    notifications = relationship("Notification", back_populates="subscriber")


class Bill(Base):
    __tablename__ = "bills"
    __table_args__ = (
        UniqueConstraint("subscriber_id", "billing_month", name="uq_bills_sub_month"),
    )

    id = Column(Integer, primary_key=True, index=True)
    subscriber_id = Column(Integer, ForeignKey("subscribers.id"), nullable=False, index=True)
    code = Column(String(30), unique=True, nullable=True, index=True)
    billing_month = Column(String(7), nullable=False, index=True)
    ampere_count = Column(Integer, nullable=False)
    line_type = Column(String(20), default="normal", nullable=False)
    price_per_ampere = Column(Numeric(12, 2), nullable=False)
    total_amount = Column(Numeric(12, 2), nullable=False)
    due_date = Column(Date, nullable=False)
    status = Column(String(20), default="unpaid", nullable=False)
    qr_token = Column(String(255), nullable=True)
    issued_at = Column(DateTime(timezone=True), server_default=func.now())
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    subscriber = relationship("Subscriber", back_populates="bills")
    payments = relationship("Payment", back_populates="bill")
    receipts = relationship("Receipt", back_populates="bill")


class Payment(Base):
    __tablename__ = "payments"
    __table_args__ = (
        Index(
            "uq_payments_bill_successful",
            "bill_id",
            unique=True,
            sqlite_where=text("status = 'successful'"),
            postgresql_where=text("status = 'successful'"),
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    bill_id = Column(Integer, ForeignKey("bills.id"), nullable=False, index=True)
    paid_by_user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    paid_by_subscriber_id = Column(Integer, ForeignKey("subscribers.id"), nullable=True, index=True)
    amount = Column(Numeric(12, 2), nullable=False)
    payment_method = Column(String(20), nullable=False)
    provider = Column(String(30), default="mock", nullable=False)
    status = Column(String(20), default="pending", nullable=False)
    transaction_reference = Column(String(100), nullable=True, unique=True)
    idempotency_key = Column(String(100), nullable=True, unique=True)
    paid_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    bill = relationship("Bill", back_populates="payments")
    paid_by_user = relationship("User", foreign_keys=[paid_by_user_id])
    paid_by_subscriber = relationship("Subscriber", foreign_keys=[paid_by_subscriber_id])
    receipt = relationship("Receipt", back_populates="payment", uselist=False)


class Receipt(Base):
    __tablename__ = "receipts"

    id = Column(Integer, primary_key=True, index=True)
    payment_id = Column(Integer, ForeignKey("payments.id"), unique=True, nullable=False)
    bill_id = Column(Integer, ForeignKey("bills.id"), nullable=False, index=True)
    receipt_no = Column(String(50), unique=True, nullable=False, index=True)
    transaction_no = Column(String(100), nullable=False)
    bill_code = Column(String(30), nullable=False)
    billing_month = Column(String(7), nullable=False)
    subscriber_name = Column(String(120), nullable=False)
    generator_name = Column(String(120), nullable=False)
    ampere_count = Column(Integer, nullable=False)
    line_type = Column(String(20), nullable=False)
    price_per_ampere = Column(Numeric(12, 2), nullable=False)
    amount = Column(Numeric(12, 2), nullable=False)
    payment_method = Column(String(20), nullable=False)
    paid_by_name = Column(String(120), nullable=True)
    paid_at = Column(DateTime(timezone=True), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    payment = relationship("Payment", back_populates="receipt")
    bill = relationship("Bill", back_populates="receipts")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    subscriber_id = Column(Integer, ForeignKey("subscribers.id"), nullable=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    bill_id = Column(Integer, ForeignKey("bills.id"), nullable=True, index=True)
    type = Column(String(30), nullable=False)
    title = Column(String(200), nullable=False)
    body = Column(String(500), nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    subscriber = relationship("Subscriber", back_populates="notifications")
    user = relationship("User", back_populates="notifications")
