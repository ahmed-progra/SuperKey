---
name: "Amperi Generator Owner Design System"
description: "Arabic-first RTL fintech SaaS design system for Amperi, an Iraqi private electricity generator management and subscription payment platform."
---

## Overview

Amperi (أمبيري) is a commercial fintech and utility operations SaaS platform for Iraqi private electricity generator owners (Role 2: Generator Owner Dashboard). The interface projects institutional trust, financial clarity, and operational precision—combining deep navy authority with warm electric gold accents on clean white and soft warm-gray surfaces.

The design style is **Corporate / Modern Fintech Minimalism**: generous breathing room, crisp tabular figures for Iraqi Dinar (`د.ع`) and Ampere (`أمبير`) billing, clear status indicators, and a consistent right-to-left (`dir="rtl"`) Arabic layout across desktop, tablet, and mobile viewports.

## Colors

The palette pairs **Deep Navy Blue** (`#0B1F3A`) for primary brand authority, navigation, and key actions with **Warm Electric Gold** (`#E5A00D`) for energy accents, active highlights, and key financial callouts. Surfaces use **Clean White** (`#FFFFFF`) for elevated cards over a **Soft Warm-Gray** (`#F6F5F1`) workspace canvas.

- **Primary (Deep Navy):** Represents reliability, financial stewardship, and operational control.
- **Accent (Warm Electric Gold):** Represents electrical energy and high-priority highlights; used sparingly for active indicators, brand sparks, and key CTAs.
- **Semantic Statuses:** Emerald green for paid/active (`success`), warm amber for pending/partial (`warning`), and crimson red for overdue/error (`error`).

```yaml
colors:
  accent: "#E5A00D"
  accent-soft: "#FEF5D6"
  on-accent: "#281900"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  light:
    primary: "#0B1F3A"
    on-primary: "#FFFFFF"
    primary-container: "#16325B"
    on-primary-container: "#D6E3FF"
    secondary: "#7F5700"
    on-secondary: "#FFFFFF"
    secondary-container: "#FEF3C7"
    on-secondary-container: "#604100"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F6F5F1"
    on-background: "#0B1C30"
    surface: "#F6F5F1"
    surface-dim: "#E6E4DD"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F0EFEA"
    surface-container: "#EAE8E1"
    surface-container-high: "#E2DFD7"
    surface-container-highest: "#D8D5CC"
    on-surface: "#0B1C30"
    surface-variant: "#EAE8E1"
    on-surface-variant: "#4A5568"
    outline: "#717782"
    outline-variant: "#DDDAD0"
    inverse-surface: "#0B1F3A"
    inverse-on-surface: "#F6F5F1"
    inverse-primary: "#B5C7EA"
  dark:
    primary: "#B5C7EA"
    on-primary: "#0B1F3A"
    primary-container: "#16325B"
    on-primary-container: "#D6E3FF"
    secondary: "#FFBA3E"
    on-secondary: "#281900"
    secondary-container: "#604100"
    on-secondary-container: "#FFEEDA"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#061222"
    on-background: "#E6ECF5"
    surface: "#061222"
    surface-dim: "#040D19"
    surface-bright: "#162842"
    surface-container-lowest: "#0A182B"
    surface-container-low: "#0F223A"
    surface-container: "#152B47"
    surface-container-high: "#1D3554"
    surface-container-highest: "#264063"
    on-surface: "#E6ECF5"
    surface-variant: "#1D3554"
    on-surface-variant: "#B4C0D3"
    outline: "#7D8CA3"
    outline-variant: "#264063"
    inverse-surface: "#F6F5F1"
    inverse-on-surface: "#0B1C30"
    inverse-primary: "#0B1F3A"
```

## Typography

All interface copy is written in **Arabic** with full RTL directionality (`dir="rtl"` on `<html>`). **Cairo** provides geometric authority for display and page headlines, **IBM Plex Sans Arabic** delivers crisp legibility for UI labels, tables, and body copy, and **Spline Sans Mono** renders invoice codes, subscriber IDs, and tabular technical figures.

```yaml
typography:
  display-lg:
    fontFamily: "Cairo"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: 0px
  display-lg-mobile:
    fontFamily: "Cairo"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: 0px
  headline-lg:
    fontFamily: "Cairo"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Cairo"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  label-lg:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0px
  label-sm:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

The application uses a **persistent RTL App Shell** on desktop (`>= 1024px`) with a fixed **right-side navigation sidebar** (`260px` wide) in deep navy (`bg-light-primary`), a clean top header (`72px` height) with generator selector, notifications, and owner profile, and a fluid 12-column main content grid on a soft warm-gray canvas (`bg-light-surface`).

On tablet and mobile (`< 1024px`), the right-side navigation collapses into a slide-over drawer triggered from the top header, multi-column KPI and chart grids stack cleanly into 1–2 columns, and data tables wrap in horizontal scroll containers with sticky primary columns. Spacing follows a strict `4px` / `8px` rhythm.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

Cards sit on clean white (`bg-light-surface-container-lowest`) with subtle, warm ambient shadows (`0 1px 3px rgba(11, 31, 58, 0.05), 0 8px 24px rgba(11, 31, 58, 0.04)`) and whisper-quiet `1px` warm-gray borders (`border-light-outline-variant`). Interactive overlays (modals, dropdowns) step up slightly in shadow depth. Glassmorphism and `backdrop-blur` are not used so text and financial figures remain razor-sharp.

## Shapes

Rounded corners balance approachable SaaS warmth with structured fintech rigor: `16px` (`rounded-lg`) for primary dashboard cards and panels, `12px` (`rounded-md`) for inputs, table containers, and buttons, and `9999px` (`rounded-full`) for status badges and avatars.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp and purposeful: hover and focus states respond in `120ms`, while drawer and modal entrances decelerate smoothly over `220ms`. Charts and progress bars use subtle entry transitions without distracting loops.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Language & Direction:** Exclusively Arabic (`lang="ar" dir="rtl"`) with clear, modern Iraqi/MSA business terminology (e.g., `المولدات`, `المشتركين`, `الأمبيرات`, `الفواتير الشهرية`, `التحصيل النقدي`, `المتأخرين عن السداد`).
- **Currency & Units:** Iraqi Dinar formatted as `د.ع` (e.g., `15,000 د.ع / أمبير`) with `tabular-nums`.
- **Sample Data Transparency:** Every preview dataset is clearly labeled as sample preview data (`بيانات تجريبية للمعاينة`) in subtle UI badges/footnotes and never presented as live backend metrics.
- **Do's and Don'ts:**
  - **Do** set `lang="ar" dir="rtl"` on `<html>` on every screen.
  - **Do** use `min-h-screen` on root layout containers and sidebars (never `h-screen` or `h-full` on the root).
  - **Do** use only token classes from `tailwind.config.js`.
  - **Don't** use `backdrop-blur` or glassmorphism.
  - **Don't** invent generic Tailwind colors (`bg-blue-500`, `text-gray-700`) or arbitrary hex values.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
