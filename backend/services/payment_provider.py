from abc import ABC, abstractmethod
from dataclasses import dataclass
from decimal import Decimal
from typing import Optional
from uuid import uuid4

from services.common import baghdad_now


@dataclass
class PaymentProviderResult:
    status: str  # "successful" | "failed" | "pending"
    transaction_reference: Optional[str]
    provider: str
    message: str
    is_mock: bool = True


class PaymentProvider(ABC):
    name: str = "base"
    is_mock: bool = True

    @abstractmethod
    def initiate_payment(
        self,
        bill_id: int,
        amount: Decimal,
        outcome: str = "success",
        idempotency_key: Optional[str] = None,
    ) -> PaymentProviderResult:
        raise NotImplementedError


class MockPaymentProvider(PaymentProvider):
    """Simulated SuperQi payment provider for local development and testing."""

    name = "mock"
    is_mock = True

    def initiate_payment(
        self,
        bill_id: int,
        amount: Decimal,
        outcome: str = "success",
        idempotency_key: Optional[str] = None,
    ) -> PaymentProviderResult:
        normalized = (outcome or "success").strip().lower()
        stamp = baghdad_now().strftime("%Y%m%d")
        short_id = uuid4().hex[:8].upper()

        if normalized in ("success", "successful"):
            return PaymentProviderResult(
                status="successful",
                transaction_reference=f"MOCK-TXN-{stamp}-{short_id}",
                provider=self.name,
                message="تمت عملية الدفع بنجاح (محاكاة)",
                is_mock=True,
            )
        if normalized == "pending":
            return PaymentProviderResult(
                status="pending",
                transaction_reference=f"MOCK-PEND-{stamp}-{short_id}",
                provider=self.name,
                message="عملية الدفع قيد الانتظار (محاكاة)",
                is_mock=True,
            )
        return PaymentProviderResult(
            status="failed",
            transaction_reference=None,
            provider=self.name,
            message="فشلت عملية الدفع (محاكاة)",
            is_mock=True,
        )


class SuperQiPaymentProvider(PaymentProvider):
    """Replaceable interface for live SuperQi merchant payments (not configured in prototype)."""

    name = "superqi"
    is_mock = False

    def initiate_payment(
        self,
        bill_id: int,
        amount: Decimal,
        outcome: str = "success",
        idempotency_key: Optional[str] = None,
    ) -> PaymentProviderResult:
        raise NotImplementedError(
            "SuperQi live payment gateway is not configured; use MockPaymentProvider."
        )


def get_payment_provider(provider_name: str = "mock") -> PaymentProvider:
    name = (provider_name or "mock").strip().lower()
    if name == "mock":
        return MockPaymentProvider()
    if name == "superqi":
        return SuperQiPaymentProvider()
    raise ValueError(f"Unsupported payment provider: {provider_name}")
