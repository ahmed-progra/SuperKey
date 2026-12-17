from sqlalchemy.orm import Session

from app import models
from services.common import baghdad_now


def create_receipt_for_payment(
    db: Session,
    payment: models.Payment,
    bill: models.Bill,
    paid_by_name: str | None = None,
) -> models.Receipt:
    """Create a digital receipt only after a confirmed successful payment."""
    if payment.status != "successful":
        raise ValueError("Receipt can only be generated for successful payments")

    existing = (
        db.query(models.Receipt)
        .filter(models.Receipt.payment_id == payment.id)
        .first()
    )
    if existing:
        return existing

    subscriber = bill.subscriber
    generator = subscriber.generator
    receipt_no = f"RCP-{payment.id:06d}"

    receipt = models.Receipt(
        payment_id=payment.id,
        bill_id=bill.id,
        receipt_no=receipt_no,
        transaction_no=payment.transaction_reference or f"TXN-{payment.id:06d}",
        bill_code=bill.code or f"AMP-{1000 + bill.id}",
        billing_month=bill.billing_month,
        subscriber_name=subscriber.full_name,
        generator_name=generator.generator_name,
        ampere_count=bill.ampere_count,
        line_type=bill.line_type,
        price_per_ampere=bill.price_per_ampere,
        amount=payment.amount,
        payment_method=payment.payment_method,
        paid_by_name=paid_by_name,
        paid_at=payment.paid_at or baghdad_now(),
    )
    db.add(receipt)
    db.flush()
    return receipt
