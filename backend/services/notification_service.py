from datetime import date
from typing import Optional

from sqlalchemy.orm import Session

from app import models
from services.common import (
    ApiErrorException,
    baghdad_now,
    baghdad_today,
    format_iqd,
    format_slash_date,
)


def create_notification(
    db: Session,
    *,
    subscriber_id: Optional[int],
    user_id: Optional[int],
    bill_id: Optional[int],
    notif_type: str,
    title: str,
    body: str,
) -> models.Notification:
    notif = models.Notification(
        subscriber_id=subscriber_id,
        user_id=user_id,
        bill_id=bill_id,
        type=notif_type,
        title=title,
        body=body,
        is_read=False,
        created_at=baghdad_now(),
    )
    db.add(notif)
    db.flush()
    return notif


def ensure_due_soon_notifications(
    db: Session,
    subscriber_ids: list[int],
    today: Optional[date] = None,
) -> None:
    """Create a due_soon notification once per unpaid bill due within 3 days."""
    if not subscriber_ids:
        return
    ref_today = today or baghdad_today()
    unpaid_bills = (
        db.query(models.Bill)
        .filter(
            models.Bill.subscriber_id.in_(subscriber_ids),
            models.Bill.status == "unpaid",
        )
        .all()
    )
    created_any = False
    for bill in unpaid_bills:
        days_left = (bill.due_date - ref_today).days
        if 0 <= days_left <= 3:
            exists = (
                db.query(models.Notification.id)
                .filter(
                    models.Notification.bill_id == bill.id,
                    models.Notification.type == "due_soon",
                )
                .first()
            )
            if not exists:
                create_notification(
                    db,
                    subscriber_id=bill.subscriber_id,
                    user_id=bill.subscriber.user_id if bill.subscriber else None,
                    bill_id=bill.id,
                    notif_type="due_soon",
                    title=f"اقترب موعد استحقاق فاتورة شهر {int(bill.billing_month.split('-')[1])}",
                    body=(
                        f"مبلغ {format_iqd(bill.total_amount)}، "
                        f"تاريخ الاستحقاق {format_slash_date(bill.due_date)}"
                    ),
                )
                created_any = True
    if created_any:
        db.commit()


def send_bill_reminder(db: Session, bill: models.Bill) -> models.Notification:
    if bill.status in ("paid", "paid_cash"):
        raise ApiErrorException(
            409,
            "BILL_ALREADY_PAID",
            "تم دفع هذه الفاتورة مسبقاً ولا يمكن إرسال تذكير.",
        )
    month_num = int(bill.billing_month.split("-")[1])
    notif = create_notification(
        db,
        subscriber_id=bill.subscriber_id,
        user_id=bill.subscriber.user_id if bill.subscriber else None,
        bill_id=bill.id,
        notif_type="reminder",
        title=f"تذكير بفاتورة شهر {month_num}",
        body=(
            f"يرجى تسديد مبلغ {format_iqd(bill.total_amount)}، "
            f"تاريخ الاستحقاق {format_slash_date(bill.due_date)}"
        ),
    )
    db.commit()
    db.refresh(notif)
    return notif
