The design is final. Apply it to the CUSTOMER interface only, then continue the remaining stages.

## Design source
- `design/customer/amperi-design.png`: the team's approved design board. Open it and study it before you write any code.
- `design/customer/assets/logo-mark.png`: the Amperi logo mark.
- `design/customer/assets/generator.png`: the generator photo used on cards and on bill details.
- Copy both assets to `frontend/public/assets/`.

## Scope lock
- Restyle ONLY `frontend/src/customer/**` and `frontend/src/shared/**`, plus the theme tokens in `index.css`.
- The board also shows OWNER screens: «لوحة صاحب المولدة» and the owner menu with «تسجيل الخروج». They are a teammate's work. Do NOT build or touch `/owner/*`.
- NEVER change the API layer (`src/api/**`), routes, types, mock behavior, or the payment flow logic. This task is visual only.
- Data always comes from the API/mock. The numbers and names in the image (أحمد محمد, 20 أمبير, 2,400, 48,000, 125,000) are placeholders. Do NOT hardcode them.

## Design tokens (Tailwind v4 `@theme` in index.css)
- Page background #F6F5F1. Card #FFFFFF. Border #ECE9E2.
- Text: ink #1D2A24, muted #6B726E (darkened from #6E7772 for WCAG AA).
- primary #35554A: main buttons, active nav tab, back arrows.
- primary-600 #3E6F4C: hero card, success check, chart bars.
- primary-50 #E3EFE1: soft green tint, the paid pill background.
- gold #E8C79C and bolt #E9B44C: accents only (logo bolt, chart highlight).
- Status pills:
  - paid / paid_cash: #2F6B45 on #E3EFE1.
  - unpaid: #936511 on #FBF0DC (darkened from #9A6A12 for WCAG AA).
  - overdue: #B94137 on #FBE6E3 (darkened from #C2443A for WCAG AA).
- Radius: cards 20px, inner boxes 14px. Buttons and pills fully rounded (999px).
- Shadow: soft only, 0 6px 20px rgba(29,42,36,.06). No borders AND shadows on the same card.
- Font: a rounded Arabic sans. Use "IBM Plex Sans Arabic" for body, and bold weights for headings and amounts (Google Fonts).
- Amounts: `60,000 د.ع` with a thin space and Western digits, like the board. Dates: YYYY/MM/DD.
- RTL everywhere. Minimum tap target 44px. Mobile width 390px, centered on desktop.

## Screen mapping (board → our routes)
1. Entry `/`. Style it like the board's welcome/onboarding screen:
   - logo mark, «أمبيري», and the tagline «دفع اشتراك المولدات الأهلية بسهولة وأمان عبر سوبر كي».
   - the generator image.
   - primary pill button «أنا مشترك» → `/customer`, and outlined «أنا صاحب مولدة» → `/owner`.
   - No splash timer and no city photo (we don't have that asset).
2. Customer Home. Like the board's home:
   - avatar circle with the customer's first initial, «مرحباً» + full name, and a bell with an unread count → notifications.
   - The board's green "balance in SuperQi" card → replace it with a green hero card «المستحق هذا الشهر» showing the current bill amount and due date. We have NO wallet balance in the API, so never show a balance.
   - Section «فواتير المولدات» + «عرض الكل» → bills. The current bill card shows the generator name, a status line (red text when overdue), the amount, the «ادفع الآن» button, and the generator image.
   - Section «إحصائيات الدفع»: a simple bar chart of the last 6 bills from the existing bills/payments data, with unpaid months as light bars. Plain divs/SVG, no chart library.
3. Bills list: cards in the same style (thumb image, month, amount, status pill). Filter pills الكل / غير مدفوعة / مدفوعة.
4. Bill details. Copy the board's «تفاصيل الفاتورة»:
   - back arrow + title, the generator image on a soft background, the generator name, a status pill, and a big amount.
   - an info box with icons: عدد الأمبيرات, سعر الأمبير, نوع الخط, تاريخ الاستحقاق, رقم الفاتورة.
   - primary «ادفع الآن» and outlined «مشاركة الفاتورة» (use the Web Share API, with copy-to-clipboard as a fallback).
5. Pay confirm: a bottom sheet over a dimmed background:
   - payee, subscriber, month, amount, and the note «دفع تجريبي — لا يتم خصم أموال حقيقية».
   - primary «تأكيد الدفع» and text button «إلغاء».
   - Keep the existing logic: pay only on click, disable while loading.
6. Receipt / success. Copy the board's «تم الدفع بنجاح!»:
   - big green check circle with small confetti marks (CSS only), and the sentence «تم دفع اشتراك {generator} بمبلغ {amount}».
   - a soft box with رقم الوصل and التاريخ, plus the other receipt fields in rows under it.
   - primary «حسناً» → home, and outlined «مشاركة الوصل».
7. Payments history, Pay for family (bill-code search), and Notifications: same card, pill and button language. Nothing new.

## Navigation
- Bottom nav on the customer main tabs, styled like the board's (icon + label, the active tab in primary, white bar, top shadow).
- Tabs: الرئيسية · فواتيري · سجل الدفعات · ادفع عن أهلي. Notifications stay on the bell.
- Hide the nav on bill details, pay confirm, receipt and notifications.

## States
Style the loading (skeletons), empty, and error (with a retry button) states in the same language. No raw text errors.

## Process
1. Read the image and list the components you will create or restyle (Button, Card, StatusPill, BottomNav, Header, AmountText, InfoRow, Sheet). Then STOP and show me the list plus the token block before you edit.
2. After my OK: implement the tokens → shared components → screens, in the order above.
3. Run `npm run build` and `npm run lint`. Both must pass.
4. Open the dev server at 390px width and check every customer screen against the board: no clipped Arabic text, no horizontal scroll, and the RTL alignment is correct.
5. Then continue the remaining stages from your original plan.
6. Update `HANDOFF.md` with what changed, the design deviations (the balance card was replaced, the nav has 4 tabs), and anything left.

Stop and ask before: adding any dependency, changing any file outside the scope lock, or deleting files.
