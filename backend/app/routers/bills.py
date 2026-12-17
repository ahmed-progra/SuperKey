from decimal import Decimal
from typing import List

from fastapi import APIRouter, Depends, HTTPException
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
from services.billing_service import _next_bill_code, issue_monthly_bills
from services.common import baghdad_now, format_iqd, format_slash_date, normalize_role
from services.notification_service import create_notification, send_bill_reminder
from services.qr_service import (
    generate_qr_png_base64,
    generate_qr_token,
    verify_qr_token,
)

router = APIRouter(prefix="/bills", tags=["Bills"])


@router.post("/", response_model=schemas.BillResponse)
def create_bill(
    bill: schemas.BillCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_owner_user),
):
    subscriber = (
        db.query(models.Subscriber)
        .filter(models.Subscriber.id == bill.subscriber_id)
        .first()
    )
    if not subscriber:
        raise HTTPException(status_code=404, detail="Subscriber not found")

    verify_generator_ownership(db, subscriber.generator_id, current_user)

    amps = subscriber.ampere_count
    if bill.ampere_count is not None and bill.ampere_count != amps:
        raise HTTPException(status_code=400, detail="Ampere count mismatch")

    total = Decimal(amps) * bill.price_per_ampere
    code = _next_bill_code(db)
    now = baghdad_now()

    new_bill = models.Bill(
        subscriber_id=bill.subscriber_id,
        code=code,
        billing_month=bill.billing_month,
        ampere_count=amps,
        line_type=subscriber.line_type,
        price_per_ampere=bill.price_per_ampere,
        total_amount=total,
        due_date=bill.due_date,
        status="unpaid",
        issued_at=now,
        created_at=now,
    )
    try:
        db.add(new_bill)
        db.flush()
        new_bill.qr_token = generate_qr_token(new_bill.id, code)
        month_num = int(bill.billing_month.split("-")[1])
        create_notification(
            db,
            subscriber_id=subscriber.id,
            user_id=subscriber.user_id,
            bill_id=new_bill.id,
            notif_type="bill_issued",
            title=f"صدرت فاتورة شهر {month_num}",
            body=(
                f"مبلغ {format_iqd(total)}، "
                f"تاريخ الاستحقاق {format_slash_date(bill.due_date)}"
            ),
        )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Bill already exists")

    db.refresh(new_bill)
    return new_bill


@router.post("/issue", response_model=schemas.IssueBillsResponse)
def issue_bills_for_generator(
    payload: schemas.IssueBillsRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_owner_user),
):
    if payload.generator_id is not None:
        verify_generator_ownership(db, payload.generator_id, current_user)
        generator_id = payload.generator_id
    else:
        gen = (
            db.query(models.Generator)
            .filter(models.Generator.owner_id == current_user.id)
            .order_by(models.Generator.id.asc())
            .first()
        )
        if not gen:
            raise HTTPException(status_code=404, detail="No generator found for owner")
        generator_id = gen.id

    return issue_monthly_bills(
        db,
        generator_id=generator_id,
        billing_month=payload.month,
        price_normal=payload.price_per_amp_normal,
        price_golden=payload.price_per_amp_golden,
        due_date=payload.due_date,
    )


@router.get("/", response_model=List[schemas.BillResponse])
def get_bills(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_owner_user),
):
    if normalize_role(current_user.role) == "admin":
        return db.query(models.Bill).all()
    return (
        db.query(models.Bill)
        .join(models.Subscriber)
        .join(models.Generator)
        .filter(models.Generator.owner_id == current_user.id)
        .all()
    )


@router.get("/my", response_model=List[schemas.BillResponse])
def get_my_bills(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    sub_ids = get_user_subscriber_ids(db, current_user)
    if not sub_ids:
        raise HTTPException(status_code=404, detail="No subscriber account linked")

    return (
        db.query(models.Bill)
        .filter(models.Bill.subscriber_id.in_(sub_ids))
        .order_by(models.Bill.billing_month.desc(), models.Bill.id.desc())
        .all()
    )


@router.get("/subscriber/{subscriber_id}", response_model=List[schemas.BillResponse])
def get_subscriber_bills(
    subscriber_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    subscriber = (
        db.query(models.Subscriber)
        .filter(models.Subscriber.id == subscriber_id)
        .first()
    )
    if not subscriber:
        raise HTTPException(status_code=404, detail="Subscriber not found")

    role = normalize_role(current_user.role)
    if role == "admin":
        pass
    elif role == "owner":
        verify_generator_ownership(db, subscriber.generator_id, current_user)
    elif subscriber.id not in get_user_subscriber_ids(db, current_user):
        raise HTTPException(status_code=403, detail="Not authorized to view these bills")

    return (
        db.query(models.Bill)
        .filter(models.Bill.subscriber_id == subscriber_id)
        .order_by(models.Bill.billing_month.desc())
        .all()
    )


@router.get("/qr/{qr_token}", response_model=schemas.BillResponse)
def lookup_bill_by_qr(
    qr_token: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    parsed = verify_qr_token(qr_token)
    if not parsed:
        raise HTTPException(status_code=400, detail="Invalid or tampered QR token")
    bill_id, _ = parsed
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    return bill


@router.get("/{bill_id}/qr-image")
def get_bill_qr_image(
    bill_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")

    role = normalize_role(current_user.role)
    if role == "owner":
        verify_generator_ownership(db, bill.subscriber.generator_id, current_user)
    elif role != "admin" and bill.subscriber_id not in get_user_subscriber_ids(db, current_user):
        raise HTTPException(status_code=403, detail="Not authorized")

    token = bill.qr_token or generate_qr_token(bill.id, bill.code or f"AMP-{1000 + bill.id}")
    if bill.qr_token != token:
        bill.qr_token = token
        db.commit()
    return {
        "bill_id": bill.id,
        "code": bill.code,
        "qr_token": token,
        "qr_image_data_url": generate_qr_png_base64(token),
    }


@router.post("/{bill_id}/remind")
def remind_bill(
    bill_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_owner_user),
):
    bill = db.query(models.Bill).filter(models.Bill.id == bill_id).first()
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    verify_generator_ownership(db, bill.subscriber.generator_id, current_user)
    send_bill_reminder(db, bill)
    return {"ok": True}
