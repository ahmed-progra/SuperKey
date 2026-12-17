from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.security import get_owner_user, verify_generator_ownership
from services.billing_service import upsert_monthly_price
from services.common import normalize_role

router = APIRouter(prefix="/generators", tags=["Generators"])


@router.post("/", response_model=schemas.GeneratorResponse)
def create_generator(
    generator: schemas.GeneratorCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_owner_user),
):
    existing_generator = (
        db.query(models.Generator)
        .filter(models.Generator.phone_number == generator.phone_number)
        .first()
    )
    if existing_generator:
        raise HTTPException(
            status_code=400, detail="This phone number is already registered"
        )

    new_generator = models.Generator(
        owner_id=current_user.id,
        owner_name=generator.owner_name,
        phone_number=generator.phone_number,
        generator_name=generator.generator_name,
        address=generator.address,
    )
    db.add(new_generator)
    db.commit()
    db.refresh(new_generator)
    return new_generator


@router.get("/", response_model=List[schemas.GeneratorResponse])
def get_generators(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_owner_user),
):
    if normalize_role(current_user.role) == "admin":
        return db.query(models.Generator).all()
    return (
        db.query(models.Generator)
        .filter(models.Generator.owner_id == current_user.id)
        .all()
    )


@router.put("/{generator_id}/prices", response_model=schemas.MonthlyPriceResponse)
def set_monthly_prices(
    generator_id: int,
    payload: schemas.MonthlyPriceSet,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_owner_user),
):
    verify_generator_ownership(db, generator_id, current_user)
    row = upsert_monthly_price(
        db,
        generator_id=generator_id,
        billing_month=payload.billing_month,
        price_normal=payload.price_per_amp_normal,
        price_golden=payload.price_per_amp_golden,
    )
    db.commit()
    db.refresh(row)
    return row


@router.get("/{generator_id}/prices", response_model=List[schemas.MonthlyPriceResponse])
def get_monthly_prices(
    generator_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_owner_user),
):
    verify_generator_ownership(db, generator_id, current_user)
    return (
        db.query(models.MonthlyPrice)
        .filter(models.MonthlyPrice.generator_id == generator_id)
        .order_by(models.MonthlyPrice.billing_month.desc())
        .all()
    )
