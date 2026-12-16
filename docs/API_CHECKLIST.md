# API checklist: what the backend must satisfy

Source of truth: README Section 9. This list is every call the frontend makes in real mode (`VITE_USE_MOCK=false`), read from `frontend/src/api/client.ts`, checked against Section 9 on 2026-12-16.

Base URL: `VITE_API_URL` (default `http://localhost:8000`).

## Every request

| What | Value |
|---|---|
| Customer header | `X-Customer-Id: 1` on `/api/customer/*`, `/api/bills/*`, `/api/payments`, `/api/receipts/*` |
| Owner header | `X-Owner-Id: 1` on `/api/owner/*` |
| `Content-Type` | `application/json` on every request except the CSV import (multipart, set by the browser with its boundary) |
| Success | any 2xx; the body is parsed as JSON (an empty body becomes `null`, which is fine for `{ "ok": true }` calls) |
| Error | non-2xx with `{ "error": { "code", "message" } }`. For every code except `SERVER_ERROR`, `message` is shown to the user as is, so it must be Arabic. `SERVER_ERROR`, a body without that shape, and no connection all show the screen's own Arabic message (e.g. «تعذّر تحميل البيانات…» with «إعادة المحاولة») |
| Dates | local Baghdad time without `Z` (or `+03:00`); `due_date` as `YYYY-MM-DD`; dates inside notification `body` as `YYYY/MM/DD` |

## Customer

| # | Method | Path | Body | Expected response | Matches §9 |
|---|---|---|---|---|---|
| 1 | GET | `/api/customer/profile` | none | `{ id, name, phone, amps, line, generator_name, owner_name }` | yes |
| 2 | GET | `/api/customer/bills` | none | `Bill[]`, newest month first | yes |
| 3 | GET | `/api/bills/{bill_id}` | none | `Bill` (any customer may view) | yes |
| 4 | GET | `/api/bills/by-code/{code}` | none | `Bill`; `code` is upper-cased as typed, trimmed and URL-encoded by the UI | yes |
| 5 | POST | `/api/payments` | `{ "bill_id": 12 }` | `201` + `Payment` with `receipt_id`; `409 BILL_ALREADY_PAID` if paid | yes |
| 6 | GET | `/api/customer/payments` | none | `Payment[]` paid by this customer (own + family), newest first | yes |
| 7 | GET | `/api/receipts/{receipt_id}` | none | `Receipt` (`paid_by_name` set for family payments) | yes |
| 8 | GET | `/api/customer/notifications` | none | `Notification[]`, newest first | yes |
| 9 | POST | `/api/customer/notifications/{id}/read` | none | `{ "ok": true }` | yes |

## Owner

| # | Method | Path | Body | Expected response | Matches §9 |
|---|---|---|---|---|---|
| 10 | GET | `/api/owner/summary?month=YYYY-MM` | none | `{ month, generator_name, bills_count, paid_count, unpaid_count, overdue_count, collected_amount, outstanding_amount }`. The UI asks for this month, and for last month when `bills_count` is 0 | yes |
| 11 | GET | `/api/owner/subscribers?q=` | none (`q` always sent, may be empty) | `Subscriber[]` with `current_bill_status` | yes, see B |
| 12 | POST | `/api/owner/subscribers` | `{ name, phone, amps, line }` (phone already normalized to `07XXXXXXXXX`) | `201` + `Subscriber`; `400 VALIDATION_ERROR` on bad fields | yes |
| 13 | PUT | `/api/owner/subscribers/{id}` | same as POST | `Subscriber` | yes |
| 14 | DELETE | `/api/owner/subscribers/{id}` | none | `{ "ok": true }`, or `409 SUBSCRIBER_HAS_PAYMENTS` | yes |
| 15 | POST | `/api/owner/subscribers/import` | multipart, field `file` = the CSV file as chosen | `{ imported, skipped, errors: [{ row, message }] }` | yes, see A |
| 16 | POST | `/api/owner/bills/issue` | `{ month, price_per_amp_normal, price_per_amp_golden }` | `{ issued, skipped, total_amount }` | yes |
| 17 | GET | `/api/owner/bills?month=YYYY-MM[&status=]` | `status`: `unpaid` \| `paid` \| `paid_cash` \| `overdue` | `Bill[]` | yes |
| 18 | GET | `/api/owner/late` | none | `Bill[]` with `is_overdue = true` | yes |
| 19 | POST | `/api/owner/bills/{id}/remind` | none | `{ "ok": true }` + a `reminder` notification for the bill's subscriber | yes, see C |
| 20 | POST | `/api/owner/bills/{id}/cash` | none | `Payment` with `method: "cash"`; bill becomes `paid_cash` | yes, see C |

## Not called in real mode

| What | Status |
|---|---|
| `GET /api/owner/notifications`, `POST /api/owner/notifications/read-all` | **Proposed, not required.** Not in §9. The real client returns `[]` without a request, so the screen shows its empty state. Shape if built: `[{ id, type: payment \| overdue \| import \| system, title, body, is_read, created_at }]` |

## Mismatches and gaps found

| | Finding | Who acts |
|---|---|---|
| A | **Import preview is more lenient than the contract.** The frontend preview (and the mock) accept Arabic header names (`الاسم`, `الهاتف`, …), `;` as the separator, a BOM, Arabic-Indic digits and `+964`/`964` phone prefixes, then upload the **raw file**. §9 only promises header `name,phone,amps,line`. A file the preview shows as valid could be rejected by the server. Either the backend accepts the same variants (see `frontend/src/shared/csv.ts`), or the frontend preview is narrowed to the strict format. Decide together. The downloadable template uses the strict §9 header, so the default path works. | Backend + frontend |
| B | **`?q=` matching is unspecified.** The UI says «بحث بالاسم أو رقم الهاتف»; the backend should match a substring of the name or the phone. | Backend |
| C | **Two error cases are unspecified.** The mock answers `400 VALIDATION_ERROR` for a reminder on a paid bill, and `409 BILL_ALREADY_PAID` for cash on a paid bill. Any code works as long as `message` is Arabic. | Backend |
| D | **README example vs README note.** The §9 Notification example body says `تاريخ الاستحقاق 2026-12-11`; the contract notes say dates in `body` are `YYYY/MM/DD`. Follow the note. | Backend (the README example could be corrected) |
| E | **CORS preflight.** The custom headers (`X-Customer-Id`, `X-Owner-Id`) and `PUT`/`DELETE` make the browser send preflights. CORS must allow origin `http://localhost:5173`, methods `GET, POST, PUT, DELETE`, headers `Content-Type, X-Customer-Id, X-Owner-Id`. §9 names only the origin. | Backend |

## How to check the backend

1. Run the backend with the README Section 10 seed.
2. In `frontend/.env.local` set `VITE_USE_MOCK=false` and `VITE_API_URL=http://localhost:8000`, then `npm run dev`.
3. Walk the demo path in `HANDOFF.md` ("Unify pass" → "Demo path, both roles"). Expected owner totals: 232,000 د.ع collected, 264,000 after cash for AMP-1002 (32,000), 324,000 after the customer pays AMP-1001 (60,000).
4. `frontend/src/api/mock.check.ts` lists the rules the mock enforces; the backend should give the same answers.
