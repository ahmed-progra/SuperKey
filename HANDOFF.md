# HANDOFF — Amperi frontend (customer + owner, one app)

_Last updated: 2026-12-16 (final readiness check, branch `final-fixes`)_

## What was built

`frontend/` did not exist before this stage. With the team's go-ahead it was created from scratch, and the customer side was built directly in the approved design (`design/customer/DESIGN_PROMPT.md`).

**Stack:** Vite 8 + React 19 + TypeScript + Tailwind v4 (`@tailwindcss/vite`) + react-router-dom 7. No other runtime dependencies.

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173  (mock mode by default)
npm run build      # passes
npm run lint       # passes (oxlint, 0 warnings)
node src/api/mock.check.ts   # self-check of the mock backend rules
```

Env (optional, see `frontend/.env.example`; `.env` files are gitignored): `VITE_USE_MOCK` unset or `true` uses `src/api/mock.ts`. Set it to `false` to call the real FastAPI backend at `VITE_API_URL`.

### Files

| Path | What |
|---|---|
| `src/api/types.ts` | README Section 9 shapes, snake_case, `ApiError` |
| `src/api/client.ts` | Real HTTP client: `client` (`X-Customer-Id: 1`) and `ownerClient` (`X-Owner-Id: 1`), parses `{error:{code,message}}` |
| `src/api/mock.ts` | Same functions as both clients, one store for both roles (`mock.owner` is the owner side), in memory + localStorage. Enforces the Section 8 rules (see below) |
| `src/api/mock.check.ts` | Runnable assertions for the mock: overdue, by-code lookup, double pay → 409, family pay, receipts, due_soon once, owner rules (summary, issue/skip, cash, remind, subscriber 409, CSV import) and both cross-role effects |
| `src/api/index.ts` | Picks the mock or the client from `VITE_USE_MOCK`; exports `api` (customer) and `ownerApi` |
| `src/index.css` | Design tokens (`@theme`: colors, radii, shadows, type sizes, easing, `--container-app`), 390px frame, global `:focus-visible`, motion classes and keyframes (see "Motion" below) |
| `src/shared/ui.tsx` | Button, Card, StatusPill, AmountText, InfoRow, DetailRow, Header, MiniAppBar, Sheet (portal, inerts `#root`, Escape, focus restore), Skeleton, EmptyState, ErrorState, Toast (persistent live region), Ltr |
| `src/shared/icons.tsx` | Inline SVG icons (no icon library) |
| `src/shared/format.ts` | `60,000 د.ع` (thin space), `YYYY/MM/DD`, Iraqi month names, `errorMessage()` |
| `src/shared/useBack.ts` | Back = history −1, or a fallback route when the screen was opened directly |
| `src/shared/useAsync.ts` | Fetch-on-mount hook; **no cache**, so every screen refetches when opened |
| `src/shared/useShare.ts` | Web Share API with clipboard fallback |
| `src/shared/pages.tsx` | Entry `/` (role choice; «إعادة ضبط البيانات» in mock mode only), 404 |
| `src/shared/session.ts` | Remembered role (`amperi-role` in localStorage, memory fallback): `getRole`, `setRole`, `clearRole` |
| `src/shared/csv.ts` | Native CSV parsing for the owner import (quotes, BOM, `;` or `,`, Arabic digits, header aliases), CSV template |
| `src/owner/` | Owner pages (`pages/*`), `components/parts.tsx` (OwnerNav, OwnerHeader, BillLine, StatStrip, charts), `data.ts` (cycle month, month helpers) |
| `src/customer/components/parts.tsx` | BottomNav, HomeHeader, DueHeroCard, CurrentBillCard, BillRow, PaymentsChart, SuccessCheck, GeneratorThumb |
| `src/customer/pages/*` | Home, Bills, BillDetails, PayConfirm, Receipt, Payments, Family, Notifications |
| `src/shared/art.tsx` | `LogoMark` and `GeneratorArt`: inline SVG redraws of the board's logo and generator, colored with the `@theme` tokens (crisp at any size). `public/assets/logo-mark.png` is kept only as the favicon. |

### Run it

```bash
cd frontend && npm install && npm run dev     # http://localhost:5173 (mock by default)
```

Real backend: put `VITE_USE_MOCK=false` and `VITE_API_URL=http://localhost:8000` in `frontend/.env.local` (gitignored) and restart `npm run dev`. The backend (Teammate 3) is not in this repo yet; when it lands, check it against `docs/API_CHECKLIST.md` (every call the client makes, and the open gaps) before trusting the client.

### Routes

`/` entry · `/customer` home · `/customer/bills` · `/customer/bills/:id` · `/customer/pay/:billId` · `/customer/receipts/:id` · `/customer/payments` · `/customer/family` · `/customer/notifications` · `/owner` home · `/owner/subscribers` · `/owner/subscribers/import` · `/owner/bills` · `/owner/bills/issue` · `/owner/collect` · `/owner/collect/cash` · `/owner/late` · `/owner/notifications` · `/owner/profile` · `*` = «الصفحة غير موجودة». No role chosen, or the other role's routes → `/`.

### Mock behaviour (matches README Sections 8 and 10)

- Customer 1 «علي حسين كاظم», 5 amps, golden line, 12,000 IQD/amp, so 60,000 per bill. The current-month bill is **unpaid and overdue**. 8 subscribers total; the current month has 3 paid and 1 paid_cash.
- Family demo bill: code **`AMP-1002`** (subscriber 2, unpaid). Paying it sets `paid_by_subscriber_id = 1`, the receipt shows `paid_by_name`, and `payment_success` goes to the bill's owner, not the payer.
- `due_soon` is created when notifications load, for an unpaid bill due within 3 days, **once per bill**. The seed's only unpaid customer bill is already overdue, so `due_soon` doesn't appear in the default demo. `mock.check.ts` proves the logic by moving the clock.
- `is_overdue` is computed only inside the mock (the "backend"); the UI just displays it.
- Customer 1 has 4 extra paid months of history, so the home chart has 6 bars. This goes beyond the README seed, which lists only the previous month.
- Times are local wall-clock ISO strings with no zone suffix, as in the README examples.
- Demo data lives in localStorage (`amperi-mock-v2`, one store for both roles). Reset it with «إعادة ضبط البيانات» on `/`.

### Payment flow

- `api.pay()` is called **only** from the «تأكيد الدفع» click handler, never in an effect. The button shows «جارٍ الدفع…», and confirm and cancel are disabled while it runs.
- On success the app goes to the receipt (`replace`, so Back doesn't reopen the sheet). Home, bills, bill details and notifications have no cache and refetch when opened; this was verified in the browser: after paying, the hero showed «لا يوجد مبلغ مستحق», the card showed «مدفوعة», and the bell went from 2 to 3.
- `BILL_ALREADY_PAID` shows the API message inside the sheet and refetches the bill.

## Verification (390 × 844, Chromium via Playwright)

Checked on every screen: entry, home, bills plus filter, bill details, pay sheet, receipt (own and family), payments, family search, notifications, error state, owner stub, 404. No horizontal scroll, no clipped Arabic text, RTL order correct, nav hidden on details, pay, receipt and notifications. No app console errors.

**Real-API readiness (no backend running, `VITE_USE_MOCK=false`):** every customer screen (home, bills, details, pay, receipt, payments, notifications) shows «حدث خطأ» + «تعذّر تحميل البيانات…» + «إعادة المحاولة»; family search shows «تعذّر البحث الآن…». No blank page, no unhandled promise; the only console errors are the expected `ERR_CONNECTION_REFUSED` (twice per request in dev because of React StrictMode). The reset link is hidden in real mode. `fetch` throwing is mapped to `ApiError('SERVER_ERROR')` in `client.ts`.

Re-checked after the cleanup audit (2026-12-15) with a script that composites real computed colors: **0 text below WCAG AA** on all 9 screens (entry, home, bills, details, pay sheet, receipt, payments, family, notifications), no horizontal scroll, no tap target under 44 px. Pay sheet: `#root` inert while open, focus moves into the dialog, Escape/overlay/«إلغاء»/navigating away never pay. `npm run build`, `npm run lint` (0 warnings), `npx tsc -b`, `node src/api/mock.check.ts` all pass.

## Polish pass (branch `polish`)

Demo script: [`DEMO.md`](DEMO.md) (Arabic + English click path; press «إعادة ضبط البيانات» first).

**Motion** (CSS only, no library; all of it is off under `prefers-reduced-motion`, where screens show their final state at once):
- Page transitions: the route wrapper in `App.tsx` is keyed by path. Forward (push/replace) enters from the left, back (POP) from the right, 220ms. BottomNav sits outside the wrapper so its `position: fixed` isn't broken by the transform.
- Sheet (`ui.tsx`): opens with `--ease-drawer` (320ms); Escape, backdrop, «إلغاء» and drag-down (80px or a quick flick) animate out (200ms), then call `onClose`. `dismissible={false}` while paying, and the panel is `inert` while closing, so nothing can pay or close mid-animation.
- Receipt: disc scales in, check draws (`pathLength`), confetti starts after it and stops.
- Lists and Home sections rise in with a 35ms stagger, chart bars grow, link cards scale to .97 on press, skeletons shimmer right-to-left, the bell badge pops when the count changes, the hero amount counts up (350ms; screen readers get the final amount).
- Motion classes live in `@layer components` so Tailwind utilities still win on the same element.

**Also in this pass:** `EmptyState` now backs `ErrorState` and the owner/404 notice; new `Banner` and `Pill`; «رمز الفاتورة» used everywhere for the bill code; no em dashes in UI copy; icon circles normalized (32/16, 44/20, 64/28); Skeleton no longer overrides a caller's `rounded-*`.

**Bundle (vite build):** before JS 303.54 kB (gzip 94.19), CSS 27.76 kB (gzip 6.06); after JS 306.57 kB (gzip 95.36), CSS 32.14 kB (gzip 6.94). `generator.png` is removed from `public/`.

## Unify pass (branch `unify`)

Customer and owner are **one app**: one `package.json`, Vite config, router (`src/App.tsx`), `index.css` theme, API layer and mock. Owner pages are lazy chunks (customers never download them). `lucide-react` and `xlsx` were removed; no new dependencies.

**Roles.** `/` offers «أنا مشترك» → `/customer` and «أنا صاحب المولدة» → `/owner`. The choice is remembered on the device, so reopening goes straight to that side. «تبديل الحساب» (mini-app bar on every screen, and the owner profile) clears it and returns to `/`. Guards: no role, or the other role's URL → `/`.

**Owner features** (all of teammate 2's screens, on README data only):
- Home: month collected and rate, paid/unpaid ring, late payers, 6-month SuperQi vs cash chart, channel split, quick actions.
- Subscribers: search, line filter, totals, add / edit / delete (409 `SUBSCRIBER_HAS_PAYMENTS` shown), link to cash.
- Import: CSV only, parsed natively, preview (valid / error / duplicate), CSV template `name,phone,amps,line`; an `.xlsx` file gets «احفظ ملف Excel بصيغة CSV».
- Issue bills: month (this or next), two prices with estimate and preview, past prices read from issued bills, confirm sheet, skips subscribers already billed.
- Bills: month, status, search; per bill remind or log cash. Collect: per-month SuperQi vs cash, read-only list.
- Cash: pick an unpaid bill, confirm, success screen. Late: compact rows, select all, bulk remind (one call per bill), cash per row.
- Notifications: mock-only proposed endpoint, empty state in real mode. Profile: read-only (no generator endpoint in Section 9).
- Dropped because Section 9 has no field for them: partial payments, custom due date and cash amount/collector/notes (cash pays the full bill), generator registration form, pricing history entity.
- Lists open on the **cycle month**: this month, or last month while this month has no bills yet (the seed issues 14 days back).

**Demo path, both roles (mock):**
1. `/` → «إعادة ضبط البيانات» → «أنا صاحب المولدة». Home shows 232,000 د.ع collected, 4 late.
2. الفواتير → AMP-1002 → «دفع نقدي» → «تأكيد استلام 32,000 د.ع» → success.
3. «تبديل الحساب» → «أنا مشترك» → «ادفع عن أهلي» → `AMP-1002`: «مدفوعة نقداً».
4. Home → «ادفع الآن» → «تأكيد الدفع» → receipt.
5. «تبديل الحساب» → owner: collected is now 324,000 د.ع (75%).

**Verification (390 × 844, Chromium):** `npm run build`, `npm run lint` (0 warnings), `npx tsc -b`, `node src/api/mock.check.ts` pass. All 9 customer routes, all 10 owner routes, entry and both 404s load directly (so reload works) with no horizontal scroll and no console errors. Guards, remembered role and switching checked. 0 text below WCAG AA on every screen (composited computed colors). Owner tap targets ≥ 44 px; list rows 64 px. Real mode (`VITE_USE_MOCK=false`, no server): owner notifications show the empty state; other screens show the Arabic retry state. Lists checked with the clock set to 5 December (cycle month falls back to November).

## Design deviations (deliberate)

1. **Balance card replaced** by «المستحق هذا الشهر» (amount + due date). We have no wallet balance in the API.
2. **Bottom nav has 4 tabs** (الرئيسية · فواتيري · سجل الدفعات · ادفع عن أهلي) instead of the board's 3 with «المزيد». Notifications are on the bell.
3. **Back arrow points right and sits on the right** (RTL-correct). The board draws a left arrow, which in RTL means "forward" (the board's «عرض الكل ←» uses it that way too).
4. **Chart chip** shows «5 من 6 مدفوعة» instead of the board's "↑12%", since we have no data for a percentage. The newest paid bar uses the `bolt` accent.
5. **Bill details** has 5 info rows (adds نوع الخط and رقم الفاتورة) and a «فاتورة {month} · {subscriber}» subtitle.
6. **Receipt** shows `receipt_no` from the API (`RCP-000017`), not the board's `#AM-…` format, plus a rows card with the transaction number, line type, method and time.
7. **Mini-app bar** (logo, «أمبيري», and «تبديل الحساب» → `/` once a side is chosen) sits above every screen, per the README rule "every screen sits under a simple mini-app header". The board doesn't show one.
8. **Brand art is redrawn as SVG** (`src/shared/art.tsx`), a simplified version of the board's logo and generator. The old PNGs and the CSS edge-fade mask are gone.
9. **Three color tokens darkened for WCAG AA 4.5:1** (same hue, lightness only). **Teammate 2: use these values on the owner side too.**
   | Token | Old | New | Contrast old → new |
   |---|---|---|---|
   | `--color-muted` | `#6E7772` | `#6B726E` | 4.24 → **4.52** on page `#F6F5F1`; 4.62 → **4.93** on card `#FFFFFF` |
   | `--color-unpaid` | `#9A6A12` | `#936511` | 4.18 → **4.53** on `#FBF0DC` |
   | `--color-overdue` | `#C2443A` | `#B94137` | 4.19 → **4.52** on `#FBE6E3` |
10. **Receipt number/date box** is card-white with a hairline ring, not the soft gray fill: muted labels on the gray fill measured 4.29.
11. **Owner side uses the customer design, not the owner board's.** One token set (green/gold, IBM Plex Sans Arabic, same radii); the board's navy, Cairo and Spline Sans Mono are gone.
12. **Owner bottom nav has 4 tabs** (الرئيسية · المشتركون · الفواتير · التحصيل) instead of the board's desktop sidebar. Bell and generator avatar sit in the home header; the board's profile-menu «تسجيل الخروج» is «تبديل الحساب» (mini-app bar and profile screen).
13. **Owner lists are compact rows** (64 px: name, code · month, amount + status) instead of the zip's stacked table cards (about 230 px each).

## Left / open

- **Owner notifications** are a proposed endpoint (not in Section 9): mock only, labelled as demo; the real client returns `[]`, so the screen shows its empty state.
- **Backend:** not built. The client is written to the README contract but untested against a real server; run it once with `VITE_USE_MOCK=false` when the backend is up.
- **GitHub:** pushed to `main` (see "Push" below).
- **`Ambeer/.playwright-mcp/`** holds verification screenshots; it is gitignored.
- **Fonts:** IBM Plex Sans Arabic loads from Google Fonts, so offline demos fall back to the system font.
- **Git:** `Ambeer/` is its own repo (branch `main`). The Desktop-level repo was not used.
- **Demo reset:** the «إعادة ضبط البيانات» link on `/` clears the mock store (and older `amperi-mock-v1` / owner-zip keys) and the remembered role, then reloads; hidden when `VITE_USE_MOCK=false`. `frontend/.env.example` documents both variables.
- **README:** "Contract notes" added under Section 9 (Baghdad local datetimes without Z or with +03:00; notification body dates `YYYY/MM/DD`).

## Push

- Repo: https://github.com/ahmed-progra/SuperKey
- Customer stage: `main` @ `5a3682b`
- Unify pass: branch `unify`, merged into `main` through PR #1 (`bc116ed`)
- Final readiness check: branch `final-fixes` (pull request into `main`)

## Team workflow

- **Teammate 2 (Owner interface):** the zip's screens now live in `frontend/src/owner/` on the shared API layer and design (see "Unify pass"). The zip's own API docs in `docs/owner/` describe the old `/api/generators/me/...` contract and are kept for reference only; README Section 9 is the contract.
- **Teammate 3 (Backend):** branch `backend`. Code in `backend/`. The README Section 9 API contract is final: errors as `{error:{code,message}}`, datetimes in Baghdad local time with no `Z` (or `+03:00`), CORS allowing `http://localhost:5173`.
- **No direct pushes to `main`.** Every change goes in through a Pull Request.

Both notes below are also in `docs/TEAM_NOTES.md`, ready to send.

### Note for teammate 2 (owner side)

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

### Note for teammate 3 (backend)

- Owner endpoints are exactly README Section 9: `GET /api/owner/summary?month`, `GET/POST /api/owner/subscribers` (`?q=`), `PUT/DELETE /api/owner/subscribers/{id}` (delete → 409 `SUBSCRIBER_HAS_PAYMENTS`), `POST /api/owner/subscribers/import` (multipart, field `file`, CSV) → `{imported, skipped, errors:[{row,message}]}`, `POST /api/owner/bills/issue`, `GET /api/owner/bills?month&status` (`unpaid|paid|paid_cash|overdue`), `GET /api/owner/late`, `POST /api/owner/bills/{id}/remind`, `POST /api/owner/bills/{id}/cash` → `Payment`.
- Every owner request sends `X-Owner-Id: 1`; errors must be `{error:{code,message}}` with an Arabic `message` (the UI shows it as is).
- The frontend's `src/api/mock.ts` implements the same rules and `src/api/mock.check.ts` asserts them; it is a quick reference for edge cases (reissue skips, cash on a paid bill → 409, CSV duplicates by phone).
- **Proposed, not required:** `GET /api/owner/notifications` → `[{id, type: payment|overdue|import|system, title, body, is_read, created_at}]` and `POST /api/owner/notifications/read-all`. Until it exists the real client returns `[]` and the screen shows its empty state.
