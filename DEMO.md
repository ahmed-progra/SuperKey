# Amperi mock demo / العرض التجريبي لأمبيري

## Before the demo / قبل العرض

Use an isolated browser context with demo data only. From `frontend` in a fresh PowerShell session with dependencies available, run the following commands.

```powershell
$env:VITE_USE_MOCK = "true"
npm run build
npm run preview
```

Open the URL printed by Vite at about 390 px wide. On the entry screen, check for «إعادة ضبط البيانات». If the button is absent, stop and check the build mode. A fresh context seeds itself. To repeat, open a new context or reset **only the disposable demo**. Reset clears both roles' mock data for this origin. For real API checks use [the integration checklist](docs/API_CHECKLIST.md).

استخدم جلسة مؤقتة وبيانات تجريبية فقط. جميع الدفعات محاكاة ولا تُخصم أموال حقيقية. تحقّق من الشهر والحالة المعروضين قبل الدفع.

## Walkthrough / خطوات العرض

| Action | What to verify | قل بالعربية |
|---|---|---|
| Choose «أنا صاحب المولدة» | Record the displayed cycle, collected amount and unpaid count. A fresh seed was issued 14 days ago, so its month can differ from today's. | نبدأ بشهر الفواتير الظاهر ونراجع المبالغ المحصّلة والمتبقية. |
| Open «الفواتير» | Find the unpaid bill for customer 1 (seed code `AMP-1001`). Note the amount, month and code. Send a reminder if desired. | نختار فاتورة غير مدفوعة ويمكننا إرسال تذكير للمشترك. |
| «تبديل الحساب» → «أنا مشترك» | Review notifications and open the same bill in «فواتيري». Check the code, subscriber, amps, rate and due date. If there are multiple unpaid bills, Home prioritizes overdue bills. | نراجع رمز الفاتورة واسم المشترك والسعر وتاريخ الاستحقاق. |
| «ادفع الآن» | Review the confirmation sheet. Cancel once to show that the bill stays unpaid. Reopen and tap «تأكيد الدفع» once. | يمكن إلغاء العملية قبل التأكيد. الدفع هنا تجريبي. |
| Receipt → «حسناً» → «سجل الدفعات» | Compare the transaction number and amount. Other unpaid bills can still appear on Home. | يظهر رقم العملية في الوصل والسجل، وتبقى أي فاتورة أخرى مستحقة ظاهرة. |
| «ادفع عن أهلي» | Look up an unpaid relative's code such as `AMP-1002`. Check the name before confirming. The receipt identifies the payer. If already settled, demonstrate its status or choose another unpaid code. | نتأكّد من اسم صاحب الفاتورة قبل الدفع عنه، ويظهر اسم الدافع في الوصل. |
| Switch back to the owner | Compare the same cycle in «التحصيل». Add only successful payments for that month to the original collected amount. Use «دفع نقدي» for a different unpaid bill if available, then verify its status. | نراجع الزيادة في جباية الشهر نفسه ونسجّل الدفعات النقدية بشكل منفصل. |
| «الفواتير» → «إصدار» | Choose this month or next. Review the estimate if subscribers remain. If all are billed, open the list. Issuing is optional. Check the selected month after confirming. | نراجع المبلغ المتوقع قبل الإصدار، ولا تتكرر فاتورة المشترك للشهر نفسه. |
| «المشتركون» → import | Use the CSV template with fictional rows. Check the filename and valid, duplicate and invalid counts before confirming. Adding subscribers leaves customer ID 1 selected. | نراجع الملف والصفوف قبل الاستيراد. إضافة مشترك لا تغيّر حساب العرض. |

If no unpaid bill is available, use a fresh disposable context. If the page fails to load, check the preview server and URL. Offline browsers can use a fallback font.
