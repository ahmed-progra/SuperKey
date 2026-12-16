# Team notes, ready to send

Copied from `HANDOFF.md` ("Team workflow"). The backend's full endpoint list with the open gaps is in `docs/API_CHECKLIST.md`.

## Note for teammate 2 (owner side)

Your screens and features are all still there; what changed is what they sit on. The zip had its own API, mock, types, design tokens and 11 lint warnings, and spoke a different contract (`/api/generators/me/...`, Bearer token, `{detail}` errors) than README Section 9, so it could not run against the team backend or share data with the customer side. Now:
- Every owner screen calls `ownerApi` (`src/api`), the README Section 9 endpoints with `X-Owner-Id: 1`. In mock mode it is the same store the customer uses, so your cash payment shows up on the customer's bill.
- Screens use the shared components and tokens, so both sides look like one app at 390 px (4-tab nav instead of the desktop sidebar, compact rows instead of table cards).
- Excel import is CSV, parsed natively (no `xlsx`, whose fixed version is only on the SheetJS CDN, not npm). The template is CSV with `name,phone,amps,line`.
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

- Owner endpoints are exactly README Section 9: `GET /api/owner/summary?month`, `GET/POST /api/owner/subscribers` (`?q=`), `PUT/DELETE /api/owner/subscribers/{id}` (delete → 409 `SUBSCRIBER_HAS_PAYMENTS`), `POST /api/owner/subscribers/import` (multipart, field `file`, CSV) → `{imported, skipped, errors:[{row,message}]}`, `POST /api/owner/bills/issue`, `GET /api/owner/bills?month&status` (`unpaid|paid|paid_cash|overdue`), `GET /api/owner/late`, `POST /api/owner/bills/{id}/remind`, `POST /api/owner/bills/{id}/cash` → `Payment`.
- Every owner request sends `X-Owner-Id: 1`; errors must be `{error:{code,message}}` with an Arabic `message` (the UI shows it as is).
- The frontend's `src/api/mock.ts` implements the same rules and `src/api/mock.check.ts` asserts them; it is a quick reference for edge cases (reissue skips, cash on a paid bill → 409, CSV duplicates by phone).
- **Proposed, not required:** `GET /api/owner/notifications` → `[{id, type: payment|overdue|import|system, title, body, is_read, created_at}]` and `POST /api/owner/notifications/read-all`. Until it exists the real client returns `[]` and the screen shows its empty state.
- Full endpoint list, request and response shapes, and five open gaps (import leniency, `?q=` matching, two unspecified errors, a README example, CORS headers): `docs/API_CHECKLIST.md`.
