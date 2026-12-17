from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.security import (
    get_current_user,
    get_owner_user,
    get_user_subscriber_ids,
    verify_generator_ownership,
)
from services.common import baghdad_now, format_iqd, normalize_role
from services.notification_service import create_notification
from services.payment_service import process_electronic_payment, record_cash_payment
from services.receipt_service import create_receipt_for_payment

router = APIRouter(prefix="/payments", tags=["Payments"])


@router.post("/", response_model=schemas.PaymentResponse)
def create_payment(
    payment: schemas.PaymentCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    bill = db.query(models.Bill).filter(models.Bill.id == payment.bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")

    if payment.payment_method == "cash":
        if normalize_role(current_user.role) not in ("owner", "admin"):
            raise HTTPException(
                status_code=403,
                detail="Only authorized generator owners can record cash payments",
            )
        verify_generator_ownership(db, bill.subscriber.generator_id, current_user)
        return record_cash_payment(db, bill_id=bill.id, owner_user_id=current_user.id)

    sub_ids = get_user_subscriber_ids(db, current_user)
    payer_sub_id = sub_ids[0] if sub_ids else None
    return process_electronic_payment(
        db,
        bill_id=bill.id,
        payer_user_id=current_user.id,
        payer_subscriber_id=payer_sub_id,
        payer_name=current_user.full_name,
        provider_name=payment.provider,
        outcome=payment.outcome,
        idempotency_key=payment.idempotency_key,
        payment_method=payment.payment_method,
    )


@router.post("/{payment_id}/confirm")
def confirm_payment(
    payment_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    payment = (
        db.query(models.Payment)
        .filter(models.Payment.id == payment_id)
        .first()
    )
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")

    bill = db.query(models.Bill).filter(models.Bill.id == payment.bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")

    role = normalize_role(current_user.role)
    if role == "owner":
        verify_generator_ownership(db, bill.subscriber.generator_id, current_user)
    elif role != "admin" and payment.paid_by_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to confirm this payment")

    if payment.status != "pending":
        raise HTTPException(status_code=400, detail="Payment cannot be confirmed")

    if bill.status in ("paid", "paid_cash"):
        raise HTTPException(status_code=409, detail="Bill is already paid")

    now = baghdad_now()
    payment.status = "successful"
    payment.transaction_reference = (
        payment.transaction_reference or f"MOCK-CONF-{now.strftime('%Y%m%d%H%M%S')}-{payment.id}"
    )
    payment.paid_at = now

    try:
        updated = (
            db.query(models.Bill)
            .filter(models.Bill.id == bill.id, models.Bill.status == "unpaid")
            .update({"status": "paid"}, synchronize_session=False)
        )
        if updated == 0:
            db.rollback()
            raise HTTPException(status_code=409, detail="Bill is already paid")

        db.refresh(bill)
        is_family = (
            payment.paid_by_user_id is not None
            and bill.subscriber.user_id is not None
            and payment.paid_by_user_id != bill.subscriber.user_id
        )
        payer_name = payment.paid_by_user.full_name if (is_family and payment.paid_by_user) else None
        receipt = create_receipt_for_payment(
            db, payment=payment, bill=bill, paid_by_name=payer_name
        )
        create_notification(
            db,
            subscriber_id=bill.subscriber_id,
            user_id=bill.subscriber.user_id,
            bill_id=bill.id,
            notif_type="payment_success",
            title="تم دفع الفاتورة بنجاح",
            body=f"تم تسديد {format_iqd(bill.total_amount)} للفاتورة {bill.code or bill.id}",
        )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Bill is already paid")

    db.refresh(payment)
    return {
        "message": "Payment confirmed successfully",
        "payment_id": payment.id,
        "bill_id": bill.id,
        "bill_status": bill.status,
        "receipt_id": receipt.id,
    }


@router.get("/", response_model=List[schemas.PaymentResponse])
def get_payments(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_owner_user),
):
    if normalize_role(current_user.role) == "admin":
        return db.query(models.Payment).all()
    return (
        db.query(models.Payment)
        .join(models.Bill)
        .join(models.Subscriber)
        .join(models.Generator)
        .filter(models.Generator.owner_id == current_user.id)
        .all()
    )


@router.get("/bill/{bill_id}", response_model=List[schemas.PaymentResponse])
def get_bill_payments(
    bill_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_owner_user),
):
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    verify_generator_ownership(db, bill.subscriber.generator_id, current_user)
    return (
        db.query(models.Payment)
        .filter(models.Payment.bill_id == bill_id)
        .all()
    )


@router.get("/my", response_model=List[schemas.PaymentResponse])
def get_my_payments(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    sub_ids = get_user_subscriber_ids(db, current_user)
    filters = [models.Payment.paid_by_user_id == current_user.id]
    if sub_ids:
        filters.append(models.Bill.subscriber_id.in_(sub_ids))

    return (
        db.query(models.Payment)
        .join(models.Bill)
        .filter(or_(*filters))
        .order_by(models.Payment.created_at.desc())
        .all()
    )


@router.get("/{payment_id}/receipt", response_model=schemas.ReceiptResponse)
def get_payment_receipt(
    payment_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    payment = (
        db.query(models.Payment)
        .filter(models.Payment.id == payment_id)
        .first()
    )
    if not payment or not payment.receipt:
        raise HTTPException(status_code=404, detail="Receipt not found")

    bill = payment.bill
    role = normalize_role(current_user.role)
    sub_ids = get_user_subscriber_ids(db, current_user)
    if role == "admin":
        pass
    elif role == "owner":
        verify_generator_ownership(db, bill.subscriber.generator_id, current_user)
    elif payment.paid_by_user_id != current_user.id and bill.subscriber_id not in sub_ids:
        raise HTTPException(status_code=403, detail="Not authorized to view this receipt")

    return payment.receipt
