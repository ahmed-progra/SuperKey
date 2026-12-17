import hmac

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import models, schemas
from app.config import ADMIN_BOOTSTRAP_TOKEN
from app.database import get_db
from app.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from services.common import normalize_phone

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _link_user_subscriptions(db: Session, user: models.User) -> None:
    matching_subs = (
        db.query(models.Subscriber)
        .filter(models.Subscriber.phone_number == user.phone_number)
        .order_by(models.Subscriber.id.asc())
        .all()
    )
    changed = False
    for sub in matching_subs:
        if sub.user_id is None:
            sub.user_id = user.id
            changed = True
    if user.subscriber_id is None and matching_subs:
        user.subscriber_id = matching_subs[0].id
        changed = True
    if changed:
        db.commit()


@router.post("/register", response_model=schemas.UserResponse)
def register_user(user: schemas.UserRegister, db: Session = Depends(get_db)):
    existing_user = (
        db.query(models.User)
        .filter(models.User.phone_number == user.phone_number)
        .first()
    )
    if existing_user:
        raise HTTPException(status_code=400, detail="Phone number already registered")

    new_user = models.User(
        full_name=user.full_name,
        phone_number=user.phone_number,
        hashed_password=hash_password(user.password),
        role=user.role,
        is_active=True,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    _link_user_subscriptions(db, new_user)
    db.refresh(new_user)
    return new_user


@router.post("/login", response_model=schemas.TokenResponse)
def login_user(user: schemas.UserLogin, db: Session = Depends(get_db)):
    try:
        normalized = normalize_phone(user.phone_number, strict_iraqi=False)
    except ValueError:
        normalized = user.phone_number.strip()

    db_user = (
        db.query(models.User)
        .filter(models.User.phone_number == normalized)
        .first()
    )
    if not db_user or not verify_password(user.password, db_user.hashed_password):
        raise HTTPException(
            status_code=401, detail="Incorrect phone number or password"
        )

    if not db_user.is_active:
        raise HTTPException(status_code=403, detail="Account is inactive")

    _link_user_subscriptions(db, db_user)
    access_token = create_access_token(data={"sub": str(db_user.id)})
    return {"access_token": access_token, "token_type": "bearer"}


@router.get("/me", response_model=schemas.UserResponse)
def get_my_account(current_user: models.User = Depends(get_current_user)):
    return current_user


@router.post("/bootstrap-admin", response_model=schemas.UserResponse)
def bootstrap_admin(
    payload: schemas.AdminBootstrapRequest,
    db: Session = Depends(get_db),
):
    """Promote an existing user to admin using a configured ADMIN_BOOTSTRAP_TOKEN."""
    if not ADMIN_BOOTSTRAP_TOKEN:
        raise HTTPException(
            status_code=403,
            detail="Admin bootstrap is disabled on this server",
        )
    if not hmac.compare_digest(payload.bootstrap_token, ADMIN_BOOTSTRAP_TOKEN):
        raise HTTPException(status_code=403, detail="Invalid bootstrap token")

    user = (
        db.query(models.User)
        .filter(models.User.phone_number == payload.phone_number.strip())
        .first()
    )
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.role = "admin"
    db.commit()
    db.refresh(user)
    return user
