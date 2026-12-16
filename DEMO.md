# Amperi demo script / سيناريو العرض

## Before you start / قبل البدء

```bash
cd frontend
npm run build && npm run preview     # http://localhost:4173 (production build, safer than the dev server)
```

1. Open `http://localhost:4173/` on a phone-size window (390 px wide).
2. The app reopens on the last side used; if it does, press **«تبديل الحساب»** (top bar) to reach the entry screen.
3. Press **«إعادة ضبط البيانات»** at the bottom of the entry screen and confirm. This restores the seed: the December bill is unpaid again, the bell shows 2, history has 5 payments.

## Click path / مسار النقرات

| # | Click | Say (English) | قل (عربي) |
|---|---|---|---|
| 1 | Entry → tap **«أنا مشترك»** («أنا صاحب المولدة» opens the owner side) | Amperi is a SuperQi mini-app for paying the neighborhood generator subscription. | أمبيري تطبيق مصغّر داخل سوبر كي لدفع اشتراك المولدة الأهلية. |
| 2 | Home | The amount due and the current bill are the first thing you see; the bill is overdue. | أول ما يظهر هو المبلغ المستحق والفاتورة الحالية، وهي متأخرة. |
| 3 | Tap the bill name → **Bill Details** | Every bill shows amps, price per amp, line type, due date and its code. | كل فاتورة تعرض الأمبيرات وسعر الأمبير ونوع الخط وتاريخ الاستحقاق ورمزها. |
| 4 | **«ادفع الآن»** → sheet | Payment is confirmed in a SuperQi sheet; the beneficiary is verified. | الدفع يتم بتأكيد داخل نافذة سوبر كي، والمستفيد موثّق. |
| 5 | **«تأكيد الدفع»** → **Receipt** | One tap pays and issues a digital receipt with its number. | ضغطة واحدة تدفع وتُصدر وصلاً رقمياً برقمه. |
| 6 | **«حسناً»** → Home → tab **«سجل الدفعات»** | The payment is in the history, and the home card now says nothing is due. | الدفعة ظهرت في السجل، والرئيسية تقول لا يوجد مبلغ مستحق. |
| 7 | Tab **«ادفع عن أهلي»** → type `AMP-1002` → **«بحث عن الفاتورة»** | You can pay a relative's bill using only the code printed on it. | يمكنك دفع فاتورة أحد أقاربك بالرمز المكتوب عليها فقط. |
| 8 | **«ادفع الآن»** → **«تأكيد الدفع»** → Receipt | The receipt shows who paid it, under «دفعها» (عن أهلي). | الوصل يبيّن من دفعها، في سطر «دفعها» (عن أهلي). |
| 9 | **«حسناً»** → Home → bell → **Notifications** | Notifications cover new bills, reminders and payment confirmations. | الإشعارات تغطي الفواتير الجديدة والتذكيرات وتأكيد الدفع. |
| 10 | **«تبديل الحساب»** → **«أنا صاحب المولدة»** | The same app, the generator owner's side. Both payments we just made are already counted. | نفس التطبيق، من جهة صاحب المولدة. الدفعتان اللتان أجريناهما محسوبتان الآن. |
| 11 | Home | Collected this month (324,000 د.ع after the two payments), paid vs unpaid, and who is late. | الجباية هذا الشهر (324,000 د.ع بعد الدفعتين)، والمدفوع وغير المدفوع، والمتأخرون. |
| 12 | Tab **«الفواتير»** → **«إصدار»** | Issuing is one screen from the price per amp. This month's bills are already out, so it says so instead of billing anyone twice. | الإصدار شاشة واحدة من سعر الأمبير. فواتير هذا الشهر صادرة، لذلك يخبرك بذلك ولا يكرر فاتورة على أحد. |
| 13 | Back → tab **«التحصيل»** → **«دفع نقدي»** → pick **AMP-1007** → **«تأكيد استلام»** | Cash collected by hand is logged too, so the record stays complete. | الدفع النقدي يُسجَّل أيضاً، فيبقى السجل كاملاً. |
| 14 | **«تبديل الحساب»** → **«أنا مشترك»** → **«ادفع عن أهلي»** → `AMP-1007` | The subscriber's side shows that bill as paid in cash. | جهة المشترك تُظهر الفاتورة مدفوعة نقداً. |

## If something goes wrong / إذا حدث خطأ

- A bill is already paid: go back to `/` and press «إعادة ضبط البيانات».
- Blank page: the server stopped; run `npm run preview` again.
- Fonts look different offline: IBM Plex Sans Arabic loads from Google Fonts; without internet the system font is used.
