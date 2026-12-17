from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from app import models
from app.config import (
    ACCESS_TOKEN_EXPIRE_MINUTES,
    ALGORITHM,
    ALLOW_DEMO_HEADERS,
    SECRET_KEY,
)
from app.database import get_db
from services.common import ApiErrorException, normalize_role

security = HTTPBearer(auto_error=False)
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: Session = Depends(get_db),
) -> models.User:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        subject = payload.get("sub")
        if subject is None:
            raise ValueError("Missing subject")
        user_id = int(subject)
    except (JWTError, ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: Session = Depends(get_db),
) -> Optional[models.User]:
    if credentials is None:
        return None
    return get_current_user(credentials=credentials, db=db)


def get_owner_user(
    current_user: models.User = Depends(get_current_user),
) -> models.User:
    if normalize_role(current_user.role) not in ("owner", "admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Generator owner or admin access required",
        )
    return current_user


def get_admin_user(
    current_user: models.User = Depends(get_current_user),
) -> models.User:
    if normalize_role(current_user.role) != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )
    return current_user


def get_user_subscriber_ids(db: Session, user: models.User) -> list[int]:
    ids = [
        r[0]
        for r in db.query(models.Subscriber.id)
        .filter(models.Subscriber.user_id == user.id)
        .all()
    ]
    if user.subscriber_id and user.subscriber_id not in ids:
        ids.append(user.subscriber_id)
    return ids


def verify_generator_ownership(
    db: Session,
    generator_id: int,
    current_user: models.User,
) -> models.Generator:
    generator = (
        db.query(models.Generator)
        .filter(models.Generator.id == generator_id)
        .first()
    )
    if not generator:
        raise HTTPException(status_code=404, detail="Generator not found")
    if normalize_role(current_user.role) != "admin" and generator.owner_id != current_user.id:
        raise HTTPException(
            status_code=403,
            detail="You do not have permission to access this generator",
        )
    return generator


def resolve_api_customer(
    request: Request,
    db: Session = Depends(get_db),
    user: Optional[models.User] = Depends(get_optional_user),
) -> models.Subscriber:
    """Resolve the active customer Subscriber for /api/* frontend routes."""
    if user is not None:
        sub = (
            db.query(models.Subscriber)
            .filter(models.Subscriber.user_id == user.id)
            .order_by(models.Subscriber.id.asc())
            .first()
        )
        if not sub and user.subscriber_id:
            sub = (
                db.query(models.Subscriber)
                .filter(models.Subscriber.id == user.subscriber_id)
                .first()
            )
        if not sub:
            raise ApiErrorException(404, "NOT_FOUND", "لا يوجد اشتراك مرتبط بهذا الحساب")
        return sub

    if ALLOW_DEMO_HEADERS:
        raw_id = request.headers.get("X-Customer-Id")
        if raw_id:
            try:
                sub_id = int(raw_id)
            except ValueError:
                raise ApiErrorException(400, "VALIDATION_ERROR", "معرف المشترك غير صالح")
            sub = (
                db.query(models.Subscriber)
                .filter(models.Subscriber.id == sub_id)
                .first()
            )
            if not sub:
                raise ApiErrorException(404, "NOT_FOUND", "المشترك غير موجود")
            return sub

    raise ApiErrorException(401, "UNAUTHORIZED", "يرجى تسجيل الدخول للمتابعة")


def resolve_api_owner_generator(
    request: Request,
    db: Session = Depends(get_db),
    user: Optional[models.User] = Depends(get_optional_user),
) -> models.Generator:
    """Resolve the active Generator for /api/owner/* frontend routes."""
    if user is not None:
        if normalize_role(user.role) not in ("owner", "admin"):
            raise ApiErrorException(403, "FORBIDDEN", "صلاحيات صاحب المولدة مطلوبة")
        gen = (
            db.query(models.Generator)
            .filter(models.Generator.owner_id == user.id)
            .order_by(models.Generator.id.asc())
            .first()
        )
        if not gen and normalize_role(user.role) == "admin":
            gen = db.query(models.Generator).order_by(models.Generator.id.asc()).first()
        if not gen:
            raise ApiErrorException(404, "NOT_FOUND", "لا توجد مولدة مرتبطة بهذا الحساب")
        return gen

    if ALLOW_DEMO_HEADERS:
        raw_id = request.headers.get("X-Owner-Id")
        if raw_id:
            try:
                owner_or_gen_id = int(raw_id)
            except ValueError:
                raise ApiErrorException(400, "VALIDATION_ERROR", "معرف المالك غير صالح")
            gen = (
                db.query(models.Generator)
                .filter(models.Generator.owner_id == owner_or_gen_id)
                .order_by(models.Generator.id.asc())
                .first()
            )
            if not gen:
                gen = (
                    db.query(models.Generator)
                    .filter(models.Generator.id == owner_or_gen_id)
                    .first()
                )
            if not gen:
                raise ApiErrorException(404, "NOT_FOUND", "المولدة غير موجودة")
            return gen

    raise ApiErrorException(401, "UNAUTHORIZED", "يرجى تسجيل الدخول كصاحب مولدة")
