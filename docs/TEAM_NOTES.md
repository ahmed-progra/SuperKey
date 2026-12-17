# Team notes, ready to send

The backend's full endpoint list with the open gaps is in `docs/API_CHECKLIST.md`.

## Note for teammate 2 (owner side)

Your screens and features are all still there; what changed is what they sit on. The zip had its own API, mock, types, design tokens and 11 lint warnings, and spoke a different contract (`/api/generators/me/...`, Bearer token, `{detail}` errors) than README Section 9, so it could not run against the team backend or share data with the customer side. Now:
- Every owner screen calls `ownerApi` (`src/api`), the README Section 9 endpoints with `X-Owner-Id: 1`. In mock mode it is the same store the customer uses, so your cash payment shows up on the customer's bill.
- Screens use the shared components and tokens, so both sides look like one app at 390 px (4-tab nav instead of the desktop sidebar, compact rows instead of table cards).
- Excel import is CSV, parsed natively (no `xlsx`, whose fixed version is only on the SheetJS CDN, not npm). The UTF-8 template includes a BOM and `name,phone,amps,line`. Confirm the reviewed file and counts before sending the entire file for server validation.
- Removed: `lucide-react` (inline SVG icons instead), the separate mock, and the registration gate (profile is read-only: no endpoint for it).

| Zip field | README field |
|---|---|
| `full_name` | `name` |
| `line_type: regular / golden` | `line: normal / golden` |
| `meter_code`, subscriber `status` | dropped (not in Section 9) |
| `invoice_no` (INV-…) | `code` (AMP-1002) |
| `amount`, `paid_amount`, status `partial` | `total`; partial payments dropped |
| BillStatus `pending` / `overdue` | `unpaid` + computed `is_overdue` |
| BillStatus `paid` | `paid` (SuperQi) or `paid_cash` |
| PaymentMethod `zaincash` / `card` / `cash` | `superqi` / `cash` |
| pricing entity, custom due date | `price_per_amp_normal` / `_golden` on `POST /api/owner/bills/issue`; due = issue + 10 days |
| notification `read`; types payment/overdue/import/system | `is_read`; same types, proposed endpoint |
| `/api/generators/me/...`, Bearer, `{detail}` | `/api/owner/...`, `X-Owner-Id: 1`, `{error:{code,message}}` |

## Note for teammate 3 (backend)

[README §9](../README.md#9-api-contract) defines the routes and shapes. [API_CHECKLIST.md](API_CHECKLIST.md) maps the 20 HTTP calls and lists decisions for us to agree on. FastAPI integration is pending.

- Honor the demo identity headers, browser preflights, Arabic errors and Baghdad dates. Use `YYYY/MM/DD` inside notification text.
- Duplicate cash and digital payments both require `409 BILL_ALREADY_PAID`. A reminder after payment is a separate decision. The mock returns `400 VALIDATION_ERROR` for that case.
- Confirm CSV BOM and variants, duplicate handling, search, canonical phone uniqueness, deletion and family payer rules, history access, future billing and summary counts. Owner notifications remain optional and the real client currently displays an empty list.
- Provide the disposable fixture and clock from README §10 for repeatable checks. Use the checklist for real HTTP tests and DEMO.md for the browser mock. The mock tests demonstrate frontend expectations only.
