from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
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
from services.common import normalize_role
from services.import_service import import_subscribers_file

router = APIRouter(prefix="/subscribers", tags=["Subscribers"])


@router.post("/", response_model=schemas.SubscriberResponse)
def create_subscriber(
    subscriber: schemas.SubscriberCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_owner_user),
):
    verify_generator_ownership(db, subscriber.generator_id, current_user)

    linked_user = (
        db.query(models.User)
        .filter(models.User.phone_number == subscriber.phone_number)
        .first()
    )

    new_subscriber = models.Subscriber(
        generator_id=subscriber.generator_id,
        user_id=linked_user.id if linked_user else None,
        full_name=subscriber.full_name,
        phone_number=subscriber.phone_number,
        ampere_count=subscriber.ampere_count,
        line_type=subscriber.line_type,
        is_active=True,
    )
    try:
        db.add(new_subscriber)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail="A subscriber with this phone number already exists in this generator",
        )
    db.refresh(new_subscriber)
    return new_subscriber


@router.get("/", response_model=List[schemas.SubscriberResponse])
def get_subscribers(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_owner_user),
):
    if normalize_role(current_user.role) == "admin":
        return db.query(models.Subscriber).all()
    return (
        db.query(models.Subscriber)
        .join(models.Generator)
        .filter(models.Generator.owner_id == current_user.id)
        .all()
    )


@router.get("/my", response_model=List[schemas.SubscriberResponse])
def get_my_subscriptions(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    sub_ids = get_user_subscriber_ids(db, current_user)
    if not sub_ids:
        return []
    return (
        db.query(models.Subscriber)
        .filter(models.Subscriber.id.in_(sub_ids))
        .order_by(models.Subscriber.id.asc())
        .all()
    )


@router.get("/generator/{generator_id}", response_model=List[schemas.SubscriberResponse])
def get_generator_subscribers(
    generator_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_owner_user),
):
    verify_generator_ownership(db, generator_id, current_user)
    return (
        db.query(models.Subscriber)
        .filter(models.Subscriber.generator_id == generator_id)
        .all()
    )


@router.put("/{subscriber_id}", response_model=schemas.SubscriberResponse)
def update_subscriber(
    subscriber_id: int,
    payload: schemas.SubscriberUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_owner_user),
):
    sub = (
        db.query(models.Subscriber)
        .filter(models.Subscriber.id == subscriber_id)
        .first()
    )
    if not sub:
        raise HTTPException(status_code=404, detail="Subscriber not found")
    verify_generator_ownership(db, sub.generator_id, current_user)

    if payload.full_name is not None:
        sub.full_name = payload.full_name
    if payload.phone_number is not None:
        sub.phone_number = payload.phone_number
        linked_user = (
            db.query(models.User)
            .filter(models.User.phone_number == payload.phone_number)
            .first()
        )
        sub.user_id = linked_user.id if linked_user else None
    if payload.ampere_count is not None:
        sub.ampere_count = payload.ampere_count
    if payload.line_type is not None:
        sub.line_type = payload.line_type
    if payload.is_active is not None:
        sub.is_active = payload.is_active

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail="A subscriber with this phone number already exists in this generator",
        )
    db.refresh(sub)
    return sub


@router.delete("/{subscriber_id}")
def delete_subscriber(
    subscriber_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_owner_user),
):
    sub = (
        db.query(models.Subscriber)
        .filter(models.Subscriber.id == subscriber_id)
        .first()
    )
    if not sub:
        raise HTTPException(status_code=404, detail="Subscriber not found")
    verify_generator_ownership(db, sub.generator_id, current_user)

    has_paid = (
        db.query(models.Bill.id)
        .filter(
            models.Bill.subscriber_id == sub.id,
            models.Bill.status.in_(["paid", "paid_cash"]),
        )
        .first()
    )
    has_family_payments = (
        db.query(models.Payment.id)
        .filter(models.Payment.paid_by_subscriber_id == sub.id)
        .first()
    )
    if has_paid or has_family_payments:
        raise HTTPException(
            status_code=409,
            detail="Cannot delete subscriber with existing paid bills or family payments",
        )

    db.query(models.Notification).filter(models.Notification.subscriber_id == sub.id).delete()
    db.query(models.Bill).filter(models.Bill.subscriber_id == sub.id).delete()
    db.query(models.User).filter(models.User.subscriber_id == sub.id).update(
        {"subscriber_id": None}
    )
    db.delete(sub)
    db.commit()
    return {"ok": True}


@router.post("/generator/{generator_id}/import")
async def import_subscribers(
    generator_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_owner_user),
):
    verify_generator_ownership(db, generator_id, current_user)
    raw_bytes = await file.read()
    return import_subscribers_file(
        db,
        generator_id=generator_id,
        filename=file.filename or "subscribers.csv",
        raw_bytes=raw_bytes,
    )
