import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Save, Zap, Plug } from 'lucide-react';
import { api } from '../api/services';
import type { PricingEntry } from '../api/types';
import { useAsync, errText } from '../hooks/useAsync';
import { Alert, Badge, Button, Card, ErrorState, Field, Input, LoadingBlock, SectionHeader, Textarea } from '../components/ui';
import { DataTable, type Column } from '../components/DataTable';
import { useGenerator } from '../components/GeneratorContext';
import { useToast } from '../components/Toast';
import { addMonths, currentMonth, fmtMoney, fmtMonth } from '../lib/format';

const hist: Column<PricingEntry>[] = [
  { key: 'm', header: 'الشهر', primary: true, cell: (p) => fmtMonth(p.month) },
  { key: 'g', header: 'سعر الذهبي', cell: (p) => <span className="num">{fmtMoney(p.golden_price_per_amp)}</span> },
  { key: 'r', header: 'سعر العادي', cell: (p) => <span className="num">{fmtMoney(p.regular_price_per_amp)}</span> },
  { key: 's', header: 'الحالة', cell: (p) => <Badge tone={p.approved ? 'success' : 'warning'}>{p.approved ? 'معتمدة' : 'مسودة'}</Badge> },
];

export default function MonthlyPricing() {
  const { generator } = useGenerator();
  const toast = useToast();
  const [month, setMonth] = useState(currentMonth());
  const pricing = useAsync(() => api.getPricing(), []);
  const subs = useAsync(() => api.getSubscribers({ status: 'active' }), []);
  const existing = useMemo(() => [pricing.data?.current, ...(pricing.data?.history ?? [])].find((p) => p?.month === month) ?? null, [pricing.data, month]);
  const [g, setG] = useState<string | null>(null);
  const [r, setR] = useState<string | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<{ g?: string; r?: string }>({});
  const [saved, setSaved] = useState(false);

  const golden = g ?? (existing ? String(existing.golden_price_per_amp) : '');
  const regular = r ?? (existing ? String(existing.regular_price_per_amp) : '');
  const note = notes ?? existing?.notes ?? '';
  const goldenOn = generator?.golden_line_enabled ?? true;

  const active = subs.data?.items.filter((s) => s.status === 'active') ?? [];
  const gAmps = active.filter((s) => s.line_type === 'golden').reduce((a, s) => a + s.amps, 0);
  const rAmps = active.filter((s) => s.line_type === 'regular').reduce((a, s) => a + s.amps, 0);
  const gEst = gAmps * (Number(golden) || 0);
  const rEst = rAmps * (Number(regular) || 0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const fe: typeof fieldErr = {};
    if (goldenOn && !(Number(golden) > 0)) fe.g = 'أدخل سعراً صحيحاً أكبر من صفر';
    if (!(Number(regular) > 0)) fe.r = 'أدخل سعراً صحيحاً أكبر من صفر';
    setFieldErr(fe);
    if (fe.g || fe.r) return;
    setBusy(true); setErr(null); setSaved(false);
    try {
      await api.savePricing({ month, golden_price_per_amp: goldenOn ? Number(golden) : 0, regular_price_per_amp: Number(regular), notes: note });
      setSaved(true);
      toast.success(`تم حفظ تسعيرة ${fmtMonth(month)} بنجاح`);
      pricing.reload();
    } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  }
  const pastHistory = (pricing.data?.history ?? []).filter((p) => p.month !== month);

  if (pricing.loading && !pricing.data) return <LoadingBlock />;
  if (pricing.error) return <Card><ErrorState message={pricing.error} onRetry={pricing.reload} /></Card>;

  return (
    <>
      {saved && <Alert tone="success" title={`تم حفظ تسعيرة ${fmtMonth(month)} بنجاح`}><Link to="/owner/bills/generate" className="font-bold underline">الانتقال لإصدار الفواتير</Link></Alert>}
      {err && <Alert tone="danger" title="تعذّر حفظ التسعيرة">{err}</Alert>}
      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={submit} noValidate className="lg:col-span-2">
          <Card>
            <SectionHeader title="إعداد تسعيرة الشهر" subtitle="سعر الأمبير الواحد بالدينار العراقي" />
            <div className="space-y-4 p-5">
              <Field label="الشهر"><div className="flex items-center gap-2">
                {[currentMonth(), addMonths(currentMonth(), 1)].map((m) => (
                  <button key={m} type="button" onClick={() => { setMonth(m); setG(null); setR(null); setNotes(null); setSaved(false); }}
                    className={`rounded-xl border px-4 py-2 text-sm font-semibold ${m === month ? 'border-navy bg-navy text-white' : 'border-line bg-white text-navy'}`}>{fmtMonth(m)}</button>))}
              </div></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="سعر الأمبير الذهبي (د.ع)" required={goldenOn} error={fieldErr.g} hint={goldenOn ? `تشغيل 24 ساعة — يشمل ${active.filter((s) => s.line_type === 'golden').length} مشتركاً` : 'الخط الذهبي غير مفعّل لهذه المولدة'}>
                  <Input type="number" min="0" disabled={!goldenOn} value={goldenOn ? golden : ''} invalid={!!fieldErr.g} onChange={(e) => setG(e.target.value)} placeholder="15000" />
                </Field>
                <Field label="سعر الأمبير العادي (د.ع)" required error={fieldErr.r} hint={`التشغيل الاعتيادي — يشمل ${active.filter((s) => s.line_type === 'regular').length} مشتركاً`}>
                  <Input type="number" min="0" value={regular} invalid={!!fieldErr.r} onChange={(e) => setR(e.target.value)} placeholder="10000" />
                </Field>
              </div>
              <Field label="ملاحظات التسعيرة (تظهر في الفاتورة)"><Textarea rows={3} value={note} onChange={(e) => setNotes(e.target.value)} /></Field>
              {existing && <p className="text-xs text-ink-muted">توجد تسعيرة معتمدة لهذا الشهر؛ الحفظ سيحدّثها (إن لم تكن الفواتير قد صدرت).</p>}
              <Button type="submit" variant="accent" loading={busy}><Save className="h-4 w-4" />اعتماد وحفظ التسعيرة</Button>
            </div>
          </Card>
        </form>
        <Card className="h-fit">
          <SectionHeader title="تقدير الفوترة المتوقع" />
          {subs.loading && !subs.data ? <LoadingBlock /> : (
            <dl className="space-y-3 p-5 text-sm">
              {goldenOn && <div className="flex justify-between"><dt className="flex items-center gap-1.5 text-ink-muted"><Zap className="h-4 w-4 text-accent" />الخط الذهبي ({gAmps} أمبير)</dt><dd className="num font-semibold">{fmtMoney(gEst)}</dd></div>}
              <div className="flex justify-between"><dt className="flex items-center gap-1.5 text-ink-muted"><Plug className="h-4 w-4 text-navy" />الخط العادي ({rAmps} أمبير)</dt><dd className="num font-semibold">{fmtMoney(rEst)}</dd></div>
              <div className="flex justify-between border-t border-line pt-3 text-base"><dt className="font-bold text-navy">الإجمالي المتوقع</dt><dd className="num font-bold text-navy">{fmtMoney(gEst + rEst)}</dd></div>
              <p className="text-xs text-ink-muted">تقدير محسوب من المشتركين النشطين المسجلين فعلاً. المبلغ النهائي يحسبه الخادم عند الإصدار.</p>
            </dl>
          )}
        </Card>
      </div>
      <Card>
        <SectionHeader title="سجل التسعيرات السابقة" />
        <DataTable columns={hist} rows={pastHistory} rowKey={(p) => p.month} emptyTitle="لا يوجد سجل تسعيرات سابق" />
      </Card>
    </>
  );
}
