from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db


router = APIRouter(
    prefix="/generators",
    tags=["Generators"]
)


# تسجيل مولّد جديد
@router.post("/", response_model=schemas.GeneratorResponse)
def create_generator(
    generator: schemas.GeneratorCreate,
    db: Session = Depends(get_db)
):
    # التأكد من عدم تكرار رقم الهاتف
    existing_generator = db.query(models.Generator).filter(
        models.Generator.phone_number == generator.phone_number
    ).first()

    if existing_generator:
        raise HTTPException(
            status_code=400,
            detail="This phone number is already registered"
        )

    # إنشاء المولّد
    new_generator = models.Generator(
        owner_name=generator.owner_name,
        phone_number=generator.phone_number,
        generator_name=generator.generator_name,
        address=generator.address
    )

    # حفظ البيانات
    db.add(new_generator)
    db.commit()
    db.refresh(new_generator)

    return new_generator


# عرض جميع المولدات
@router.get("/", response_model=List[schemas.GeneratorResponse])
def get_generators(db: Session = Depends(get_db)):
    generators = db.query(models.Generator).all()
    return generators