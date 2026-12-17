> **Historical owner prototype.** Use [README §9](../../README.md#9-api-contract) and [the integration checklist](../API_CHECKLIST.md) for the current app.

# Completion Report — Amperi Role 2 (Generator Owner Dashboard)

## Delivered
All 11 pages, implemented in React + TypeScript + Tailwind, Arabic RTL, navy/gold/white identity from `amperi_design_system.md`, responsive (desktop sidebar, mobile slide-over drawer, tables become cards on phones).

Registration · Dashboard · Subscribers (search/filter/add/edit) · Excel import (preview, validation, duplicate detection, template download) · Monthly pricing (+estimate, history) · Generate bills (confirm step) · Bills management · Payments (cash vs electronic separated, read-only audit columns) · Manual cash payment (receipt preview) · Overdue (bulk reminders) · Notifications.

Reusable pieces: Button/Field/Input/Select/Modal/Badge/StatCard/Alert/Toast, `DataTable`, bar chart + channel breakdown (from backend data only).
Centralised API: `src/api/{types,endpoints,config,client,services}.ts`, env-based URL. Mock server is isolated in `src/mock` and only used when `VITE_USE_MOCK=true` (UI shows a visible "preview mode" banner). All dashboard numbers are computed from records, none hardcoded.

## Safeguards implemented
- Duplicate invoices: UI checks existing bills for the month, confirm dialog, button disabled while running (double-click safe); backend must enforce uniqueness (documented).
- Duplicate payments: per-attempt idempotency key (`Idempotency-Key` header + body), submit lock, amount ≤ remaining, no future dates.
- Audit: payments list is read-only and shows recorder / notes / recorded-at.
- Cash and electronic totals are never merged.

## Tested
- `tsc` type check: passes. `npm run build`: passes.
- `tests/e2e.mjs` (Playwright, Chromium, mock mode): **49/49 checks passed** — registration validation, all 11 routes, add/edit subscriber, duplicate meter code, Excel preview with valid/error/duplicate rows and import, pricing, bill generation (double-click, re-generation blocked), filters, cash payment (overpayment rejected, double-click → one receipt), bulk reminders, mark-all-read, no console errors, no horizontal overflow at 390px width on every page, mobile drawer.

## Not done / blocked (honest list)
- **Not tested against the real FastAPI backend** — it does not exist yet in this project. Real-mode code paths (`fetch`, multipart import, headers) are written but unexercised. Field names/shapes are assumptions in `docs/BACKEND_INTEGRATION.md`; align with Role 3.
- Notifications list/read-all endpoints are **missing from the contract** (proposed in the integration doc).
- No login/auth screen (not part of the contract).
- Excel import sends the file to the backend in real mode; the preview/validation is client-side only and the backend must re-validate.
- Dark mode from the design system is not implemented (light theme only).
- Only checked in Chromium; fonts load from Google Fonts (needs internet, falls back to system fonts offline).
- Excel import library (`xlsx` 0.18) is lazy-loaded; `npm audit` may report known advisories for it — fine for a competition demo, replace (e.g. `exceljs`) before production.
