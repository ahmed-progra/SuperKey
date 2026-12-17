from datetime import date, datetime, timedelta, timezone
import re
from typing import Optional

BAGHDAD_TZ = timezone(timedelta(hours=3))

ARABIC_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")


class ApiErrorException(Exception):
    def __init__(self, status_code: int, code: str, message: str):
        self.status_code = status_code
        self.code = code
        self.message = message
        super().__init__(message)


def baghdad_now() -> datetime:
    """Return current Baghdad local time (UTC+3) as a naive datetime."""
    return datetime.now(BAGHDAD_TZ).replace(tzinfo=None, microsecond=0)


def baghdad_today() -> date:
    return baghdad_now().date()


def format_iso_baghdad(dt: Optional[datetime]) -> Optional[str]:
    if dt is None:
        return None
    if dt.tzinfo is not None:
        dt = dt.astimezone(BAGHDAD_TZ).replace(tzinfo=None)
    return dt.replace(microsecond=0).isoformat()


def to_ascii_digits(value: str) -> str:
    return value.translate(ARABIC_DIGITS)


def normalize_phone(phone: str, strict_iraqi: bool = False) -> str:
    raw = to_ascii_digits(phone or "").strip()
    cleaned = re.sub(r"[\s\-()]", "", raw)
    if cleaned.startswith("+964"):
        cleaned = "0" + cleaned[4:]
    elif cleaned.startswith("964") and len(cleaned) >= 12:
        cleaned = "0" + cleaned[3:]
    elif cleaned.startswith("7") and len(cleaned) == 10:
        cleaned = "0" + cleaned

    if strict_iraqi:
        if not re.fullmatch(r"07\d{9}", cleaned):
            raise ValueError("رقم الهاتف يجب أن يكون بصيغة 07XXXXXXXXX")
        return cleaned

    if not re.fullmatch(r"[0-9+]{7,30}", cleaned):
        raise ValueError("رقم الهاتف غير صالح")
    return cleaned


def normalize_line_type(line: Optional[str]) -> str:
    val = (line or "").strip().lower()
    if val in ("", "normal", "regular", "عادي", "عادية"):
        return "normal"
    if val in ("golden", "gold", "ذهبي", "ذهبية"):
        return "golden"
    raise ValueError("نوع الخط يجب أن يكون normal أو golden")


def normalize_role(role: Optional[str]) -> str:
    val = (role or "customer").strip().lower()
    if val == "user":
        return "customer"
    if val == "generator":
        return "owner"
    return val


def is_bill_overdue(status: str, due_date: date, today: Optional[date] = None) -> bool:
    ref_today = today or baghdad_today()
    return status == "unpaid" and due_date < ref_today


def format_iqd(amount: int | float) -> str:
    return f"{int(round(float(amount))):,} د.ع"


def format_slash_date(d: date) -> str:
    return d.strftime("%Y/%m/%d")
