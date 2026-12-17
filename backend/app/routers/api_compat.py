from typing import Optional

from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.security import (
    resolve_api_customer,
    resolve_api_owner_generator,
)
from services.billing_service import issue_monthly_bills
from services.common import (
    ApiErrorException,
    baghdad_today,
    format_iso_baghdad,
    is_bill_overdue,
    normalize_phone,
)
from services.import_service import import_subscribers_file
from services.notification_service import (
    ensure_due_soon_notifications,
    send_bill_reminder,
)
from services.payment_service import process_electronic_payment, record_cash_payment

router = APIRouter(prefix="/api", tags=["Frontend API"])


def _num(val) -> int | float:
    f = float(val)
    return int(f) if f.is_integer() else f


def _serialize_bill(bill: models.Bill) -> dict:
    sub = bill.subscriber
    gen = sub.generator
    return {
        "id": bill.id,
        "code": bill.code or f"AMP-{1000 + bill.id}",
        "month": bill.billing_month,
        "subscriber_id": bill.subscriber_id,
        "subscriber_name": sub.full_name,
        "generator_name": gen.generator_name,
        "owner_name": gen.owner_name,
        "amps": bill.ampere_count,
        "line": bill.line_type,
        "price_per_amp": _num(bill.price_per_ampere),
        "total": _num(bill.total_amount),
        "issued_at": format_iso_baghdad(bill.issued_at or bill.created_at),
        "due_date": bill.due_date.isoformat(),
        "status": bill.status,
        "is_overdue": is_bill_overdue(bill.status, bill.due_date),
    }


def _serialize_payment(payment: models.Payment) -> dict:
    bill = payment.bill
    method = "cash" if payment.payment_method == "cash" else "superqi"
    return {
        "id": payment.id,
        "bill_id": payment.bill_id,
        "bill_code": bill.code or f"AMP-{1000 + bill.id}",
        "method": method,
        "amount": _num(payment.amount),
        "paid_at": format_iso_baghdad(payment.paid_at or payment.created_at),
        "transaction_no": payment.transaction_reference or f"TXN-{payment.id:06d}",
        "receipt_id": payment.receipt.id if payment.receipt else 0,
        "paid_by_subscriber_id": payment.paid_by_subscriber_id,
    }


def _serialize_receipt(receipt: models.Receipt) -> dict:
    method = "cash" if receipt.payment_method == "cash" else "superqi"
    return {
        "id": receipt.id,
        "receipt_no": receipt.receipt_no,
        "transaction_no": receipt.transaction_no,
        "bill_code": receipt.bill_code,
        "month": receipt.billing_month,
        "subscriber_name": receipt.subscriber_name,
        "generator_name": receipt.generator_name,
        "amps": receipt.ampere_count,
        "line": receipt.line_type,
        "price_per_amp": _num(receipt.price_per_ampere),
        "amount": _num(receipt.amount),
        "method": method,
        "paid_at": format_iso_baghdad(receipt.paid_at),
        "status": "success",
        "paid_by_name": receipt.paid_by_name,
    }


def _serialize_notification(n: models.Notification) -> dict:
    return {
        "id": n.id,
        "type": n.type,
        "title": n.title,
        "body": n.body,
        "bill_id": n.bill_id,
        "is_read": bool(n.is_read),
        "created_at": format_iso_baghdad(n.created_at),
    }


def _serialize_subscriber(sub: models.Subscriber, db: Session) -> dict:
    current_month = baghdad_today().strftime("%Y-%m")
    bill = (
        db.query(models.Bill)
        .filter(
            models.Bill.subscriber_id == sub.id,
            models.Bill.billing_month == current_month,
        )
        .first()
    )
    return {
        "id": sub.id,
        "name": sub.full_name,
        "phone": sub.phone_number,
        "amps": sub.ampere_count,
        "line": sub.line_type,
        "current_bill_status": bill.status if bill else None,
    }


# ---------------- Customer endpoints ----------------


@router.get("/customer/profile")
def api_customer_profile(
    customer: models.Subscriber = Depends(resolve_api_customer),
):
    gen = customer.generator
    return {
        "id": customer.id,
        "name": customer.full_name,
        "phone": customer.phone_number,
        "amps": customer.ampere_count,
        "line": customer.line_type,
        "generator_name": gen.generator_name,
        "owner_name": gen.owner_name,
    }


@router.get("/customer/bills")
def api_customer_bills(
    db: Session = Depends(get_db),
    customer: models.Subscriber = Depends(resolve_api_customer),
):
    bills = (
        db.query(models.Bill)
        .filter(models.Bill.subscriber_id == customer.id)
        .order_by(models.Bill.billing_month.desc(), models.Bill.id.desc())
        .all()
    )
    return [_serialize_bill(b) for b in bills]


@router.get("/bills/by-code/{code}")
def api_bill_by_code(
    code: str,
    db: Session = Depends(get_db),
    _customer: models.Subscriber = Depends(resolve_api_customer),
):
    cleaned = code.strip().upper()
    bill = db.query(models.Bill).filter(models.Bill.code == cleaned).first()
    if not bill:
        raise ApiErrorException(404, "NOT_FOUND", "لم يتم العثور على فاتورة بهذا الرمز")
    return _serialize_bill(bill)


@router.get("/bills/{bill_id}")
def api_bill_by_id(
    bill_id: int,
    db: Session = Depends(get_db),
    _customer: models.Subscriber = Depends(resolve_api_customer),
):
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        raise ApiErrorException(404, "NOT_FOUND", "الفاتورة غير موجودة")
    return _serialize_bill(bill)


@router.post("/payments", status_code=status.HTTP_201_CREATED)
def api_create_payment(
    payload: schemas.ApiPayRequest,
    db: Session = Depends(get_db),
    customer: models.Subscriber = Depends(resolve_api_customer),
):
    payment = process_electronic_payment(
        db,
        bill_id=payload.bill_id,
        payer_user_id=customer.user_id,
        payer_subscriber_id=customer.id,
        payer_name=customer.full_name,
        provider_name="mock",
        outcome=payload.outcome,
        idempotency_key=payload.idempotency_key,
        payment_method="superqi",
    )
    return _serialize_payment(payment)


@router.get("/customer/payments")
def api_customer_payments(
    db: Session = Depends(get_db),
    customer: models.Subscriber = Depends(resolve_api_customer),
):
    payments = (
        db.query(models.Payment)
        .join(models.Bill)
        .filter(
            models.Payment.status == "successful",
            or_(
                models.Payment.paid_by_subscriber_id == customer.id,
                (
                    (models.Bill.subscriber_id == customer.id)
                    & (models.Payment.paid_by_subscriber_id.is_(None))
                ),
            ),
        )
        .order_by(models.Payment.paid_at.desc(), models.Payment.id.desc())
        .all()
    )
    return [_serialize_payment(p) for p in payments]


@router.get("/receipts/{receipt_id}")
def api_get_receipt(
    receipt_id: int,
    db: Session = Depends(get_db),
    customer: models.Subscriber = Depends(resolve_api_customer),
):
    receipt = (
        db.query(models.Receipt)
        .filter(models.Receipt.id == receipt_id)
        .first()
    )
    if not receipt:
        raise ApiErrorException(404, "NOT_FOUND", "الإيصال غير موجود")

    payment = receipt.payment
    bill = receipt.bill
    if (
        bill.subscriber_id != customer.id
        and payment.paid_by_subscriber_id != customer.id
    ):
        raise ApiErrorException(403, "FORBIDDEN", "غير مصرح لك بعرض هذا الإيصال")

    return _serialize_receipt(receipt)


@router.get("/customer/notifications")
def api_customer_notifications(
    db: Session = Depends(get_db),
    customer: models.Subscriber = Depends(resolve_api_customer),
):
    ensure_due_soon_notifications(db, [customer.id])
    rows = (
        db.query(models.Notification)
        .filter(models.Notification.subscriber_id == customer.id)
        .order_by(models.Notification.created_at.desc(), models.Notification.id.desc())
        .all()
    )
    return [_serialize_notification(n) for n in rows]


@router.post("/customer/notifications/{notification_id}/read")
def api_mark_notification_read(
    notification_id: int,
    db: Session = Depends(get_db),
    customer: models.Subscriber = Depends(resolve_api_customer),
):
    notif = (
        db.query(models.Notification)
        .filter(
            models.Notification.id == notification_id,
            models.Notification.subscriber_id == customer.id,
        )
        .first()
    )
    if not notif:
        raise ApiErrorException(404, "NOT_FOUND", "الإشعار غير موجود")
    notif.is_read = True
    db.commit()
    return {"ok": True}


# ---------------- Owner endpoints ----------------


@router.get("/owner/summary")
def api_owner_summary(
    month: str = Query(...),
    db: Session = Depends(get_db),
    gen: models.Generator = Depends(resolve_api_owner_generator),
):
    bills = (
        db.query(models.Bill)
        .join(models.Subscriber)
        .filter(
            models.Subscriber.generator_id == gen.id,
            models.Bill.billing_month == month,
        )
        .all()
    )
    paid_bills = [b for b in bills if b.status in ("paid", "paid_cash")]
    unpaid_bills = [b for b in bills if b.status == "unpaid"]
    overdue_bills = [b for b in unpaid_bills if is_bill_overdue(b.status, b.due_date)]

    return {
        "month": month,
        "generator_name": gen.generator_name,
        "bills_count": len(bills),
        "paid_count": len(paid_bills),
        "unpaid_count": len(unpaid_bills),
        "overdue_count": len(overdue_bills),
        "collected_amount": sum(_num(b.total_amount) for b in paid_bills),
        "outstanding_amount": sum(_num(b.total_amount) for b in unpaid_bills),
    }


@router.get("/owner/subscribers")
def api_owner_subscribers(
    q: str = Query(""),
    db: Session = Depends(get_db),
    gen: models.Generator = Depends(resolve_api_owner_generator),
):
    subs = (
        db.query(models.Subscriber)
        .filter(models.Subscriber.generator_id == gen.id)
        .order_by(models.Subscriber.id.asc())
        .all()
    )
    query = q.strip().lower()
    if query:
        try:
            norm_q = normalize_phone(query, strict_iraqi=False)
        except ValueError:
            norm_q = query
        subs = [
            s
            for s in subs
            if query in s.full_name.lower() or norm_q in s.phone_number
        ]
    return [_serialize_subscriber(s, db) for s in subs]


@router.post("/owner/subscribers", status_code=status.HTTP_201_CREATED)
def api_owner_create_subscriber(
    payload: schemas.ApiSubscriberInput,
    db: Session = Depends(get_db),
    gen: models.Generator = Depends(resolve_api_owner_generator),
):
    linked_user = (
        db.query(models.User)
        .filter(models.User.phone_number == payload.phone)
        .first()
    )
    sub = models.Subscriber(
        generator_id=gen.id,
        user_id=linked_user.id if linked_user else None,
        full_name=payload.name.strip(),
        phone_number=payload.phone,
        ampere_count=payload.amps,
        line_type=payload.line,
        is_active=True,
    )
    try:
        db.add(sub)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiErrorException(
            400, "VALIDATION_ERROR", "رقم الهاتف مسجل لمشترك آخر في هذه المولدة"
        )
    db.refresh(sub)
    return _serialize_subscriber(sub, db)


@router.put("/owner/subscribers/{subscriber_id}")
def api_owner_update_subscriber(
    subscriber_id: int,
    payload: schemas.ApiSubscriberInput,
    db: Session = Depends(get_db),
    gen: models.Generator = Depends(resolve_api_owner_generator),
):
    sub = (
        db.query(models.Subscriber)
        .filter(
            models.Subscriber.id == subscriber_id,
            models.Subscriber.generator_id == gen.id,
        )
        .first()
    )
    if not sub:
        raise ApiErrorException(404, "NOT_FOUND", "المشترك غير موجود")

    sub.full_name = payload.name.strip()
    sub.phone_number = payload.phone
    sub.ampere_count = payload.amps
    sub.line_type = payload.line
    linked_user = (
        db.query(models.User)
        .filter(models.User.phone_number == payload.phone)
        .first()
    )
    sub.user_id = linked_user.id if linked_user else None

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiErrorException(
            400, "VALIDATION_ERROR", "رقم الهاتف مسجل لمشترك آخر في هذه المولدة"
        )
    db.refresh(sub)
    return _serialize_subscriber(sub, db)


@router.delete("/owner/subscribers/{subscriber_id}")
def api_owner_delete_subscriber(
    subscriber_id: int,
    db: Session = Depends(get_db),
    gen: models.Generator = Depends(resolve_api_owner_generator),
):
    sub = (
        db.query(models.Subscriber)
        .filter(
            models.Subscriber.id == subscriber_id,
            models.Subscriber.generator_id == gen.id,
        )
        .first()
    )
    if not sub:
        raise ApiErrorException(404, "NOT_FOUND", "المشترك غير موجود")

    has_paid = (
        db.query(models.Bill.id)
        .filter(
            models.Bill.subscriber_id == sub.id,
            models.Bill.status.in_(["paid", "paid_cash"]),
        )
        .first()
    )
    has_family = (
        db.query(models.Payment.id)
        .filter(models.Payment.paid_by_subscriber_id == sub.id)
        .first()
    )
    if has_paid or has_family:
        raise ApiErrorException(
            409,
            "SUBSCRIBER_HAS_PAYMENTS",
            "لا يمكن حذف مشترك لديه فواتير مدفوعة أو مدفوعات مسجلة.",
        )

    db.query(models.Notification).filter(models.Notification.subscriber_id == sub.id).delete()
    db.query(models.Bill).filter(models.Bill.subscriber_id == sub.id).delete()
    db.query(models.User).filter(models.User.subscriber_id == sub.id).update(
        {"subscriber_id": None}
    )
    db.delete(sub)
    db.commit()
    return {"ok": True}


@router.post("/owner/subscribers/import")
async def api_owner_import_subscribers(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    gen: models.Generator = Depends(resolve_api_owner_generator),
):
    raw_bytes = await file.read()
    return import_subscribers_file(
        db,
        generator_id=gen.id,
        filename=file.filename or "subscribers.csv",
        raw_bytes=raw_bytes,
    )


@router.post("/owner/bills/issue")
def api_owner_issue_bills(
    payload: schemas.IssueBillsRequest,
    db: Session = Depends(get_db),
    gen: models.Generator = Depends(resolve_api_owner_generator),
):
    return issue_monthly_bills(
        db,
        generator_id=gen.id,
        billing_month=payload.month,
        price_normal=payload.price_per_amp_normal,
        price_golden=payload.price_per_amp_golden,
        due_date=payload.due_date,
    )


@router.get("/owner/bills")
def api_owner_bills(
    month: str = Query(...),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    gen: models.Generator = Depends(resolve_api_owner_generator),
):
    bills = (
        db.query(models.Bill)
        .join(models.Subscriber)
        .filter(
            models.Subscriber.generator_id == gen.id,
            models.Bill.billing_month == month,
        )
        .order_by(models.Bill.id.asc())
        .all()
    )
    result = [_serialize_bill(b) for b in bills]
    if status_filter == "overdue":
        result = [b for b in result if b["is_overdue"]]
    elif status_filter in ("unpaid", "paid", "paid_cash"):
        result = [b for b in result if b["status"] == status_filter]
    return result


@router.get("/owner/late")
def api_owner_late(
    db: Session = Depends(get_db),
    gen: models.Generator = Depends(resolve_api_owner_generator),
):
    bills = (
        db.query(models.Bill)
        .join(models.Subscriber)
        .filter(
            models.Subscriber.generator_id == gen.id,
            models.Bill.status == "unpaid",
        )
        .order_by(models.Bill.due_date.asc())
        .all()
    )
    return [
        _serialize_bill(b)
        for b in bills
        if is_bill_overdue(b.status, b.due_date)
    ]


@router.post("/owner/bills/{bill_id}/remind")
def api_owner_remind_bill(
    bill_id: int,
    db: Session = Depends(get_db),
    gen: models.Generator = Depends(resolve_api_owner_generator),
):
    bill = (
        db.query(models.Bill)
        .join(models.Subscriber)
        .filter(
            models.Bill.id == bill_id,
            models.Subscriber.generator_id == gen.id,
        )
        .first()
    )
    if not bill:
        raise ApiErrorException(404, "NOT_FOUND", "الفاتورة غير موجودة")
    send_bill_reminder(db, bill)
    return {"ok": True}


@router.post("/owner/bills/{bill_id}/cash")
def api_owner_cash_payment(
    bill_id: int,
    db: Session = Depends(get_db),
    gen: models.Generator = Depends(resolve_api_owner_generator),
):
    bill = (
        db.query(models.Bill)
        .join(models.Subscriber)
        .filter(
            models.Bill.id == bill_id,
            models.Subscriber.generator_id == gen.id,
        )
        .first()
    )
    if not bill:
        raise ApiErrorException(404, "NOT_FOUND", "الفاتورة غير موجودة")
    payment = record_cash_payment(db, bill_id=bill.id, owner_user_id=gen.owner_id)
    return _serialize_payment(payment)
