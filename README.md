# أمبيري (Amperi)

> A mini app inside **SuperQi (سوبر كي)** that moves the monthly private-generator subscription payment in Iraq from cash to digital.

This file is the **single source of truth** for the project. Every person and every AI working on Amperi must read it fully before starting, and must follow the **API contract (Section 9)** exactly.

---

## 1. Project status

- **Stage:** university project — a **working prototype** to demo to our professor.
- This repository has a working frontend and browser mock. The planned FastAPI service and database are pending delivery. All prototype payments are simulated.
- Scope: **Phase 1 (MVP) only.** Do not build Phase 2 or 3 features (Section 5).

---

## 2. Context: SuperQi and mini apps

- **SuperQi (سوبر كي)** is an Iraqi super app linked to the **Qi card (بطاقة كي)**. Many government employees and retirees receive their salaries on Qi cards.
- A **mini app** opens *inside* SuperQi. The user downloads nothing new; they tap its icon inside SuperQi.
- Amperi is **one mini app with two sides**:
  - **Generator owner (صاحب المولدة)** — from a SuperQi business (merchant) account.
  - **Subscriber / customer (المشترك)** — from a normal SuperQi personal account.

---

## 3. The problem

Most Iraqi households pay a **second electricity bill every month** to a local private generator owner (المولدة الأهلية), because public power is not available all day.

- Payment is **cash**, collected by a **collector (جابي)** knocking on doors.
- Usually **no receipt**, only paper notebooks.
- The **price per amp (سعر الأمبير)** is set monthly by provincial councils and changes often.
- Many owners don't follow the official price; disputes happen and nobody has a shared record.

### Evidence (from the project document)
| Fact | Source |
|------|--------|
| Kurdistan Region alone: 7,354 private generators serving 1,311,598 subscribers | GIZ, 2025 |
| Baghdad, Nov 2026: 12,000 IQD/amp golden line, 8,000 IQD/amp normal line | 964, 2026 |
| Baghdad council preparing an e-collection app because ~40% of owners ignore the official price | Shafaq News |
| Kirkuk protests and clashes after the amp price rose, Nov 2026 | 964, 2026 |

> Numbers come from the original project document. Check them against the sources before presenting.

---

## 4. The solution

1. The owner registers the generator and subscribers (name, phone, amps, line type: normal or golden), or imports them from Excel (CSV).
2. At the start of each month the owner enters the price per amp → the backend issues **all bills at once** (`total = amps × price`).
3. Each subscriber sees the bill on their phone (and gets a notification).
4. The subscriber pays from their SuperQi balance → money goes to the owner.
5. The bill becomes **paid** and both sides get a **digital receipt**.
6. The owner sees **late payers**, sends reminders, and logs **cash** payments manually so the record stays complete.

**Main selling point (Phase 2, not built now):** auto-pay on salary day.

---

## 5. Features by phase

| Feature | For | Phase |
|---------|-----|-------|
| Subscriber list + Excel (CSV) import | Owner | **1** |
| Issue the month's bills in one tap | Owner | **1** |
| Pay through SuperQi (mock) + digital receipt | Customer | **1** |
| Payment history | Customer | **1** |
| Late payers list + reminders | Owner | **1** |
| Log cash payments manually | Owner | **1** |
| «ادفع عن أهلي» — pay another household's bill by bill code | Customer | **1** |
| Notifications (bill issued, due soon, reminder, payment success) | Customer | **1** |
| Auto-pay on salary day | Customer | 2 |
| QR code scanning for bills | Customer | 2 |
| Offline collector mode + Bluetooth receipt printing | Owner | 2 |
| Maintenance/outage notifications, requests for more amps | Both | 2 |
| Profit dashboard (collections vs fuel, maintenance, salaries) | Owner | 2 |
| Fuel advance based on collection history | Owner | 3 |
| Optional «ملتزمة بالتسعيرة الرسمية» badge | Both | 3 |
| Cashback for on-time payment | Customer | 3 |

---

## 6. Architecture

```
┌─────────────────────────── frontend (one React app) ───────────────────────────┐
│  /              → role choice (remembered) → customer or owner side             │
│  /customer/*    → customer interface                                            │
│  /owner/*       → owner interface                                               │
│  src/api/       → the ONLY place that talks to the backend (real or mock)       │
└──────────────────────────────────────┬──────────────────────────────────────────┘
                                       │ HTTP JSON (Section 9)
┌──────────────────────────────────────▼──────────────────────────────────────────┐
│  backend (FastAPI)  →  database (SQLite via SQLAlchemy)                          │
│  mock payment gateway inside the backend                                         │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Stack (fixed — do not change)
| Part | Tech |
|------|------|
| Frontend | React + TypeScript + Vite + Tailwind CSS + React Router |
| Backend | Python + FastAPI + Pydantic + SQLAlchemy |
| Database | SQLite (one file, `backend/amperi.db`) — switchable to PostgreSQL later |
| Payment | Mock gateway inside the backend |

### Target repository layout (backend pending)
```
amperi/
├── README.md                  ← this file
├── backend/
│   ├── app/
│   │   ├── main.py            ← FastAPI app, CORS, routers
│   │   ├── db.py              ← engine, session
│   │   ├── models.py          ← SQLAlchemy tables (Section 8)
│   │   ├── schemas.py         ← Pydantic request/response shapes (Section 9)
│   │   ├── seed.py            ← demo data (Section 10)
│   │   └── routers/
│   │       ├── customer.py
│   │       ├── owner.py
│   │       ├── bills.py
│   │       └── payments.py
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── api/
    │   │   ├── types.ts       ← TypeScript types = Section 9 exactly
    │   │   ├── client.ts      ← real HTTP calls
    │   │   ├── mock.ts        ← same functions, fake data (when backend not ready)
    │   │   └── index.ts       ← picks client or mock from VITE_USE_MOCK
    │   ├── shared/            ← components used by both sides (header, buttons, cards, states)
    │   ├── customer/          ← customer pages + components
    │   ├── owner/             ← owner pages + components
    │   └── App.tsx            ← routes
    └── .env                   ← VITE_API_URL, VITE_USE_MOCK
```

### Rules for everyone
- **One app.** Customer and owner sides live in the same frontend, under different routes, sharing `src/shared/` and `src/api/`.
- Pages never call `fetch` directly — only through `src/api/`.
- The API owns issued totals, payment status and overdue flags. The UI estimates before issuance and aggregates returned totals for charts and filtered lists.
- Never rename a field or endpoint without updating this README first.
- All UI text in **Arabic**, `dir="rtl"`, mobile-first, large readable font (many users are older).
- Every screen sits under a simple mini-app header (back, «أمبيري», close) so it looks like it is inside SuperQi.
- Write "سوبر كي" as text — **do not use the real SuperQi logo**.
- Fake data must look like demo data — never present it as real.
- Every data screen handles 4 states: **loading, empty, error, success**.

---

## 7. Screens

### Entry
| Route | Screen |
|-------|--------|
| `/` | Role choice: «أنا مشترك» → `/customer`, «أنا صاحب المولدة» → `/owner`. Remembered on the device; «تبديل الحساب» in the top bar returns here |

### Customer (`/customer/*`)
| Route | Screen | API |
|-------|--------|-----|
| `/customer` | Home — customer name, generator, current bill, amount due, status | profile, bills |
| `/customer/bills` | My bills — all bills with status badge | bills |
| `/customer/bills/:id` | Bill details + «ادفع الآن» | bill by id |
| `/customer/pay/:billId` | Mock SuperQi payment sheet — verified payee, amount, «تأكيد الدفع» | payments |
| `/customer/receipts/:id` | Digital receipt | receipt |
| `/customer/payments` | Payment history | payments list |
| `/customer/family` | «ادفع عن أهلي» — enter bill code → show bill → pay | bill by code, payments |
| `/customer/notifications` | Notifications | notifications |

### Owner (`/owner/*`)
| Route | Screen | API |
|-------|--------|-----|
| `/owner` | Home: month collected, paid/unpaid ring, late list, 6-month SuperQi vs cash chart | summary, bills, late |
| `/owner/subscribers` | Subscribers: search, line filter, add / edit / delete in a sheet | subscribers |
| `/owner/subscribers/import` | CSV import: upload → preview (valid / error / duplicate) → import; CSV template | import |
| `/owner/bills` | Bills of a month, filter by status, search; remind or log cash per bill | bills, remind |
| `/owner/bills/issue` | Issue monthly bills: price per amp (normal + golden), estimate, preview, past prices | issue, bills |
| `/owner/collect` | Collected per month, SuperQi vs cash | bills |
| `/owner/collect/cash` | Log a cash payment for an unpaid bill (`?bill=` or `?subscriber=`) | cash |
| `/owner/late` | Late payers: select, bulk remind, log cash | late, remind |
| `/owner/notifications` | Owner notifications (mock only; proposed endpoint, empty in real mode) | none in Section 9 |
| `/owner/profile` | Generator profile, read-only | summary, subscribers |

### Demo flow (must work end to end)
Use the existing customer with ID 1. Find their unpaid bill, pay it, open the receipt and verify the same month on the owner side. Adding a subscriber does not switch the customer identity. See [the mock demo](DEMO.md) and [the separate integration checks](docs/API_CHECKLIST.md).

---

## 8. Data model (database)

All money is an **integer in IQD**. All dates are ISO strings (`2026-12-15`, `2026-12-15T18:30:00`). All IDs are integers. Field names are **snake_case** everywhere.

```
generators     id, name, area, owner_name
subscribers    id, generator_id, name, phone, amps, line ("normal" | "golden")
bills          id, code, subscriber_id, month ("YYYY-MM"), amps, line, price_per_amp,
               total, issued_at, due_date, status ("unpaid" | "paid" | "paid_cash")
payments       id, bill_id, method ("superqi" | "cash"), amount, paid_at,
               transaction_no, paid_by_subscriber_id (nullable)
receipts       id, payment_id, receipt_no, created_at
notifications  id, subscriber_id, type, title, body, bill_id (nullable),
               is_read, created_at
```

### Business rules (backend enforces them)
- `total = amps × price_per_amp`. `amps`, `line` and `price_per_amp` are **copied into the bill** when it is issued, so later edits to the subscriber don't change old bills.
- One bill per subscriber per month. Issuing the same month again **skips** subscribers who already have a bill.
- `due_date` = issue date + 10 days.
- `code` = short unique code shown on the bill, e.g. `AMP-4821`, used by «ادفع عن أهلي».
- **Stored status** is only `unpaid`, `paid` or `paid_cash`.
- **`is_overdue`** is calculated, never stored: `status == "unpaid" and due_date < today`.
- A bill can be paid **once**. Paying a paid bill returns `409 BILL_ALREADY_PAID`.
- Every successful payment (SuperQi or cash) creates **one payment + one receipt**.
- `transaction_no` like `TXN-20261215-000123`; `receipt_no` like `RCP-000123`.
- Notifications the backend creates:
  | type | When |
  |------|------|
  | `bill_issued` | A bill is issued for the subscriber |
  | `due_soon` | When the customer loads notifications and an unpaid bill is due within 3 days — once per bill |
  | `reminder` | Owner presses «إرسال تذكير» |
  | `payment_success` | A payment for the subscriber's bill succeeds |

---

## 9. API contract

Base URL: `http://localhost:8000` (frontend reads it from `VITE_API_URL`).

### Demo identity (no real login in the prototype)
| Header | Used by | Demo value |
|--------|---------|------------|
| `X-Customer-Id` | all `/api/customer/*`, `/api/payments`, `/api/bills/*`, `/api/receipts/*` | `1` |
| `X-Owner-Id` | all `/api/owner/*` | `1` |

Missing or unknown ID → `401 UNAUTHORIZED`.

### Error format (all endpoints)
```json
{ "error": { "code": "BILL_ALREADY_PAID", "message": "هذه الفاتورة مدفوعة مسبقاً" } }
```
| HTTP | code | When |
|------|------|------|
| 400 | `VALIDATION_ERROR` | Bad or missing fields |
| 401 | `UNAUTHORIZED` | Missing / unknown demo header |
| 403 | `FORBIDDEN` | Accessing another customer's receipt/payment |
| 404 | `NOT_FOUND` | Bill, receipt or subscriber not found |
| 409 | `BILL_ALREADY_PAID` | Paying an already-paid bill by cash or SuperQi |
| 409 | `SUBSCRIBER_HAS_PAYMENTS` | Deleting a subscriber who has paid bills |
| 500 | `SERVER_ERROR` | Anything unexpected |

### Shared response shapes

**Bill**
```json
{
  "id": 12,
  "code": "AMP-4821",
  "month": "2026-12",
  "subscriber_id": 1,
  "subscriber_name": "علي حسين كاظم",
  "generator_name": "مولدة الحي - حي الجامعة",
  "owner_name": "أبو مصطفى",
  "amps": 5,
  "line": "golden",
  "price_per_amp": 12000,
  "total": 60000,
  "issued_at": "2026-12-01T09:00:00",
  "due_date": "2026-12-11",
  "status": "unpaid",
  "is_overdue": true
}
```

**Payment**
```json
{
  "id": 7,
  "bill_id": 12,
  "bill_code": "AMP-4821",
  "method": "superqi",
  "amount": 60000,
  "paid_at": "2026-12-15T18:30:00",
  "transaction_no": "TXN-20261215-000007",
  "receipt_id": 7,
  "paid_by_subscriber_id": null
}
```

**Receipt**
```json
{
  "id": 7,
  "receipt_no": "RCP-000007",
  "transaction_no": "TXN-20261215-000007",
  "bill_code": "AMP-4821",
  "month": "2026-12",
  "subscriber_name": "علي حسين كاظم",
  "generator_name": "مولدة الحي - حي الجامعة",
  "amps": 5,
  "line": "golden",
  "price_per_amp": 12000,
  "amount": 60000,
  "method": "superqi",
  "paid_at": "2026-12-15T18:30:00",
  "status": "success",
  "paid_by_name": null
}
```

**Notification**
```json
{
  "id": 3,
  "type": "bill_issued",
  "title": "صدرت فاتورة شهر 12",
  "body": "مبلغ 60,000 د.ع، تاريخ الاستحقاق 2026/12/11",
  "bill_id": 12,
  "is_read": false,
  "created_at": "2026-12-01T09:00:00"
}
```

**Subscriber**
```json
{ "id": 1, "name": "علي حسين كاظم", "phone": "07701234567", "amps": 5, "line": "golden",
  "current_bill_status": "unpaid" }
```
`current_bill_status` = status of this month's bill, or `null` if not issued yet.

### Customer endpoints
| Method | Path | Request | Response |
|--------|------|---------|----------|
| GET | `/api/customer/profile` | — | `{ "id", "name", "phone", "amps", "line", "generator_name", "owner_name" }` |
| GET | `/api/customer/bills` | — | `Bill[]`, newest month first |
| GET | `/api/bills/{bill_id}` | — | `Bill` (any customer may view, needed for «ادفع عن أهلي») |
| GET | `/api/bills/by-code/{code}` | — | `Bill` — used by «ادفع عن أهلي» |
| POST | `/api/payments` | `{ "bill_id": 12 }` | `201` + `Payment` (includes `receipt_id`) |
| GET | `/api/customer/payments` | — | `Payment[]` paid **by** this customer (own + family), newest first |
| GET | `/api/receipts/{receipt_id}` | — | `Receipt` — only the payer or the bill owner may view |
| GET | `/api/customer/notifications` | — | `Notification[]`, newest first |
| POST | `/api/customer/notifications/{id}/read` | — | `{ "ok": true }` |

`POST /api/payments` is the **customer** payment endpoint — for your own bill and for «ادفع عن أهلي». If the bill belongs to another subscriber, the backend sets `paid_by_subscriber_id` to the caller and sends `payment_success` to the bill's owner. The mock gateway always succeeds unless the bill is already paid.

### Owner endpoints
| Method | Path | Request | Response |
|--------|------|---------|----------|
| GET | `/api/owner/summary?month=2026-12` | — | `{ "month", "generator_name", "bills_count", "paid_count", "unpaid_count", "overdue_count", "collected_amount", "outstanding_amount" }` |
| GET | `/api/owner/subscribers?q=` | — | `Subscriber[]` |
| POST | `/api/owner/subscribers` | `{ "name", "phone", "amps", "line" }` | `201` + `Subscriber` |
| PUT | `/api/owner/subscribers/{id}` | same as POST | `Subscriber` |
| DELETE | `/api/owner/subscribers/{id}` | — | `{ "ok": true }` (allowed only if no paid bills; else `409 SUBSCRIBER_HAS_PAYMENTS`) |
| POST | `/api/owner/subscribers/import` | `multipart/form-data`, field `file` = CSV with header `name,phone,amps,line` | `{ "imported": 48, "skipped": 2, "errors": [{ "row": 7, "message": "..." }] }` |
| POST | `/api/owner/bills/issue` | `{ "month": "2026-12", "price_per_amp_normal": 8000, "price_per_amp_golden": 12000 }` | `{ "issued": 50, "skipped": 8, "total_amount": 2840000 }` |
| GET | `/api/owner/bills?month=2026-12&status=unpaid` | `status` optional: `unpaid` \| `paid` \| `paid_cash` \| `overdue` | `Bill[]` |
| GET | `/api/owner/late` | — | `Bill[]` where `is_overdue = true` |
| POST | `/api/owner/bills/{id}/remind` | — | `{ "ok": true }` + creates `reminder` notification |
| POST | `/api/owner/bills/{id}/cash` | — | `Payment` with `method: "cash"`; bill → `paid_cash` |

### Owner summary rules
- `collected_amount` = sum of `paid` + `paid_cash` bill totals for the month.
- `outstanding_amount` = sum of `unpaid` bill totals for the month.

### Frontend expectations to confirm with teammate 3

- The mock groups by bill month. `paid_count` includes cash, `unpaid_count` includes overdue and `overdue_count` is a subset of unpaid. Paid plus unpaid equals `bills_count`. The dashboard percentage uses counts. The amount fields use IQD. Empty months return zeros.
- The portable CSV uses UTF-8 with the first record `name,phone,amps,line`, comma separators, `07XXXXXXXXX`, positive integer amps and `normal` or `golden`. The template starts with a UTF-8 BOM. The server needs to accept files with and without it. The browser uploads the entire reviewed file unchanged, including rejected rows. Revalidate each record, detect duplicates and return numeric counts plus an `errors` array, even when empty.
- The mock uses normalized phones unique per generator across create, edit and import. It protects paid bills and family payers from deletion. Deleting an eligible subscriber removes their unpaid bills and linked notifications. Confirm these policies before implementing persistence.
- [API checklist](docs/API_CHECKLIST.md) records the open decisions, including CSV variants and deletion. Duplicate settlement already has a defined response for both channels, `409 BILL_ALREADY_PAID`.

### Contract notes
- **Datetimes** (`issued_at`, `paid_at`, `created_at`, …) are **local Baghdad time**, ISO 8601 **without `Z`** (`2026-12-15T18:30:00`), or with an explicit `+03:00` offset. Never UTC with `Z`. Dates (`due_date`) stay `YYYY-MM-DD`.
- **Dates inside notification `body` text** are written `YYYY/MM/DD` (e.g. `تاريخ الاستحقاق 2026/12/11`), the format the UI shows everywhere. Hyphenated dates break badly in RTL text.

---

## 10. Demo seed data

### Browser demo

The browser mock uses its local clock. The latest seed cycle starts 14 days before the demo date and bills fall due 10 days after issue. During the first 14 days of a month that cycle usually belongs to the preceding month. The dashboard falls back one month if the current month has no bills. Use the month shown on the bill.

### Proposed reproducible integration fixture

Teammate 3 should provide a disposable database fixture and a way to control the test clock. There is no backend seed command in this checkout. For the reference case set both clocks to noon on 2026-12-16 in Baghdad. Use generator and owner ID 1, «مولدة الحي - حي الجامعة», «أبو مصطفى», customer ID 1 «علي حسين كاظم». Match the eight demo identities in `frontend/src/api/mock.ts` (`SEED_SUBS`). Issue the December cycle on December 2, due December 12. Normal costs 8,000 IQD per amp and golden costs 12,000.

| Subscriber | Bill ID | Code | Amps | Line | IQD | Status |
|---|---|---|---|---|---:|---|
| 1 | 13 | AMP-1001 | 5 | golden | 60,000 | unpaid |
| 2 | 14 | AMP-1002 | 4 | normal | 32,000 | unpaid |
| 3 | 15 | AMP-1003 | 10 | golden | 120,000 | paid |
| 4 | 16 | AMP-1004 | 3 | normal | 24,000 | paid |
| 5 | 17 | AMP-1005 | 6 | golden | 72,000 | paid |
| 6 | 18 | AMP-1006 | 2 | normal | 16,000 | paid_cash |
| 7 | 19 | AMP-1007 | 8 | normal | 64,000 | unpaid |
| 8 | 20 | AMP-1008 | 5 | golden | 60,000 | unpaid |

Seed four older paid bills for customer 1 (July–October) followed by eight paid November bills in subscriber order. The mock uses codes `AMP-2001` through `AMP-2012`. Give each settled bill one payment and one receipt, paid three days after issue. Start with 20 bills and 16 receipts. Add one unread issue notification per December bill and one unread reminder for customer 1 on December 15.

| December check | Paid / unpaid / overdue | Collected IQD | Outstanding IQD |
|---|---|---:|---:|
| Initial, 43 amps and 448,000 IQD billed | 4 / 4 / 4 | 232,000 | 216,000 |
| Owner records cash for AMP-1002 | 5 / 3 / 3 | 264,000 | 184,000 |
| Customer 1 then pays AMP-1001 | 6 / 2 / 2 | 324,000 | 124,000 |

---

## 11. Running the project

For the future backend, use teammate 3's startup instructions and a disposable test database. The frontend can run independently.

`frontend/.env` (optional, gitignored; see `frontend/.env.example`; these values are also the defaults):
```
VITE_API_URL=http://localhost:8000
VITE_USE_MOCK=true                 # false = call the real backend at VITE_API_URL
```

The backend must answer OPTIONS preflights for `http://localhost:5173` and allow GET, POST, PUT, DELETE and headers `Content-Type`, `X-Customer-Id`, `X-Owner-Id`.

### Run the frontend (both sides)

```bash
cd frontend
npm install
npm run dev                        # http://localhost:5173  → choose «أنا مشترك» or «أنا صاحب المولدة»
```

- **Mock (default):** no `.env` needed (`VITE_USE_MOCK` unset means mock; see `frontend/.env.example`). No backend needed; both sides share one mock store in the browser (localStorage key `amperi-mock-v2`), so an owner's cash payment shows on the customer side and a customer's payment shows in the owner's totals.
- **Backend mode** — follow [the API checklist](docs/API_CHECKLIST.md) once the service is available. Failed reads can show retry states, forms have inline errors and owner notifications use a placeholder.
- **Reset demo data:** only in a disposable mock context, the entry screen `/` shows «إعادة ضبط البيانات», which restores the Section 10 seed for both sides and clears the remembered role. It is hidden in real mode.
- Checks: `npm run build`, `npm run lint`, `npx tsc -b` (plain `tsc --noEmit` checks nothing: the root tsconfig only holds references), `node src/api/mock.check.ts`, `node tests/review.check.mjs` (Node 24). For optional isolated browser tests see [HANDOFF.md](HANDOFF.md).

---

## 12. Business plan

### Why SuperQi gains
- Thousands of new merchants (generator owners) with fixed monthly income.
- A guaranteed monthly reason for millions of subscribers to open the app.
- Balances stay inside merchant accounts.
- A collection record that can later support financing for owners.

### Competitors
| | Management apps (نظام مولدتي، Volty) | Baghdad council app | Amperi |
|---|---|---|---|
| Subscriber records & receipts | Yes | Not announced | Yes |
| Electronic payment | No | Planned, not launched | Yes |
| Salary-day auto-pay | No | No | Yes (Phase 2) |
| Works outside Baghdad | Yes | No | Yes |
| Ready user base | No | No | Yes (Qi card holders) |

### Revenue model
- The subscriber pays nothing extra.
- The owner pays a small fee per electronic payment, instead of collector wages and the risk of carrying cash.
- Later: a paid plan for large owners, and fuel financing through lending partners.

**Conservative scenario (an estimate, not market data):** 178 subscribers per generator (Kurdistan average), 60,000 IQD bill, 20% pay electronically, 0.5% fee.

| Stage | Generators | Paid per month (IQD) | Fee per month (IQD) |
|-------|-----------|------------------|-----------------|
| Pilot | 60 | ~128.2 million | ~641,000 |
| Expansion | 1,300 | ~2.78 billion | ~13.9 million |

Direct income is modest; the real value is strategic. SuperQi's actual fee rate is not public.

> The original document listed 129.6M / 648K / 2.81B, which is 180 subscribers per generator, not 178. The table above uses 178.

### Risks → solutions
| Risk | Solution |
|------|----------|
| Not confirmed that a mini app can pay each owner's account separately | Verify with SuperQi before building; fallback: Tasdeed (تسديد) bills with a QR code per bill |
| Owners prefer cash and avoid price transparency | Free to use, the owner sets their own price, the badge is optional |
| Competition from the Baghdad council app | Position Amperi as its payment channel; pilot outside Baghdad |
| Older users find it hard | Large font, «ادفع عن أهلي», cash stays an option |
| Fake QR codes | A unique QR per bill; the verified owner name is shown before paying |

### Pilot plan
1. Confirm SuperQi capabilities (multi-merchant payment, auto-pay).
2. Interview 20–30 generator owners.
3. Pilot: 60 generators, 2 areas (one outside Baghdad), 3 months.
4. Decide whether to expand or stop.

| Metric | Target after 3 months |
|--------|----------------------|
| Bills paid electronically | ≥ 25% |
| Subscribers who pay electronically again | ≥ 70% |
| Owners still issuing bills | ≥ 80% |

**Stop if** electronic payment stays below 10% after 2 cycles, or multi-merchant payment is impossible.

---

## 13. Real SuperQi integration (future, not in the prototype)

SuperQi mini apps use the Alipay+-style mini program framework (`my.*` JS APIs):
- **Login:** `my.getAuthCode` in the mini app → backend exchanges the code via `applyToken`.
- **Payment:** backend calls `/v2/payments/pay` → gets a payment URL → mini app calls `my.tradePay` → SuperQi notifies the backend via `notifyPayment`.
- Requires a SuperQi developer/merchant account.

In the prototype, the demo headers (Section 9) replace login, and the mock gateway replaces `/v2/payments/pay` + `my.tradePay`. Keep payment logic inside `backend/app/routers/payments.py` so it can be swapped later.

---

## 14. Glossary

| Arabic | English | Meaning |
|--------|---------|---------|
| مولدة أهلية | Private generator | Neighborhood generator selling power to homes |
| صاحب المولدة | Generator owner | The merchant who issues bills |
| مشترك | Subscriber / customer | A household buying amps |
| أمبير | Amp | The unit subscribers buy (e.g. 5 amps) |
| خط عادي / خط ذهبي | Normal / golden line | Golden = more hours of power, higher price |
| جابي | Collector | The person who collects cash door to door |
| سعر الأمبير | Price per amp | Monthly price, set by the provincial council |
| بطاقة كي | Qi card | The payment card where many salaries are paid |
| ادفع عن أهلي | Pay for my family | Paying another household's bill |
| مدفوعة / غير مدفوعة / متأخرة | Paid / unpaid / overdue | Bill status (overdue = unpaid + past due date) |

---

## 15. Team & tasks

_To be added._

---

## 16. Sources

- شفق نيوز — Baghdad council preparing a generator-billing app
- 964 — Baghdad generator prices, November 2026
- 964 — Kirkuk protests over amp prices, 2026
- GIZ — *Green Lending in the Kurdistan Region of Iraq*, 2025
- SuperQi mini app docs — payments (`my.tradePay`)
- SuperQi on the App Store
- منصة تسديد (Tasdeed)
- نظام مولدتي
- Volty
