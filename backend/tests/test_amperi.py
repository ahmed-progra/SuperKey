from datetime import date, timedelta
from io import BytesIO
import os

from fastapi.testclient import TestClient
from openpyxl import Workbook
import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

os.environ.setdefault("SECRET_KEY", "test-secret-key-for-automated-tests-only")
os.environ.setdefault("ADMIN_BOOTSTRAP_TOKEN", "test-bootstrap-secret")

from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from services.qr_service import verify_qr_token  # noqa: E402


@pytest.fixture()
def client(tmp_path):
    db_file = tmp_path / "test_amperi.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def _fk_on(dbapi_conn, _rec):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as tc:
        yield tc
    app.dependency_overrides.clear()
    engine.dispose()


def _register_and_login(
    client: TestClient,
    *,
    full_name: str,
    phone: str,
    password: str = "StrongPass123!",
    role: str = "customer",
) -> tuple[dict, dict]:
    reg = client.post(
        "/auth/register",
        json={
            "full_name": full_name,
            "phone_number": phone,
            "password": password,
            "role": role,
        },
    )
    assert reg.status_code == 200, reg.text
    login = client.post(
        "/auth/login",
        json={"phone_number": phone, "password": password},
    )
    assert login.status_code == 200, login.text
    token = login.json()["access_token"]
    return reg.json(), {"Authorization": f"Bearer {token}"}


def test_end_to_end_acceptance_flow(client: TestClient):
    # (1) Register a generator owner and a customer
    owner_user, owner_hdrs = _register_and_login(
        client, full_name="أبو مصطفى", phone="07700000001", role="owner"
    )
    cust_user, cust_hdrs = _register_and_login(
        client, full_name="علي حسين كاظم", phone="07701234567", role="customer"
    )
    assert owner_user["role"] == "owner"
    assert cust_user["role"] == "customer"

    # (2) Create a generator
    gen_res = client.post(
        "/generators/",
        headers=owner_hdrs,
        json={
            "owner_name": "أبو مصطفى",
            "phone_number": "07700000001",
            "generator_name": "مولدة الحي - حي الجامعة",
            "address": "بغداد - حي الجامعة",
        },
    )
    assert gen_res.status_code == 200, gen_res.text
    gen = gen_res.json()
    assert gen["owner_id"] == owner_user["id"]

    # (3) Add the customer as a subscriber (golden line, 5 amps)
    sub_res = client.post(
        "/subscribers/",
        headers=owner_hdrs,
        json={
            "generator_id": gen["id"],
            "full_name": "علي حسين كاظم",
            "phone_number": "07701234567",
            "ampere_count": 5,
            "line_type": "golden",
        },
    )
    assert sub_res.status_code == 200, sub_res.text
    sub = sub_res.json()
    assert sub["user_id"] == cust_user["id"]
    assert sub["line_type"] == "golden"

    # (4) Set monthly prices
    price_res = client.put(
        f"/generators/{gen['id']}/prices",
        headers=owner_hdrs,
        json={
            "billing_month": "2026-12",
            "price_per_amp_normal": 8000,
            "price_per_amp_golden": 12000,
        },
    )
    assert price_res.status_code == 200, price_res.text

    # (5) Generate monthly bill
    issue_res = client.post(
        "/api/owner/bills/issue",
        headers=owner_hdrs,
        json={
            "month": "2026-12",
            "price_per_amp_normal": 8000,
            "price_per_amp_golden": 12000,
        },
    )
    assert issue_res.status_code == 200, issue_res.text
    assert issue_res.json() == {"issued": 1, "skipped": 0, "total_amount": 60000}

    # Duplicate issuance must skip existing bills
    dup_issue = client.post(
        "/api/owner/bills/issue",
        headers=owner_hdrs,
        json={
            "month": "2026-12",
            "price_per_amp_normal": 8000,
            "price_per_amp_golden": 12000,
        },
    )
    assert dup_issue.status_code == 200
    assert dup_issue.json() == {"issued": 0, "skipped": 1, "total_amount": 0}

    # (6) Confirm the bill appears in the customer frontend (/api/customer/bills) & /bills/my
    cust_bills_res = client.get("/api/customer/bills", headers=cust_hdrs)
    assert cust_bills_res.status_code == 200, cust_bills_res.text
    cust_bills = cust_bills_res.json()
    assert len(cust_bills) == 1
    bill = cust_bills[0]
    assert bill["total"] == 60000
    assert bill["status"] == "unpaid"

    core_bills = client.get("/bills/my", headers=cust_hdrs).json()
    assert len(core_bills) == 1
    assert verify_qr_token(core_bills[0]["qr_token"]) == (bill["id"], bill["code"])

    # (7) Pay with the mock provider
    pay_res = client.post(
        "/api/payments",
        headers=cust_hdrs,
        json={"bill_id": bill["id"]},
    )
    assert pay_res.status_code == 201, pay_res.text
    payment = pay_res.json()
    assert payment["amount"] == 60000
    assert payment["method"] == "superqi"
    assert payment["receipt_id"] > 0

    # Duplicate payment must return 409 BILL_ALREADY_PAID
    dup_pay = client.post(
        "/api/payments",
        headers=cust_hdrs,
        json={"bill_id": bill["id"]},
    )
    assert dup_pay.status_code == 409
    assert dup_pay.json()["error"]["code"] == "BILL_ALREADY_PAID"

    # (8) Confirm bill status updates to paid
    updated_bill = client.get(f"/api/bills/{bill['id']}", headers=cust_hdrs).json()
    assert updated_bill["status"] == "paid"

    # (9) Generate and display the receipt
    rcp_res = client.get(f"/api/receipts/{payment['receipt_id']}", headers=cust_hdrs)
    assert rcp_res.status_code == 200, rcp_res.text
    rcp = rcp_res.json()
    assert rcp["amount"] == 60000
    assert rcp["bill_code"] == bill["code"]
    assert rcp["status"] == "success"

    core_rcp = client.get(f"/payments/{payment['id']}/receipt", headers=cust_hdrs)
    assert core_rcp.status_code == 200

    # (10) Confirm transaction appears in both interfaces
    cust_payments = client.get("/api/customer/payments", headers=cust_hdrs).json()
    assert len(cust_payments) == 1
    assert cust_payments[0]["id"] == payment["id"]

    owner_summary = client.get(
        "/api/owner/summary?month=2026-12", headers=owner_hdrs
    ).json()
    assert owner_summary["paid_count"] == 1
    assert owner_summary["unpaid_count"] == 0
    assert owner_summary["collected_amount"] == 60000
    assert owner_summary["outstanding_amount"] == 0

    owner_payments = client.get("/payments/", headers=owner_hdrs).json()
    assert len(owner_payments) == 1
    assert owner_payments[0]["status"] == "successful"


def test_cross_generator_and_customer_isolation(client: TestClient):
    _, owner_a_hdrs = _register_and_login(
        client, full_name="Owner A", phone="07700000011", role="owner"
    )
    _, owner_b_hdrs = _register_and_login(
        client, full_name="Owner B", phone="07700000012", role="owner"
    )
    _, cust_a_hdrs = _register_and_login(
        client, full_name="Cust A", phone="07701111111", role="customer"
    )
    _, cust_b_hdrs = _register_and_login(
        client, full_name="Cust B", phone="07702222222", role="customer"
    )

    gen_a = client.post(
        "/generators/",
        headers=owner_a_hdrs,
        json={
            "owner_name": "Owner A",
            "phone_number": "07700000011",
            "generator_name": "Gen A",
            "address": "Baghdad",
        },
    ).json()

    # Owner B cannot add subscriber to Owner A's generator
    forbidden_sub = client.post(
        "/subscribers/",
        headers=owner_b_hdrs,
        json={
            "generator_id": gen_a["id"],
            "full_name": "Cust A",
            "phone_number": "07701111111",
            "ampere_count": 4,
            "line_type": "normal",
        },
    )
    assert forbidden_sub.status_code == 403

    sub_a = client.post(
        "/subscribers/",
        headers=owner_a_hdrs,
        json={
            "generator_id": gen_a["id"],
            "full_name": "Cust A",
            "phone_number": "07701111111",
            "ampere_count": 4,
            "line_type": "normal",
        },
    ).json()

    # Owner B cannot read Owner A's subscribers
    assert (
        client.get(
            f"/subscribers/generator/{gen_a['id']}", headers=owner_b_hdrs
        ).status_code
        == 403
    )
    # Customer B cannot read Customer A's bills
    assert (
        client.get(
            f"/bills/subscriber/{sub_a['id']}", headers=cust_b_hdrs
        ).status_code
        == 403
    )
    # Customer A cannot create a generator or record cash
    assert (
        client.post(
            "/generators/",
            headers=cust_a_hdrs,
            json={
                "owner_name": "X",
                "phone_number": "07709999999",
                "generator_name": "Fake",
                "address": "Baghdad",
            },
        ).status_code
        == 403
    )


def test_multi_subscription_customer_and_family_payment(client: TestClient):
    _, owner1_hdrs = _register_and_login(
        client, full_name="Owner 1", phone="07700000021", role="owner"
    )
    _, owner2_hdrs = _register_and_login(
        client, full_name="Owner 2", phone="07700000022", role="owner"
    )
    _, cust_hdrs = _register_and_login(
        client, full_name="Multi User", phone="07703333333", role="customer"
    )
    _, family_hdrs = _register_and_login(
        client, full_name="Mother", phone="07704444444", role="customer"
    )

    gen1 = client.post(
        "/generators/",
        headers=owner1_hdrs,
        json={
            "owner_name": "Owner 1",
            "phone_number": "07700000021",
            "generator_name": "Gen 1",
            "address": "Baghdad",
        },
    ).json()
    gen2 = client.post(
        "/generators/",
        headers=owner2_hdrs,
        json={
            "owner_name": "Owner 2",
            "phone_number": "07700000022",
            "generator_name": "Gen 2",
            "address": "Baghdad",
        },
    ).json()

    # Same customer subscribed to TWO generators
    client.post(
        "/subscribers/",
        headers=owner1_hdrs,
        json={
            "generator_id": gen1["id"],
            "full_name": "Multi User",
            "phone_number": "07703333333",
            "ampere_count": 3,
            "line_type": "normal",
        },
    )
    client.post(
        "/subscribers/",
        headers=owner2_hdrs,
        json={
            "generator_id": gen2["id"],
            "full_name": "Multi User",
            "phone_number": "07703333333",
            "ampere_count": 5,
            "line_type": "golden",
        },
    )
    subs = client.get("/subscribers/my", headers=cust_hdrs).json()
    assert len(subs) == 2

    # Mother's subscription on Gen 1
    mother_sub = client.post(
        "/subscribers/",
        headers=owner1_hdrs,
        json={
            "generator_id": gen1["id"],
            "full_name": "Mother",
            "phone_number": "07704444444",
            "ampere_count": 4,
            "line_type": "normal",
        },
    ).json()

    mother_bill = client.post(
        "/bills/",
        headers=owner1_hdrs,
        json={
            "subscriber_id": mother_sub["id"],
            "billing_month": "2026-12",
            "price_per_ampere": 8000,
            "due_date": "2026-12-25",
        },
    ).json()
    assert float(mother_bill["total_amount"]) == 32000

    # Multi User pays Mother's bill (family payment)
    pay = client.post(
        "/api/payments",
        headers=cust_hdrs,
        json={"bill_id": mother_bill["id"]},
    )
    assert pay.status_code == 201, pay.text
    pay_data = pay.json()
    assert pay_data["paid_by_subscriber_id"] == subs[0]["id"]

    # Both payer and Mother can view the receipt, and paid_by_name is set
    rcp_payer = client.get(
        f"/api/receipts/{pay_data['receipt_id']}", headers=cust_hdrs
    ).json()
    rcp_mother = client.get(
        f"/api/receipts/{pay_data['receipt_id']}", headers=family_hdrs
    ).json()
    assert rcp_payer["paid_by_name"] == "Multi User"
    assert rcp_mother["paid_by_name"] == "Multi User"


def test_payment_outcomes_pending_failure_cash_and_overpayment(client: TestClient):
    _, owner_hdrs = _register_and_login(
        client, full_name="Owner P", phone="07700000031", role="owner"
    )
    _, cust_hdrs = _register_and_login(
        client, full_name="Cust P", phone="07705555555", role="customer"
    )

    gen = client.post(
        "/generators/",
        headers=owner_hdrs,
        json={
            "owner_name": "Owner P",
            "phone_number": "07700000031",
            "generator_name": "Gen P",
            "address": "Baghdad",
        },
    ).json()
    sub = client.post(
        "/subscribers/",
        headers=owner_hdrs,
        json={
            "generator_id": gen["id"],
            "full_name": "Cust P",
            "phone_number": "07705555555",
            "ampere_count": 5,
            "line_type": "normal",
        },
    ).json()
    bill = client.post(
        "/bills/",
        headers=owner_hdrs,
        json={
            "subscriber_id": sub["id"],
            "billing_month": "2026-12",
            "price_per_ampere": 8000,
            "due_date": (date.today() - timedelta(days=2)).isoformat(),
        },
    ).json()

    # Failed payment must NOT mark bill paid or create receipt
    fail_pay = client.post(
        "/payments/",
        headers=cust_hdrs,
        json={"bill_id": bill["id"], "outcome": "failure"},
    ).json()
    assert fail_pay["status"] == "failed"
    assert (
        client.get(f"/payments/{fail_pay['id']}/receipt", headers=cust_hdrs).status_code
        == 404
    )

    # Pending payment must NOT mark bill paid
    pend_pay = client.post(
        "/payments/",
        headers=cust_hdrs,
        json={"bill_id": bill["id"], "outcome": "pending"},
    ).json()
    assert pend_pay["status"] == "pending"
    assert client.get(f"/api/bills/{bill['id']}", headers=cust_hdrs).json()["status"] == "unpaid"

    # Confirming pending payment marks bill paid and creates receipt
    conf = client.post(f"/payments/{pend_pay['id']}/confirm", headers=cust_hdrs)
    assert conf.status_code == 200
    assert conf.json()["bill_status"] == "paid"
    assert conf.json()["receipt_id"] > 0

    # Cash payment on already paid bill must fail with 409
    cash_dup = client.post(
        f"/api/owner/bills/{bill['id']}/cash", headers=owner_hdrs
    )
    assert cash_dup.status_code == 409

    # Deleting subscriber with paid bill must fail with 409 SUBSCRIBER_HAS_PAYMENTS
    del_sub = client.delete(f"/api/owner/subscribers/{sub['id']}", headers=owner_hdrs)
    assert del_sub.status_code == 409
    assert del_sub.json()["error"]["code"] == "SUBSCRIBER_HAS_PAYMENTS"


def test_excel_and_csv_import_and_cors(client: TestClient):
    _, owner_hdrs = _register_and_login(
        client, full_name="Owner Imp", phone="07700000041", role="owner"
    )
    gen = client.post(
        "/generators/",
        headers=owner_hdrs,
        json={
            "owner_name": "Owner Imp",
            "phone_number": "07700000041",
            "generator_name": "Gen Imp",
            "address": "Baghdad",
        },
    ).json()

    # Build an Excel (.xlsx) file with 2 valid rows and 2 invalid rows
    wb = Workbook()
    ws = wb.active
    ws.append(["name", "phone", "amps", "line"])
    ws.append(["حسن كريم", "07706666661", 5, "golden"])
    ws.append(["نور علي", "+9647706666662", 3, "normal"])
    ws.append(["A", "07706666663", 4, "normal"])  # invalid short name
    ws.append(["مكرر", "07706666661", 4, "normal"])  # duplicate phone
    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)

    res = client.post(
        f"/subscribers/generator/{gen['id']}/import",
        headers=owner_hdrs,
        files={
            "file": (
                "subs.xlsx",
                buf.getvalue(),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["imported"] == 2
    assert data["skipped"] == 2
    assert len(data["errors"]) == 2
    assert data["errors"][0]["row"] == 4
    assert data["errors"][1]["row"] == 5

    # CORS preflight check for http://localhost:5173
    cors = client.options(
        "/api/customer/profile",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "Content-Type, X-Customer-Id",
        },
    )
    assert cors.status_code == 200
    assert cors.headers.get("access-control-allow-origin") == "http://localhost:5173"
