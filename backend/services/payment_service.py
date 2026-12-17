from typing import Optional

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import models
from services.common import ApiErrorException, baghdad_now, format_iqd
from services.notification_service import create_notification
from services.payment_provider import get_payment_provider
from services.receipt_service import create_receipt_for_payment


def process_electronic_payment(
    db: Session,
    *,
    bill_id: int,
    payer_user_id: Optional[int] = None,
    payer_subscriber_id: Optional[int] = None,
    payer_name: Optional[str] = None,
    provider_name: str = "mock",
    outcome: str = "success",
    idempotency_key: Optional[str] = None,
    payment_method: str = "superqi",
) -> models.Payment:
    if idempotency_key:
        existing_idem = (
            db.query(models.Payment)
            .filter(models.Payment.idempotency_key == idempotency_key)
            .first()
        )
        if existing_idem:
            return existing_idem

    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        raise ApiErrorException(404, "NOT_FOUND", "الفاتورة غير موجودة")

    if bill.status in ("paid", "paid_cash"):
        raise ApiErrorException(409, "BILL_ALREADY_PAID", "هذه الفاتورة مدفوعة مسبقاً.")

    # Never trust amount from client: always use bill.total_amount
    provider = get_payment_provider(provider_name)
    try:
        result = provider.initiate_payment(
            bill_id=bill.id,
            amount=bill.total_amount,
            outcome=outcome,
            idempotency_key=idempotency_key,
        )
    except NotImplementedError as exc:
        raise ApiErrorException(501, "SERVER_ERROR", str(exc))

    now = baghdad_now()
    is_family = (
        payer_subscriber_id is not None and payer_subscriber_id != bill.subscriber_id
    ) or (
        payer_user_id is not None
        and bill.subscriber.user_id is not None
        and payer_user_id != bill.subscriber.user_id
    )
    resolved_payer_name = payer_name if is_family else None

    payment = models.Payment(
        bill_id=bill.id,
        paid_by_user_id=payer_user_id,
        paid_by_subscriber_id=payer_subscriber_id if is_family else None,
        amount=bill.total_amount,
        payment_method=payment_method,
        provider=result.provider,
        status=result.status,
        transaction_reference=result.transaction_reference,
        idempotency_key=idempotency_key,
        paid_at=now if result.status == "successful" else None,
        created_at=now,
    )

    try:
        db.add(payment)
        db.flush()
        if result.status == "successful":
            # Atomic conditional update prevents race conditions
            updated = (
                db.query(models.Bill)
                .filter(models.Bill.id == bill.id, models.Bill.status == "unpaid")
                .update({"status": "paid"}, synchronize_session=False)
            )
            if updated == 0:
                db.rollback()
                raise ApiErrorException(409, "BILL_ALREADY_PAID", "هذه الفاتورة مدفوعة مسبقاً.")

            db.refresh(bill)
            create_receipt_for_payment(
                db, payment=payment, bill=bill, paid_by_name=resolved_payer_name
            )
            create_notification(
                db,
                subscriber_id=bill.subscriber_id,
                user_id=bill.subscriber.user_id,
                bill_id=bill.id,
                notif_type="payment_success",
                title="تم دفع الفاتورة بنجاح",
                body=(
                    f"تم تسديد {format_iqd(bill.total_amount)} "
                    f"للفاتورة {bill.code or bill.id}"
                    + (f" بواسطة {resolved_payer_name}" if resolved_payer_name else "")
                ),
            )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiErrorException(409, "BILL_ALREADY_PAID", "هذه الفاتورة مدفوعة مسبقاً.")

    db.refresh(payment)
    return payment


def record_cash_payment(
    db: Session,
    *,
    bill_id: int,
    owner_user_id: Optional[int] = None,
) -> models.Payment:
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        raise ApiErrorException(404, "NOT_FOUND", "الفاتورة غير موجودة")

    if bill.status in ("paid", "paid_cash"):
        raise ApiErrorException(409, "BILL_ALREADY_PAID", "هذه الفاتورة مدفوعة مسبقاً.")

    now = baghdad_now()
    payment = models.Payment(
        bill_id=bill.id,
        paid_by_user_id=owner_user_id,
        paid_by_subscriber_id=None,
        amount=bill.total_amount,
        payment_method="cash",
        provider="cash",
        status="successful",
        transaction_reference=f"CASH-{now.strftime('%Y%m%d%H%M%S')}-{bill.id}",
        paid_at=now,
        created_at=now,
    )

    try:
        db.add(payment)
        db.flush()
        updated = (
            db.query(models.Bill)
            .filter(models.Bill.id == bill.id, models.Bill.status == "unpaid")
            .update({"status": "paid_cash"}, synchronize_session=False)
        )
        if updated == 0:
            db.rollback()
            raise ApiErrorException(409, "BILL_ALREADY_PAID", "هذه الفاتورة مدفوعة مسبقاً.")

        db.refresh(bill)
        create_receipt_for_payment(db, payment=payment, bill=bill, paid_by_name=None)
        create_notification(
            db,
            subscriber_id=bill.subscriber_id,
            user_id=bill.subscriber.user_id,
            bill_id=bill.id,
            notif_type="payment_success",
            title="تم تسجيل الدفع النقدي",
            body=f"تم استلام مبلغ {format_iqd(bill.total_amount)} نقداً للفاتورة {bill.code or bill.id}",
        )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiErrorException(409, "BILL_ALREADY_PAID", "هذه الفاتورة مدفوعة مسبقاً.")

    db.refresh(payment)
    return payment
