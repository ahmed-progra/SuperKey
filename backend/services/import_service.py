import csv
from io import BytesIO, StringIO
from typing import Iterable

from openpyxl import load_workbook
from sqlalchemy.orm import Session

from app import models
from services.common import (
    ApiErrorException,
    normalize_line_type,
    normalize_phone,
    to_ascii_digits,
)

HEADER_ALIASES = {
    "name": "name",
    "full_name": "name",
    "الاسم": "name",
    "اسم المشترك": "name",
    "phone": "phone",
    "phone_number": "phone",
    "رقم الهاتف": "phone",
    "الهاتف": "phone",
    "amps": "amps",
    "ampere_count": "amps",
    "الأمبيرات": "amps",
    "عدد الأمبيرات": "amps",
    "line": "line",
    "line_type": "line",
    "الخط": "line",
    "نوع الخط": "line",
}


def _rows_from_csv(raw_bytes: bytes) -> list[list[str]]:
    text = raw_bytes.decode("utf-8-sig")
    sample = text[:2048]
    delimiter = ";" if sample.count(";") > sample.count(",") else ","
    reader = csv.reader(StringIO(text), delimiter=delimiter)
    return [row for row in reader]


def _rows_from_xlsx(raw_bytes: bytes) -> list[list[str]]:
    wb = load_workbook(BytesIO(raw_bytes), read_only=True, data_only=True)
    ws = wb.active
    rows: list[list[str]] = []
    for row in ws.iter_rows(values_only=True):
        rows.append(["" if cell is None else str(cell) for cell in row])
    return rows


def import_subscribers_file(
    db: Session,
    *,
    generator_id: int,
    filename: str,
    raw_bytes: bytes,
) -> dict:
    if len(raw_bytes) > 5 * 1024 * 1024:
        raise ApiErrorException(400, "VALIDATION_ERROR", "حجم الملف يتجاوز 5 ميجابايت")

    lower = (filename or "").lower()
    try:
        if lower.endswith(".xlsx"):
            rows = _rows_from_xlsx(raw_bytes)
        else:
            rows = _rows_from_csv(raw_bytes)
    except Exception:
        raise ApiErrorException(400, "VALIDATION_ERROR", "تعذّر قراءة الملف؛ تأكد من صيغة CSV أو XLSX")

    if not rows:
        raise ApiErrorException(400, "VALIDATION_ERROR", "الملف فارغ")

    header_map: dict[str, int] = {}
    for idx, col in enumerate(rows[0]):
        key = HEADER_ALIASES.get(col.strip().lower()) or HEADER_ALIASES.get(col.strip())
        if key:
            header_map[key] = idx

    if not {"name", "phone", "amps"}.issubset(header_map.keys()):
        raise ApiErrorException(
            400,
            "VALIDATION_ERROR",
            "ترويسة الملف يجب أن تحتوي على: name, phone, amps",
        )

    existing_phones = {
        r[0]
        for r in db.query(models.Subscriber.phone_number)
        .filter(models.Subscriber.generator_id == generator_id)
        .all()
    }
    seen_in_file: set[str] = set()

    imported = 0
    skipped = 0
    errors: list[dict] = []

    for row_num, row in enumerate(rows[1:], start=2):
        if not any(cell.strip() for cell in row):
            continue

        def _get(field: str) -> str:
            col_idx = header_map.get(field)
            if col_idx is None or col_idx >= len(row):
                return ""
            return row[col_idx].strip()

        name = _get("name")
        raw_phone = _get("phone")
        raw_amps = to_ascii_digits(_get("amps"))
        raw_line = _get("line")

        if len(name) < 2:
            skipped += 1
            errors.append({"row": row_num, "message": "الاسم قصير جداً أو مفقود"})
            continue

        try:
            phone = normalize_phone(raw_phone, strict_iraqi=True)
        except ValueError as exc:
            skipped += 1
            errors.append({"row": row_num, "message": str(exc)})
            continue

        if phone in existing_phones or phone in seen_in_file:
            skipped += 1
            errors.append({"row": row_num, "message": f"رقم الهاتف {phone} مكرر أو مسجل مسبقاً"})
            continue

        try:
            amps = int(float(raw_amps))
            if amps <= 0:
                raise ValueError
        except ValueError:
            skipped += 1
            errors.append({"row": row_num, "message": "عدد الأمبيرات يجب أن يكون رقماً موجباً"})
            continue

        try:
            line_type = normalize_line_type(raw_line)
        except ValueError as exc:
            skipped += 1
            errors.append({"row": row_num, "message": str(exc)})
            continue

        linked_user = (
            db.query(models.User)
            .filter(models.User.phone_number == phone)
            .first()
        )
        sub = models.Subscriber(
            generator_id=generator_id,
            user_id=linked_user.id if linked_user else None,
            full_name=name,
            phone_number=phone,
            ampere_count=amps,
            line_type=line_type,
            is_active=True,
        )
        db.add(sub)
        seen_in_file.add(phone)
        imported += 1

    db.commit()
    return {"imported": imported, "skipped": skipped, "errors": errors}
