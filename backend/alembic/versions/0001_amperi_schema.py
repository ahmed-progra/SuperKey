"""Complete Amperi schema and preserve existing records.

Revision ID: 0001_amperi_schema
Revises:
Create Date: 2026-12-17
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0001_amperi_schema"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _cols(inspector: sa.Inspector, table: str) -> set[str]:
    return {c["name"] for c in inspector.get_columns(table)}


def _indexes(inspector: sa.Inspector, table: str) -> set[str]:
    return {i["name"] for i in inspector.get_indexes(table)}


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "users" not in existing_tables:
        op.create_table(
            "users",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("subscriber_id", sa.Integer(), nullable=True, unique=True),
            sa.Column("full_name", sa.String(120), nullable=False),
            sa.Column("phone_number", sa.String(30), nullable=False, unique=True),
            sa.Column("hashed_password", sa.String(255), nullable=False),
            sa.Column("role", sa.String(30), nullable=False, server_default="customer"),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        )
        op.create_index("ix_users_phone_number", "users", ["phone_number"], unique=True)

    if "generators" not in existing_tables:
        op.create_table(
            "generators",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("owner_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
            sa.Column("owner_name", sa.String(120), nullable=False),
            sa.Column("phone_number", sa.String(30), nullable=False, unique=True),
            sa.Column("generator_name", sa.String(120), nullable=False),
            sa.Column("address", sa.String(250), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        )
        op.create_index("ix_generators_owner_id", "generators", ["owner_id"])
    else:
        gen_cols = _cols(inspector, "generators")
        if "owner_id" not in gen_cols:
            with op.batch_alter_table("generators") as batch_op:
                batch_op.add_column(sa.Column("owner_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key("fk_generators_owner_id", "users", ["owner_id"], ["id"])
            op.create_index("ix_generators_owner_id", "generators", ["owner_id"])

    if "monthly_prices" not in existing_tables:
        op.create_table(
            "monthly_prices",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("generator_id", sa.Integer(), sa.ForeignKey("generators.id"), nullable=False),
            sa.Column("billing_month", sa.String(7), nullable=False),
            sa.Column("price_per_amp_normal", sa.Numeric(12, 2), nullable=False),
            sa.Column("price_per_amp_golden", sa.Numeric(12, 2), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.UniqueConstraint("generator_id", "billing_month", name="uq_monthly_prices_gen_month"),
        )
        op.create_index("ix_monthly_prices_generator_id", "monthly_prices", ["generator_id"])

    if "subscribers" not in existing_tables:
        op.create_table(
            "subscribers",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("generator_id", sa.Integer(), sa.ForeignKey("generators.id"), nullable=False),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
            sa.Column("full_name", sa.String(120), nullable=False),
            sa.Column("phone_number", sa.String(30), nullable=False),
            sa.Column("ampere_count", sa.Integer(), nullable=False),
            sa.Column("line_type", sa.String(20), nullable=False, server_default="normal"),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.UniqueConstraint("generator_id", "phone_number", name="uq_subscribers_gen_phone"),
        )
        op.create_index("ix_subscribers_generator_id", "subscribers", ["generator_id"])
        op.create_index("ix_subscribers_user_id", "subscribers", ["user_id"])
        op.create_index("ix_subscribers_phone_number", "subscribers", ["phone_number"])
    else:
        sub_cols = _cols(inspector, "subscribers")
        with op.batch_alter_table("subscribers") as batch_op:
            if "user_id" not in sub_cols:
                batch_op.add_column(sa.Column("user_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key("fk_subscribers_user_id", "users", ["user_id"], ["id"])
            if "line_type" not in sub_cols:
                batch_op.add_column(
                    sa.Column("line_type", sa.String(20), nullable=False, server_default="normal")
                )
            if "is_active" not in sub_cols:
                batch_op.add_column(
                    sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true())
                )
            batch_op.create_unique_constraint("uq_subscribers_gen_phone", ["generator_id", "phone_number"])

        sub_idx = _indexes(sa.inspect(bind), "subscribers")
        if "ix_subscribers_user_id" not in sub_idx:
            op.create_index("ix_subscribers_user_id", "subscribers", ["user_id"])

        # Preserve legacy users.subscriber_id associations into subscribers.user_id
        user_cols = _cols(sa.inspect(bind), "users")
        if "subscriber_id" in user_cols:
            bind.execute(
                sa.text(
                    "UPDATE subscribers SET user_id = ("
                    "SELECT users.id FROM users WHERE users.subscriber_id = subscribers.id LIMIT 1"
                    ") WHERE user_id IS NULL"
                )
            )

    if "bills" not in existing_tables:
        op.create_table(
            "bills",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("subscriber_id", sa.Integer(), sa.ForeignKey("subscribers.id"), nullable=False),
            sa.Column("code", sa.String(30), nullable=True, unique=True),
            sa.Column("billing_month", sa.String(7), nullable=False),
            sa.Column("ampere_count", sa.Integer(), nullable=False),
            sa.Column("line_type", sa.String(20), nullable=False, server_default="normal"),
            sa.Column("price_per_ampere", sa.Numeric(12, 2), nullable=False),
            sa.Column("total_amount", sa.Numeric(12, 2), nullable=False),
            sa.Column("due_date", sa.Date(), nullable=False),
            sa.Column("status", sa.String(20), nullable=False, server_default="unpaid"),
            sa.Column("qr_token", sa.String(255), nullable=True),
            sa.Column("issued_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
            sa.UniqueConstraint("subscriber_id", "billing_month", name="uq_bills_sub_month"),
        )
        op.create_index("ix_bills_subscriber_id", "bills", ["subscriber_id"])
        op.create_index("ix_bills_code", "bills", ["code"], unique=True)
        op.create_index("ix_bills_billing_month", "bills", ["billing_month"])
    else:
        bill_cols = _cols(inspector, "bills")
        with op.batch_alter_table("bills") as batch_op:
            if "code" not in bill_cols:
                batch_op.add_column(sa.Column("code", sa.String(30), nullable=True))
            if "line_type" not in bill_cols:
                batch_op.add_column(
                    sa.Column("line_type", sa.String(20), nullable=False, server_default="normal")
                )
            if "qr_token" not in bill_cols:
                batch_op.add_column(sa.Column("qr_token", sa.String(255), nullable=True))
            if "issued_at" not in bill_cols:
                batch_op.add_column(
                    sa.Column("issued_at", sa.DateTime(timezone=True), server_default=sa.func.now())
                )
            batch_op.create_unique_constraint("uq_bills_sub_month", ["subscriber_id", "billing_month"])

        bind.execute(
            sa.text("UPDATE bills SET code = 'AMP-' || (1000 + id) WHERE code IS NULL")
        )
        bill_idx = _indexes(sa.inspect(bind), "bills")
        if "ix_bills_code" not in bill_idx:
            op.create_index("ix_bills_code", "bills", ["code"], unique=True)

    if "payments" not in existing_tables:
        op.create_table(
            "payments",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("bill_id", sa.Integer(), sa.ForeignKey("bills.id"), nullable=False),
            sa.Column("paid_by_user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
            sa.Column("paid_by_subscriber_id", sa.Integer(), sa.ForeignKey("subscribers.id"), nullable=True),
            sa.Column("amount", sa.Numeric(12, 2), nullable=False),
            sa.Column("payment_method", sa.String(20), nullable=False),
            sa.Column("provider", sa.String(30), nullable=False, server_default="mock"),
            sa.Column("status", sa.String(20), nullable=False, server_default="pending"),
            sa.Column("transaction_reference", sa.String(100), nullable=True, unique=True),
            sa.Column("idempotency_key", sa.String(100), nullable=True, unique=True),
            sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        )
        op.create_index("ix_payments_bill_id", "payments", ["bill_id"])
    else:
        pay_cols = _cols(inspector, "payments")
        with op.batch_alter_table("payments") as batch_op:
            if "paid_by_user_id" not in pay_cols:
                batch_op.add_column(sa.Column("paid_by_user_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key("fk_payments_paid_by_user_id", "users", ["paid_by_user_id"], ["id"])
            if "paid_by_subscriber_id" not in pay_cols:
                batch_op.add_column(sa.Column("paid_by_subscriber_id", sa.Integer(), nullable=True))
                batch_op.create_foreign_key(
                    "fk_payments_paid_by_subscriber_id", "subscribers", ["paid_by_subscriber_id"], ["id"]
                )
            if "provider" not in pay_cols:
                batch_op.add_column(
                    sa.Column("provider", sa.String(30), nullable=False, server_default="mock")
                )
            if "idempotency_key" not in pay_cols:
                batch_op.add_column(sa.Column("idempotency_key", sa.String(100), nullable=True))

        pay_idx = _indexes(sa.inspect(bind), "payments")
        if "ix_payments_idempotency_key" not in pay_idx:
            op.create_index("ix_payments_idempotency_key", "payments", ["idempotency_key"], unique=True)

    pay_idx = _indexes(sa.inspect(bind), "payments")
    if "uq_payments_bill_successful" not in pay_idx:
        op.create_index(
            "uq_payments_bill_successful",
            "payments",
            ["bill_id"],
            unique=True,
            sqlite_where=sa.text("status = 'successful'"),
            postgresql_where=sa.text("status = 'successful'"),
        )

    if "receipts" not in existing_tables:
        op.create_table(
            "receipts",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("payment_id", sa.Integer(), sa.ForeignKey("payments.id"), nullable=False, unique=True),
            sa.Column("bill_id", sa.Integer(), sa.ForeignKey("bills.id"), nullable=False),
            sa.Column("receipt_no", sa.String(50), nullable=False, unique=True),
            sa.Column("transaction_no", sa.String(100), nullable=False),
            sa.Column("bill_code", sa.String(30), nullable=False),
            sa.Column("billing_month", sa.String(7), nullable=False),
            sa.Column("subscriber_name", sa.String(120), nullable=False),
            sa.Column("generator_name", sa.String(120), nullable=False),
            sa.Column("ampere_count", sa.Integer(), nullable=False),
            sa.Column("line_type", sa.String(20), nullable=False),
            sa.Column("price_per_ampere", sa.Numeric(12, 2), nullable=False),
            sa.Column("amount", sa.Numeric(12, 2), nullable=False),
            sa.Column("payment_method", sa.String(20), nullable=False),
            sa.Column("paid_by_name", sa.String(120), nullable=True),
            sa.Column("paid_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        )
        op.create_index("ix_receipts_receipt_no", "receipts", ["receipt_no"], unique=True)
        op.create_index("ix_receipts_bill_id", "receipts", ["bill_id"])

    if "notifications" not in existing_tables:
        op.create_table(
            "notifications",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("subscriber_id", sa.Integer(), sa.ForeignKey("subscribers.id"), nullable=True),
            sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
            sa.Column("bill_id", sa.Integer(), sa.ForeignKey("bills.id"), nullable=True),
            sa.Column("type", sa.String(30), nullable=False),
            sa.Column("title", sa.String(200), nullable=False),
            sa.Column("body", sa.String(500), nullable=False),
            sa.Column("is_read", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        )
        op.create_index("ix_notifications_subscriber_id", "notifications", ["subscriber_id"])
        op.create_index("ix_notifications_user_id", "notifications", ["user_id"])


def downgrade() -> None:
    op.drop_table("notifications")
    op.drop_table("receipts")
    op.drop_index("uq_payments_bill_successful", table_name="payments")
    op.drop_table("monthly_prices")
