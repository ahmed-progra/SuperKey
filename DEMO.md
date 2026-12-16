# Amperi demo script / سيناريو العرض

## Before you start / قبل البدء

```bash
cd frontend
npm run build && npm run preview     # http://localhost:4173 (production build, safer than the dev server)
```

1. Open `http://localhost:4173/` on a phone-size window (390 px wide).
2. Press **«إعادة ضبط البيانات»** at the bottom of the entry screen and confirm. This restores the seed: the December bill is unpaid again, the bell shows 2, history has 5 payments.

## Click path / مسار النقرات

| # | Click | Say (English) | قل (عربي) |
|---|---|---|---|
| 1 | Entry → sign in with **07701234567** (customer; **07801234567** opens the owner dashboard) | Amperi is a SuperQi mini-app for paying the neighborhood generator subscription. | أمبيري تطبيق مصغّر داخل سوبر كي لدفع اشتراك المولدة الأهلية. |
| 2 | Home | The amount due and the current bill are the first thing you see; the bill is overdue. | أول ما يظهر هو المبلغ المستحق والفاتورة الحالية، وهي متأخرة. |
| 3 | Tap the bill name → **Bill Details** | Every bill shows amps, price per amp, line type, due date and its code. | كل فاتورة تعرض الأمبيرات وسعر الأمبير ونوع الخط وتاريخ الاستحقاق ورمزها. |
| 4 | **«ادفع الآن»** → sheet | Payment is confirmed in a SuperQi sheet; the beneficiary is verified. | الدفع يتم بتأكيد داخل نافذة سوبر كي، والمستفيد موثّق. |
| 5 | **«تأكيد الدفع»** → **Receipt** | One tap pays and issues a digital receipt with its number. | ضغطة واحدة تدفع وتُصدر وصلاً رقمياً برقمه. |
| 6 | **«حسناً»** → Home → tab **«سجل الدفعات»** | The payment is in the history, and the home card now says nothing is due. | الدفعة ظهرت في السجل، والرئيسية تقول لا يوجد مبلغ مستحق. |
| 7 | Tab **«ادفع عن أهلي»** → type `AMP-1002` → **«بحث عن الفاتورة»** | You can pay a relative's bill using only the code printed on it. | يمكنك دفع فاتورة أحد أقاربك بالرمز المكتوب عليها فقط. |
| 8 | **«ادفع الآن»** → **«تأكيد الدفع»** → Receipt | The receipt shows who paid it, under «دفعها» (عن أهلي). | الوصل يبيّن من دفعها، في سطر «دفعها» (عن أهلي). |
| 9 | **«حسناً»** → Home → bell → **Notifications** | Notifications cover new bills, reminders and payment confirmations. | الإشعارات تغطي الفواتير الجديدة والتذكيرات وتأكيد الدفع. |

## If something goes wrong / إذا حدث خطأ

- A bill is already paid: go back to `/` and press «إعادة ضبط البيانات».
- Blank page: the server stopped; run `npm run preview` again.
- Fonts look different offline: IBM Plex Sans Arabic loads from Google Fonts; without internet the system font is used.
