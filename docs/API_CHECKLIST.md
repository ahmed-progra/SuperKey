# API checklist: what the backend must satisfy

Source of truth: README Section 9. This list is every call the frontend makes in real mode (`VITE_USE_MOCK=false`), read from `frontend/src/api/client.ts`, compared with Section 9. “Yes” describes the client mapping. FastAPI verification is pending.

Base URL: `VITE_API_URL` (default `http://localhost:8000`).

## Every request

| What | Value |
|---|---|
| Customer header | `X-Customer-Id: 1` on `/api/customer/*`, `/api/bills/*`, `/api/payments`, `/api/receipts/*` |
| Owner header | `X-Owner-Id: 1` on `/api/owner/*` |
| `Content-Type` | `application/json` on every request except the CSV import (multipart, set by the browser with its boundary) |
| Success | Use the documented 2xx JSON shape. The client tolerates empty bodies for read acknowledgements, reminders and DELETE. It rejects missing data elsewhere and validates subscriber lists and CSV results at runtime. |
| Error | non-2xx with `{ "error": { "code", "message" } }`. Provide Arabic messages for display. The UI can substitute a local fallback, especially on uncertain writes. `SERVER_ERROR`, a body without that shape, and no connection all show the screen's own Arabic message (e.g. «تعذّر تحميل البيانات…» with «إعادة المحاولة») |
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
| 11 | GET | `/api/owner/subscribers?q=` | none (`q` always sent, may be empty) | `Subscriber[]` with `current_bill_status` | yes, see search |
| 12 | POST | `/api/owner/subscribers` | `{ name, phone, amps, line }` (phone already normalized to `07XXXXXXXXX`) | `201` + `Subscriber`; `400 VALIDATION_ERROR` on bad fields | yes |
| 13 | PUT | `/api/owner/subscribers/{id}` | same as POST | `Subscriber` | yes |
| 14 | DELETE | `/api/owner/subscribers/{id}` | none | `{ "ok": true }`, or `409 SUBSCRIBER_HAS_PAYMENTS` | yes |
| 15 | POST | `/api/owner/subscribers/import` | multipart, field `file` = the CSV file as chosen | `{ imported, skipped, errors: [{ row, message }] }` | yes, confirm paid reminderSV |
| 16 | POST | `/api/owner/bills/issue` | `{ month, price_per_amp_normal, price_per_amp_golden }` | `{ issued, skipped, total_amount }` | yes |
| 17 | GET | `/api/owner/bills?month=YYYY-MM[&status=]` | `status`: `unpaid` \| `paid` \| `paid_cash` \| `overdue` | `Bill[]` | yes |
| 18 | GET | `/api/owner/late` | none | `Bill[]` with `is_overdue = true` | yes |
| 19 | POST | `/api/owner/bills/{id}/remind` | none | `{ "ok": true }` + a `reminder` notification for the bill's subscriber | yes, repeat → `409 BILL_ALREADY_PAID` |
| 20 | POST | `/api/owner/bills/{id}/cash` | none | `Payment` with `method: "cash"`; bill becomes `paid_cash` | yes, repeat → `409 BILL_ALREADY_PAID` |

## Not called in real mode

| What | Status |
|---|---|
| `GET /api/owner/notifications`, `POST /api/owner/notifications/read-all` | **Proposed, not required.** Not in §9. The real client returns `[]` without a request, so the screen shows its empty state. Shape if built: `[{ id, type: payment \| overdue \| import \| system, title, body, is_read, created_at }]` |

## Established requirements

- Reject duplicate payments across **both** channels with `409 BILL_ALREADY_PAID`, including cash following digital payment and vice versa. Only the behavior of a reminder sent after payment remains open. Test simultaneous attempts for one payment, one receipt and one change to totals.
- Keep `due_date` in `YYYY-MM-DD`. The corrected README example uses `YYYY/MM/DD` in Arabic notification text. Use Baghdad local timestamps as specified in §9.
- Answer browser OPTIONS preflights from `http://localhost:5173`. Allow GET, POST, PUT, DELETE and headers `Content-Type`, `X-Customer-Id`, `X-Owner-Id`. Test the actual browser origin and multipart upload.
- Reject deletion of a subscriber with paid bills with `409 SUBSCRIBER_HAS_PAYMENTS`. Preserve issued bill snapshots when a subscriber changes.

## Decisions for teammate 3 and the frontend team

These describe current mock behavior and integration requirements. Record the agreed behavior in README §9 before relying on it in real mode.

| Topic | What to agree and verify |
|---|---|
| CSV | Use UTF-8 with optional BOM, comma separator and header `name,phone,amps,line`. The download includes a BOM. Upload is multipart field `file` with the full original bytes. Confirm the 5 MiB limit, quoted fields, CRLF, one-based record numbers including header and blank records, and the response for an invalid header. |
| CSV variants | Preview and mock additionally accept Arabic headings, reordered columns, semicolons, Arabic-Indic digits, `+964`, `964`, dropped leading zero, `regular`, `عادي`, `ذهبي` and absent/blank line as normal. Either support these variants server-side or narrow preview together. Test repeats in the same file and existing phones. Mock accepts the first valid occurrence, skips invalid and duplicate rows and returns `{imported, skipped, errors:[{row,message}]}`. Recheck on write even after preview. |
| Search | Blank `q` returns the full generator list needed by preview and issuance. Mock matches a trimmed name substring or a phone substring after normalization. Decide pagination before limiting results. `current_bill_status` reflects the calendar month or null, independent of dashboard fallback. |
| Phone uniqueness | Mock uses a canonical `07XXXXXXXXX` per generator, including edits and CSV. The subscriber can keep their own number. Manual conflicts use `400 VALIDATION_ERROR`. Agree on conflict status and enforce uniqueness atomically. |
| Deletion | Mock also blocks a family payer. Otherwise it removes linked unpaid bills and notifications. Decide whether to block, archive or cascade those records and protect demo identities. |
| Overdue and reminders | Mock rejects reminders on paid bills with `400 VALIDATION_ERROR`. Confirm this response, all-month late lists, and the inclusive due-soon window from today through day three. |
| Payment history | Confirm visibility of cash in customer history, family receipts for payer and beneficiary, and unrelated receipt denial. Mock includes cash for one's own bill and family payments made by the caller. |
| Issuance | UI offers this and next month. Confirm allowed months, due date relative to issue, positive integer limits and safe IQD totals, including monthly sums. Reissue skips existing bills. Mock `total_amount` covers newly issued bills only. |
| Summary | Mock groups by billing month. Paid includes cash. Unpaid includes overdue. Overdue is a subset. Empty months return zero values. Confirm rounding and month boundaries in Baghdad. |

## Mock demonstration

Use [DEMO.md](../DEMO.md) in an isolated browser. Browser storage and intercepted client responses cannot verify FastAPI.

## Real-backend verification once delivered

1. Have teammate 3 provision a fresh disposable test database and the [README §10 fixture](../README.md#10-demo-seed-data). Use the same Baghdad clock in browser and service. Check identities, codes, amounts, dates and statuses before testing. If any differ, reconcile the fixture before asserting exact totals.
2. From `frontend` start a new PowerShell session with the following process settings. Use the agreed test API address. Leave existing env files intact.

```powershell
$env:VITE_USE_MOCK = "false"
$env:VITE_API_URL = "http://localhost:8000"
npm run dev -- --port 5173 --strictPort
```

3. Open `http://localhost:5173/` in a disposable context. Confirm the mock reset is absent, inspect the real HTTP calls and preflights, and check the initial December summary of 232,000 collected and 216,000 outstanding.
4. Record cash for `AMP-1002` as owner 1. Verify `paid_cash`, 264,000 collected and 184,000 outstanding. Switch to customer 1 and pay `AMP-1001`. Verify a receipt, 324,000 collected, 124,000 outstanding and six of eight bills settled. Retry both channels through the test API and require 409 with unchanged totals and receipt counts.
5. Use separate fresh fixtures for family payment, duplicate issuance, edits/deletion and CSV import. Verify all 20 calls, error envelopes, notifications, receipt access and the decisions above. Reopen in a fresh browser to verify server persistence. Never reset a shared database.
