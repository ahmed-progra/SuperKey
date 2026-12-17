import base64
import hashlib
import hmac
from io import BytesIO
from typing import Optional

import qrcode

from app.config import SECRET_KEY


def generate_qr_token(bill_id: int, bill_code: str) -> str:
    """Create an HMAC-signed opaque token identifying a bill without exposing amounts or PII."""
    payload = f"AMP1:{bill_id}:{bill_code}"
    sig = hmac.new(
        SECRET_KEY.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:24]
    return f"{payload}:{sig}"


def verify_qr_token(token: str) -> Optional[tuple[int, str]]:
    """Verify an HMAC-signed QR token and return (bill_id, bill_code) if valid."""
    parts = (token or "").strip().split(":")
    if len(parts) != 4 or parts[0] != "AMP1":
        return None
    try:
        bill_id = int(parts[1])
    except ValueError:
        return None
    bill_code = parts[2]
    payload = f"AMP1:{bill_id}:{bill_code}"
    expected_sig = hmac.new(
        SECRET_KEY.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:24]
    if not hmac.compare_digest(parts[3], expected_sig):
        return None
    return bill_id, bill_code


def generate_qr_png_base64(token: str) -> str:
    """Render a QR code PNG as a base64 data URI."""
    img = qrcode.make(token)
    buf = BytesIO()
    img.save(buf, format="PNG")
    encoded = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{encoded}"
