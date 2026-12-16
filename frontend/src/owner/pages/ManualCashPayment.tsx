import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banknote, CheckCircle2, Printer } from 'lucide-react';
import { api } from '../api/services';
import type { Bill, CashPaymentResult } from '../api/types';
import { useAsync, errText } from '../hooks/useAsync';
import { Alert, Button, Card, ErrorState, Field, Input, LoadingBlock, SectionHeader, Select, Textarea } from '../components/ui';
import { useGenerator } from '../components/GeneratorContext';
import { useToast } from '../components/Toast';
import { fmtDate, fmtMoney, fmtMonth, todayIso, uuid } from '../lib/format';

export default function ManualCashPayment() {
  const { generator } = useGenerator();
  const toast = useToast();
  const [sp] = useSearchParams();
  const { data, loading, error, reload } = useAsync(() => api.getBills(), []);
  const unpaid = useMemo(() => (data?.items ?? []).filter((b) => b.status !== 'paid').sort((a, b) => a.subscriber_name.localeCompare(b.subscriber_name, 'ar')), [data]);

  const [billId, setBillId] = useState<string | null>(null);
  const [amount, setAmount] = useState<string | null>(null);
  const [date, setDate] = useState(todayIso());
  const [collector, setCollector] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [key, setKey] = useState(uuid); // idempotency key: one per payment attempt
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fe, setFe] = useState<{ bill?: string; amount?: string; date?: string }>({});
  const [done, setDone] = useState<CashPaymentResult | null>(null);

  const qpBill = sp.get('bill');
  const qpSub = sp.get('subscriber');
  const initial = qpBill ?? (qpSub ? String(unpaid.find((b) => b.subscriber_id === Number(qpSub))?.id ?? '') : '');
  const selectedId = billId ?? initial;
  const bill: Bill | undefined = unpaid.find((b) => String(b.id) === selectedId);
  const remaining = bill ? bill.amount - bill.paid_amount : 0;
  const amt = amount ?? (bill ? String(remaining) : '');
  const who = collector ?? generator?.owner_name ?? '';

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return; // prevents double click / double submit
    const v: typeof fe = {};
    if (!bill) v.bill = 'اختر المشترك والفاتورة';
    const n = Number(amt);
    if (!(n > 0)) v.amount = 'أدخل مبلغاً أكبر من صفر';
    else if (bill && n > remaining) v.amount = `المبلغ يتجاوز المتبقي على الفاتورة (${fmtMoney(remaining)})`;
    if (!date) v.date = 'تاريخ الاستلام مطلوب';
    else if (date > todayIso()) v.date = 'لا يمكن أن يكون التاريخ في المستقبل';
    setFe(v);
    if (Object.keys(v).length || !bill) return;
    setBusy(true); setErr(null);
    try {
      const r = await api.createCashPayment({ bill_id: bill.id, amount: n, received_at: date, collector_name: who.trim(), notes: notes.trim(), idempotency_key: key });
      setDone(r);
      setKey(uuid()); // fresh key only after success; retries after failure reuse the same key
      toast.success('تم تسجيل الدفع النقدي بنجاح');
      reload();
    } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  }
  function again() { setDone(null); setBillId(''); setAmount(null); setNotes(''); setErr(null); setFe({}); }

  if (loading && !data) return <LoadingBlock />;
  if (error) return <Card><ErrorState message={error} onRetry={reload} /></Card>;

  const p = done?.payment;
  return (
    <>
      {done && p && (
        <Alert tone="success" title="تم تسجيل الدفع النقدي بنجاح">
          <p>تم تحديث حالة الفاتورة {p.invoice_no} إلى «{done.bill.status === 'paid' ? 'مدفوعة' : 'مدفوعة جزئياً'}» وإصدار الوصل.</p>
          <div className="mt-2 flex gap-4"><Link to="/owner/payments" className="font-bold underline">سجل الدفعات</Link><button className="font-bold underline" onClick={again}>تسجيل دفعة أخرى</button></div>
        </Alert>
      )}
      {err && <Alert tone="danger" title="تعذّر تسجيل الدفعة">{err}</Alert>}
      <div className="grid gap-6 lg:grid-cols-5">
        <form onSubmit={submit} noValidate className="lg:col-span-3">
          <Card>
            <SectionHeader title="بيانات الاستلام النقدي" subtitle="لا يُسجَّل الدفع مرتين: كل طلب له مفتاح فريد" />
            <div className="space-y-4 p-5">
              <Field label="اختر المشترك والفاتورة" required error={fe.bill}>
                <Select value={selectedId} invalid={!!fe.bill} disabled={!!done} onChange={(e) => { setBillId(e.target.value); setAmount(null); }}>
                  <option value="">— اختر —</option>
                  {unpaid.map((b) => <option key={b.id} value={b.id}>{b.subscriber_name} — جوزة {b.meter_code} ({b.invoice_no} — {fmtMoney(b.amount - b.paid_amount)})</option>)}
                </Select>
              </Field>
              {unpaid.length === 0 && <p className="text-sm text-ink-muted">لا توجد فواتير غير مسددة حالياً.</p>}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="المبلغ المستلم (د.ع)" required error={fe.amount} hint={bill ? `المتبقي: ${fmtMoney(remaining)}` : undefined}><Input type="number" min="0" disabled={!!done} value={amt} invalid={!!fe.amount} onChange={(e) => setAmount(e.target.value)} /></Field>
                <Field label="تاريخ الاستلام" required error={fe.date}><Input type="date" max={todayIso()} disabled={!!done} value={date} invalid={!!fe.date} onChange={(e) => setDate(e.target.value)} /></Field>
              </div>
              <Field label="اسم الجابي / المستلم"><Input disabled={!!done} value={who} onChange={(e) => setCollector(e.target.value)} /></Field>
              <Field label="ملاحظات (اختياري)"><Textarea rows={2} disabled={!!done} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
              <Button type="submit" variant="accent" loading={busy} disabled={!!done}><Banknote className="h-4 w-4" />تأكيد استلام المبلغ وإصدار الوصل</Button>
            </div>
          </Card>
        </form>
        <Card className="h-fit lg:col-span-2">
          <SectionHeader title="معاينة الوصل النقدي" />
          <dl className="space-y-3 p-5 text-sm">
            <div className="flex items-center justify-between rounded-xl bg-sunken p-3"><dt className="text-ink-muted">رقم الوصل</dt><dd className="font-mono text-xs">{p?.payment_no ?? 'يُنشأ عند التأكيد'}</dd></div>
            {([['المشترك', (p?.subscriber_name ?? bill?.subscriber_name) ?? '—'], ['رقم الجوزة', bill?.meter_code ?? '—'], ['الفاتورة', (p?.invoice_no ?? bill?.invoice_no) ?? '—'], ['الشهر', bill ? fmtMonth(bill.month) : '—'], ['الأمبيرات', bill ? `${bill.amps} أمبير` : '—'], ['تاريخ الاستلام', fmtDate(date)]] as [string, string][]).map(([k, v]) => (
              <div key={k} className="flex justify-between"><dt className="text-ink-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>))}
            <div className="flex justify-between border-t border-line pt-3 text-base"><dt className="font-bold text-navy">المبلغ</dt><dd className="num font-bold text-navy">{fmtMoney(p?.amount ?? (Number(amt) || 0))}</dd></div>
            {done && <Button variant="outline" className="w-full" onClick={() => window.print()}><Printer className="h-4 w-4" />طباعة الوصل</Button>}
            {done && <p className="flex items-center gap-1.5 text-xs text-success"><CheckCircle2 className="h-4 w-4" />تم حفظ الدفعة في سجل التدقيق</p>}
          </dl>
        </Card>
      </div>
    </>
  );
}
