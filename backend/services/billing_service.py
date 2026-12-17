from datetime import date, timedelta
from decimal import Decimal
from typing import Optional

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import models
from services.common import (
    ApiErrorException,
    baghdad_now,
    baghdad_today,
    format_iqd,
    format_slash_date,
)
from services.notification_service import create_notification
from services.qr_service import generate_qr_token


def _next_bill_code(db: Session) -> str:
    last_id = db.query(models.Bill.id).order_by(models.Bill.id.desc()).first()
    seq = (last_id[0] if last_id else 0) + 1
    candidate = f"AMP-{1000 + seq}"
    while db.query(models.Bill.id).filter(models.Bill.code == candidate).first():
        seq += 1
        candidate = f"AMP-{1000 + seq}"
    return candidate


def upsert_monthly_price(
    db: Session,
    generator_id: int,
    billing_month: str,
    price_normal: Decimal,
    price_golden: Decimal,
) -> models.MonthlyPrice:
    if price_normal <= 0 or price_golden <= 0:
        raise ApiErrorException(
            400, "VALIDATION_ERROR", "سعر الأمبير يجب أن يكون أكبر من صفر"
        )
    row = (
        db.query(models.MonthlyPrice)
        .filter(
            models.MonthlyPrice.generator_id == generator_id,
            models.MonthlyPrice.billing_month == billing_month,
        )
        .first()
    )
    if row:
        row.price_per_amp_normal = price_normal
        row.price_per_amp_golden = price_golden
    else:
        row = models.MonthlyPrice(
            generator_id=generator_id,
            billing_month=billing_month,
            price_per_amp_normal=price_normal,
            price_per_amp_golden=price_golden,
        )
        db.add(row)
    db.flush()
    return row


def issue_monthly_bills(
    db: Session,
    generator_id: int,
    billing_month: str,
    price_normal: Decimal,
    price_golden: Decimal,
    due_date: Optional[date] = None,
) -> dict:
    generator = (
        db.query(models.Generator)
        .filter(models.Generator.id == generator_id)
        .first()
    )
    if not generator:
        raise ApiErrorException(404, "NOT_FOUND", "المولدة غير موجودة")

    upsert_monthly_price(db, generator_id, billing_month, price_normal, price_golden)

    subscribers = (
        db.query(models.Subscriber)
        .filter(
            models.Subscriber.generator_id == generator_id,
            models.Subscriber.is_active.is_(True),
        )
        .order_by(models.Subscriber.id.asc())
        .all()
    )

    now = baghdad_now()
    resolved_due = due_date or (baghdad_today() + timedelta(days=10))
    month_num = int(billing_month.split("-")[1])

    issued = 0
    skipped = 0
    total_amount = Decimal("0.00")

    for sub in subscribers:
        existing = (
            db.query(models.Bill.id)
            .filter(
                models.Bill.subscriber_id == sub.id,
                models.Bill.billing_month == billing_month,
            )
            .first()
        )
        if existing:
            skipped += 1
            continue

        unit_price = price_golden if sub.line_type == "golden" else price_normal
        bill_total = Decimal(sub.ampere_count) * Decimal(unit_price)
        code = _next_bill_code(db)

        bill = models.Bill(
            subscriber_id=sub.id,
            code=code,
            billing_month=billing_month,
            ampere_count=sub.ampere_count,
            line_type=sub.line_type,
            price_per_ampere=unit_price,
            total_amount=bill_total,
            due_date=resolved_due,
            status="unpaid",
            issued_at=now,
            created_at=now,
        )
        try:
            with db.begin_nested():
                db.add(bill)
                db.flush()
                bill.qr_token = generate_qr_token(bill.id, code)
                create_notification(
                    db,
                    subscriber_id=sub.id,
                    user_id=sub.user_id,
                    bill_id=bill.id,
                    notif_type="bill_issued",
                    title=f"صدرت فاتورة شهر {month_num}",
                    body=(
                        f"مبلغ {format_iqd(bill_total)}، "
                        f"تاريخ الاستحقاق {format_slash_date(resolved_due)}"
                    ),
                )
        except IntegrityError:
            skipped += 1
            continue

        issued += 1
        total_amount += bill_total

    db.commit()
    return {
        "issued": issued,
        "skipped": skipped,
        "total_amount": int(total_amount) if total_amount == int(total_amount) else float(total_amount),
    }
