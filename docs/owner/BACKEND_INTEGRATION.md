> **Historical owner prototype.** Use [README §9](../../README.md#9-api-contract) and [the integration checklist](../API_CHECKLIST.md) for the current app.

# Backend Integration Guide (for Role 3 – FastAPI)

Frontend → `VITE_API_BASE_URL` + path. All paths are exactly the shared contract; **no path was changed**.
All field names live in `src/api/types.ts`; all paths in `src/api/endpoints.ts`. Change them there only.

Conventions the frontend ASSUMES (please confirm/adjust — these are not in the preliminary contract):
- JSON bodies; money = integer IQD; dates `YYYY-MM-DD`; months `YYYY-MM`; timestamps ISO-8601.
- "me" = the owner's generator, resolved from the auth token. Optional `Authorization: Bearer <token>` is sent if `localStorage.amperi_token` exists (auth flow itself is not part of Role 2).
- Errors: HTTP 4xx with FastAPI shape `{"detail": "رسالة عربية"}` (string, or the standard 422 list of `{msg}`), shown directly to the user.
- `GET /api/generators/me` returns **404** when the account has no generator → the UI redirects to registration.
- Bill status is one of `paid | pending | overdue | partial`; the backend should compute `overdue` (unpaid & past `due_date`).
- CORS must allow the frontend origin.

## Endpoints, requests, responses

### POST /api/generators
```json
// request
{"name":"مولدة النور الأهلية","code":"GEN-0142","governorate":"بغداد","area":"المنصور","capacity_kva":500,"max_amps":null,
 "billing_day":1,"golden_line_enabled":true,"electronic_payments_enabled":true,"owner_name":"أحمد الكبيسي","owner_phone":"07701234567"}
// response 201 (Generator)
{"id":1,"name":"مولدة النور الأهلية","code":"GEN-0142","governorate":"بغداد","area":"المنصور","capacity_kva":500,"max_amps":null,
 "billing_day":1,"golden_line_enabled":true,"electronic_payments_enabled":true,"owner_name":"أحمد الكبيسي","owner_phone":"07701234567"}
```
### GET /api/generators/me → Generator (above) or 404.

### GET /api/generators/me/dashboard
```json
{"billing_month":"2026-12","total_collected":14850000,"collection_rate_percent":84.2,"active_subscribers":248,"total_amps":1180,
 "pending_amount":2120000,"pending_bills_count":29,"overdue_amount":660000,"overdue_subscribers_count":11,
 "monthly_collection":[{"month":"2026-07","electronic":9000000,"cash":3000000}],
 "channel_breakdown":[{"method":"zaincash","amount":8000000},{"method":"card","amount":2692000},{"method":"cash","amount":4158000}],
 "recent_payments":[ /* up to 6 Payment objects, see below */ ]}
```
Charts are drawn only from `monthly_collection` (last 6 months) and `channel_breakdown`. `method` ∈ `cash | zaincash | card`.

### GET /api/generators/me/subscribers?search=&line_type=golden|regular&status=active|suspended
```json
{"items":[{"id":12,"full_name":"حسين علي كريم","phone":"07701234567","meter_code":"B-104","amps":10,"line_type":"golden","status":"active"}],
 "total":248,"golden_count":164,"total_amps":1180}
```
`total/golden_count/total_amps` are for the whole generator (not the filtered page). `search` matches name, phone, meter_code.

### POST /api/generators/me/subscribers
Request: `{"full_name","phone","meter_code","amps","line_type","status"?}` → 201 Subscriber. Duplicate `meter_code` within the generator → **409** `{"detail":"رقم الجوزة مستخدم مسبقاً"}`.

### PUT /api/subscribers/{subscriber_id}
Partial body of the same fields (also `status`) → Subscriber. 409 on duplicate meter_code.

### POST /api/generators/me/subscribers/import
`multipart/form-data`, field `file` (.xlsx/.csv). Columns: `الاسم, الهاتف, رقم الجوزة, الأمبيرات, نوع الخط` (English names also accepted by the UI: name, phone, meter_code, amps, line_type).
The UI previews/validates locally (phone `07XXXXXXXXX`, amps integer > 0, duplicate meter codes in file or already in DB) and uploads the file; **the backend must re-validate** and skip invalid/duplicate rows.
```json
{"imported_count":4,"skipped_count":1,"errors":[{"row":4,"message":"رقم الهاتف غير مكتمل"}]}
```
`row` = Excel row number (header is row 1).

### GET /api/generators/me/pricing
```json
{"current":{"month":"2026-12","golden_price_per_amp":15000,"regular_price_per_amp":10000,"notes":"","approved":true},
 "history":[{"month":"2026-11","golden_price_per_amp":14500,"regular_price_per_amp":9500,"notes":"","approved":true}]}
```
The UI looks up the entry for the selected month in `current` + `history` (it lets the owner price the current or next month).
### POST /api/generators/me/pricing
`{"month":"2026-12","golden_price_per_amp":15000,"regular_price_per_amp":10000,"notes":""}` → PricingEntry (approved). Should return 409 if bills for that month already exist.

### POST /api/generators/me/bills/generate
`{"month":"2026-12","due_date":"2026-12-10","notify_subscribers":true}` →
`{"month":"2026-12","generated_count":248,"total_amount":15900000}`
**Duplicate-invoice protection must be enforced by the backend**: unique (subscriber_id, month); a second call for the same month → **409** `{"detail":"تم إصدار فواتير هذا الشهر مسبقاً"}`; missing pricing → 400. The UI additionally checks `GET bills?month=` and disables the button, and ignores double-clicks.

### GET /api/generators/me/bills?search=&status=&month=YYYY-MM
```json
{"items":[{"id":501,"invoice_no":"INV-2026-0412","subscriber_id":12,"subscriber_name":"حسين علي كريم","meter_code":"B-104","line_type":"golden",
 "amps":10,"price_per_amp":15000,"month":"2026-12","amount":150000,"paid_amount":150000,"due_date":"2026-12-10","status":"paid"}],"total":248}
```
### GET /api/generators/me/payments?search=&method=cash|zaincash|card
```json
{"items":[{"id":9001,"payment_no":"PAY-8841","subscriber_id":12,"subscriber_name":"حسين علي كريم","bill_id":501,"invoice_no":"INV-2026-0412",
 "amount":150000,"method":"zaincash","status":"confirmed","paid_at":"2026-12-04","recorded_by":null,"notes":null,
 "created_at":"2026-12-04T10:02:11Z","reference":"TX-123"}],
 "electronic_total":10692000,"cash_total":4158000,"confirmed_count":208}
```
`electronic_total` (zaincash+card) and `cash_total` are kept separate; totals are over confirmed payments. The list is shown read-only (audit): payments must never be updated/deleted; `recorded_by`, `notes`, `created_at` are displayed.

### POST /api/payments/cash
Headers: `Idempotency-Key: <uuid>` (also in body). Request:
```json
{"bill_id":501,"amount":120000,"received_at":"2026-12-10","collector_name":"أحمد الكبيسي","notes":"","idempotency_key":"7b0c…"}
```
Response 201:
```json
{"payment":{ /* Payment with method "cash", recorded_by set */ },"bill":{ /* updated Bill (status paid/partial) */ }}
```
Backend must: reject a repeated `idempotency_key` (409 – or return the original result), reject amount ≤ 0 or > remaining (422), reject already-paid bills (409), update the bill atomically, and append (never edit) an audit record. Paying cash never touches electronic totals.

### GET /api/generators/me/overdue
```json
{"items":[{"subscriber_id":12,"full_name":"كرار فاضل حسن","phone":"07503344556","meter_code":"B-112","overdue_amount":40000,"overdue_days":35,"bill_ids":[398]}],
 "total_overdue_amount":660000,"total_count":11}
```
### POST /api/notifications/remind
`{"subscriber_ids":[12,15],"channel":"both"}` → `{"sent_count":2}` (`channel` optional: app | sms | both; the UI currently omits it).

## MISSING from the contract (proposed – needed by page 11 "Notifications")
The contract has no way to LIST notifications. The UI calls these; until they exist the page shows a clear "service not yet available" message (404 handled), and the bell counter stays hidden.
- `GET /api/generators/me/notifications` → `[{"id":1,"type":"payment|overdue|import|system","title":"…","body":"…","created_at":"2026-12-15T09:00:00Z","read":false}]`
- `POST /api/generators/me/notifications/read-all` → `{"ok":true}`

## Other gaps / notes
- No auth/login endpoints in the contract; the UI only forwards a bearer token if present.
- `GET /subscribers` has no pagination in the contract; the UI loads the whole list (fine up to a few thousand). Propose `page`/`page_size` later.
- Cash-payment form fetches `GET /bills` (all) and filters unpaid client-side; a `?status=unpaid` filter would be cheaper.
- Electronic payments (ZainCash/card) are created by the customer app (Role 1) — the owner UI only reads them.
