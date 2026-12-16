import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Receipt } from 'lucide-react';
import { api } from '../api/services';
import type { GenerateBillsResult, Subscriber } from '../api/types';
import { useAsync, errText } from '../hooks/useAsync';
import { Alert, Button, Card, ErrorState, Field, Input, LineBadge, LoadingBlock, Modal, SectionHeader } from '../components/ui';
import { DataTable, type Column } from '../components/DataTable';
import { useGenerator } from '../components/GeneratorContext';
import { useToast } from '../components/Toast';
import { addMonths, currentMonth, fmtMoney, fmtMonth, fmtNum } from '../lib/format';

const pad = (n: number) => String(n).padStart(2, '0');

export default function GenerateBills() {
  const { generator } = useGenerator();
  const toast = useToast();
  const [month, setMonth] = useState(currentMonth());
  const [due, setDue] = useState<string | null>(null);
  const [notify, setNotify] = useState(true);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<GenerateBillsResult | null>(null);

  const pricing = useAsync(() => api.getPricing(), []);
  const subs = useAsync(() => api.getSubscribers({ status: 'active' }), []);
  const issued = useAsync(() => api.getBills({ month }), [month]);
  const price = useMemo(() => [pricing.data?.current, ...(pricing.data?.history ?? [])].find((p) => p?.month === month) ?? null, [pricing.data, month]);

  const dueDefault = `${month}-${pad(Math.min(28, (generator?.billing_day ?? 1) + 9))}`;
  const dueDate = due ?? dueDefault;
  const active = subs.data?.items.filter((s) => s.status === 'active') ?? [];
  const priceOf = (s: Subscriber) => (price ? (s.line_type === 'golden' ? price.golden_price_per_amp : price.regular_price_per_amp) : 0);
  const total = active.reduce((a, s) => a + priceOf(s) * s.amps, 0);
  const alreadyIssued = (issued.data?.total ?? 0) > 0;
  const canIssue = !!price && active.length > 0 && !alreadyIssued && !result;

  async function run() {
    if (busy) return;
    setBusy(true); setErr(null);
    try {
      const r = await api.generateBills({ month, due_date: dueDate, notify_subscribers: notify });
      setResult(r);
      toast.success(`تم إصدار ${r.generated_count} فاتورة بنجاح`);
      issued.reload();
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); setConfirm(false); }
  }

  const cols: Column<Subscriber>[] = [
    { key: 'n', header: 'المشترك', primary: true, cell: (s) => s.full_name },
    { key: 'l', header: 'الخط', cell: (s) => <LineBadge t={s.line_type} /> },
    { key: 'a', header: 'الأمبيرات', cell: (s) => `${s.amps} أمبير` },
    { key: 'p', header: 'سعر الأمبير', cell: (s) => <span className="num">{fmtMoney(priceOf(s))}</span> },
    { key: 't', header: 'المبلغ المستحق', cell: (s) => <span className="num font-semibold">{fmtMoney(priceOf(s) * s.amps)}</span> },
  ];

  if ((pricing.loading && !pricing.data) || (subs.loading && !subs.data)) return <LoadingBlock />;
  if (pricing.error || subs.error) return <Card><ErrorState message={(pricing.error ?? subs.error)!} onRetry={() => { pricing.reload(); subs.reload(); }} /></Card>;

  return (
    <>
      {result && (
        <Alert tone="success" title={`تم إصدار ${fmtNum(result.generated_count)} فاتورة بنجاح لشهر ${fmtMonth(result.month)}`}>
          <p>إجمالي قيمة الفواتير: {fmtMoney(result.total_amount)}.</p>
          <Link to="/owner/bills" className="mt-2 inline-block font-bold underline">عرض الفواتير</Link>
        </Alert>
      )}
      {err && <Alert tone="danger" title="تعذّر إصدار الفواتير">{err}</Alert>}
      {alreadyIssued && !result && <Alert tone="warning" title="تم إصدار فواتير هذا الشهر مسبقاً">لا يمكن إصدارها مرة ثانية لتفادي الفواتير المكررة. يمكنك مراجعتها من <Link to="/owner/bills" className="font-bold underline">إدارة الفواتير</Link>.</Alert>}
      {!price && <Alert tone="warning" title="لا توجد تسعيرة معتمدة لهذا الشهر">اعتمد التسعيرة أولاً من <Link to="/owner/pricing" className="font-bold underline">التسعيرة الشهرية</Link>.</Alert>}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionHeader title="إعدادات دورة الفوترة" />
          <div className="space-y-4 p-5">
            <Field label="شهر الفاتورة"><div className="flex gap-2">
              {[currentMonth(), addMonths(currentMonth(), 1)].map((m) => (
                <button key={m} type="button" onClick={() => { setMonth(m); setDue(null); setResult(null); setErr(null); }}
                  className={`rounded-xl border px-4 py-2 text-sm font-semibold ${m === month ? 'border-navy bg-navy text-white' : 'border-line bg-white text-navy'}`}>{fmtMonth(m)}</button>))}
            </div></Field>
            <Field label="آخر موعد للسداد" required><Input type="date" value={dueDate} onChange={(e) => setDue(e.target.value)} className="max-w-xs" /></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="h-4 w-4 accent-navy" />إرسال إشعار للمشتركين عند الإصدار</label>
          </div>
        </Card>
        <Card className="h-fit">
          <SectionHeader title="ملخص الدفعة قبل الإصدار" />
          <dl className="space-y-3 p-5 text-sm">
            <div className="flex justify-between"><dt className="text-ink-muted">عدد المشتركين المشمولين</dt><dd className="num font-semibold">{fmtNum(active.length)} مشتركاً</dd></div>
            <div className="flex justify-between"><dt className="text-ink-muted">سعر الذهبي / العادي</dt><dd className="num font-semibold">{price ? `${fmtNum(price.golden_price_per_amp)} / ${fmtNum(price.regular_price_per_amp)} د.ع` : '—'}</dd></div>
            <div className="flex justify-between border-t border-line pt-3 text-base"><dt className="font-bold text-navy">إجمالي قيمة الفواتير</dt><dd className="num font-bold text-navy">{fmtMoney(total)}</dd></div>
            <Button variant="accent" className="w-full" disabled={!canIssue} onClick={() => setConfirm(true)}><Receipt className="h-4 w-4" />تأكيد وإصدار {fmtNum(active.length)} فاتورة</Button>
          </dl>
        </Card>
      </div>
      <Card>
        <SectionHeader title="معاينة الفواتير التي سيتم إصدارها" subtitle={`${fmtNum(active.length)} فاتورة — محسوبة من التسعيرة والمشتركين النشطين`} />
        <DataTable columns={cols} rows={price ? active.slice(0, 15) : []} rowKey={(s) => s.id} emptyTitle="لا توجد معاينة" emptyHint="اعتمد التسعيرة وأضف مشتركين نشطين لعرض المعاينة." />
        {price && active.length > 15 && <p className="border-t border-line p-3 text-center text-xs text-ink-muted">عرض أول 15 من {fmtNum(active.length)} فاتورة.</p>}
      </Card>
      <Modal open={confirm} onClose={() => !busy && setConfirm(false)} title="تأكيد إصدار الفواتير">
        <p className="text-sm text-ink-muted">سيتم إصدار <b>{fmtNum(active.length)}</b> فاتورة لشهر <b>{fmtMonth(month)}</b> بإجمالي <b>{fmtMoney(total)}</b>. لا يمكن إصدارها مرة ثانية لنفس الشهر.</p>
        <div className="mt-5 flex justify-end gap-3">
          <Button variant="outline" onClick={() => setConfirm(false)} disabled={busy}>رجوع</Button>
          <Button variant="accent" loading={busy} onClick={run}><CheckCircle2 className="h-4 w-4" />نعم، أصدر الفواتير</Button>
        </div>
      </Modal>
    </>
  );
}
