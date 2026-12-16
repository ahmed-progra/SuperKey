import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Search, Upload, Banknote } from 'lucide-react';
import { api } from '../api/services';
import type { LineType, Subscriber, SubscriberStatus } from '../api/types';
import { useAsync, useDebounced, errText } from '../hooks/useAsync';
import { Alert, Button, Card, Field, Input, LineBadge, Modal, Select, StatCard, SubBadge } from '../components/ui';
import { DataTable, type Column } from '../components/DataTable';
import { useToast } from '../components/Toast';
import { fmtNum } from '../lib/format';
import { cleanPhone, isValidPhone } from '../lib/validation';
import { Users, Zap, Gauge } from 'lucide-react';

type F = { full_name: string; phone: string; meter_code: string; amps: string; line_type: LineType; status: SubscriberStatus };
const blank: F = { full_name: '', phone: '', meter_code: '', amps: '', line_type: 'regular', status: 'active' };

function SubscriberForm({ initial, editing, onDone, onCancel }: { initial: F; editing: Subscriber | null; onDone: () => void; onCancel: () => void }) {
  const toast = useToast();
  const [f, setF] = useState<F>(initial);
  const [err, setErr] = useState<Partial<Record<keyof F, string>>>({});
  const [apiErr, setApiErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof F>(k: K, v: F[K]) => setF((x) => ({ ...x, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const v: typeof err = {};
    if (!f.full_name.trim()) v.full_name = 'الاسم مطلوب';
    if (!isValidPhone(f.phone)) v.phone = 'رقم الهاتف يجب أن يبدأ بـ 07 ويتكون من 11 رقماً';
    if (!f.meter_code.trim()) v.meter_code = 'رقم الجوزة مطلوب';
    const amps = Number(f.amps);
    if (!Number.isInteger(amps) || amps <= 0) v.amps = 'أدخل عدد أمبيرات صحيح';
    setErr(v);
    if (Object.keys(v).length) return;
    const body = { full_name: f.full_name.trim(), phone: cleanPhone(f.phone), meter_code: f.meter_code.trim(), amps, line_type: f.line_type, status: f.status };
    setBusy(true);
    setApiErr(null);
    try {
      if (editing) await api.updateSubscriber(editing.id, body);
      else await api.createSubscriber(body);
      toast.success(editing ? 'تم تحديث بيانات المشترك' : 'تمت إضافة المشترك بنجاح');
      onDone();
    } catch (er) { setApiErr(errText(er)); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {apiErr && <Alert tone="danger">{apiErr}</Alert>}
      <Field label="الاسم الكامل" required error={err.full_name}><Input value={f.full_name} invalid={!!err.full_name} onChange={(e) => set('full_name', e.target.value)} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="رقم الهاتف" required error={err.phone}><Input dir="ltr" className="text-end" inputMode="tel" value={f.phone} invalid={!!err.phone} onChange={(e) => set('phone', e.target.value)} placeholder="07701234567" /></Field>
        <Field label="رقم الجوزة" required error={err.meter_code}><Input dir="ltr" className="text-end" value={f.meter_code} invalid={!!err.meter_code} onChange={(e) => set('meter_code', e.target.value)} placeholder="B-104" /></Field>
        <Field label="عدد الأمبيرات" required error={err.amps}><Input type="number" min="1" value={f.amps} invalid={!!err.amps} onChange={(e) => set('amps', e.target.value)} /></Field>
        <Field label="نوع الخط"><Select value={f.line_type} onChange={(e) => set('line_type', e.target.value as LineType)}><option value="golden">ذهبي</option><option value="regular">عادي</option></Select></Field>
      </div>
      {editing && <Field label="الحالة"><Select value={f.status} onChange={(e) => set('status', e.target.value as SubscriberStatus)}><option value="active">نشط</option><option value="suspended">موقوف مؤقتاً</option></Select></Field>}
      <div className="flex justify-end gap-3 pt-2">
        <Button variant="outline" onClick={onCancel}>إلغاء</Button>
        <Button type="submit" variant="accent" loading={busy}>حفظ المشترك</Button>
      </div>
    </form>
  );
}

export default function SubscribersManagement() {
  const [search, setSearch] = useState('');
  const [line, setLine] = useState('');
  const [status, setStatus] = useState('');
  const q = useDebounced(search);
  const { data, loading, error, reload } = useAsync(() => api.getSubscribers({ search: q, line_type: line as LineType | '', status: status as SubscriberStatus | '' }), [q, line, status]);
  const [modal, setModal] = useState<{ open: boolean; editing: Subscriber | null }>({ open: false, editing: null });

  const cols: Column<Subscriber>[] = [
    { key: 'code', header: 'رقم الجوزة', cell: (s) => <span className="font-mono text-xs">{s.meter_code}</span> },
    { key: 'name', header: 'اسم المشترك', primary: true, cell: (s) => s.full_name },
    { key: 'ph', header: 'رقم الهاتف', cell: (s) => <span dir="ltr" className="num">{s.phone}</span> },
    { key: 'ln', header: 'نوع الخط', cell: (s) => <LineBadge t={s.line_type} /> },
    { key: 'am', header: 'الأمبيرات', cell: (s) => `${s.amps} أمبير` },
    { key: 'st', header: 'الحالة', cell: (s) => <SubBadge s={s.status} /> },
    { key: 'ac', header: 'إجراءات', cell: (s) => (
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => setModal({ open: true, editing: s })} aria-label={`تعديل ${s.full_name}`}><Pencil className="h-3.5 w-3.5" />تعديل</Button>
        <Link to={`/owner/payments/cash?subscriber=${s.id}`}><Button size="sm" variant="ghost"><Banknote className="h-3.5 w-3.5" />دفع نقدي</Button></Link>
      </div>) },
  ];
  const close = () => setModal({ open: false, editing: null });
  const e = modal.editing;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={<Users className="h-5 w-5" />} label="إجمالي المشتركين" value={fmtNum(data?.total ?? 0)} />
        <StatCard tone="gold" icon={<Zap className="h-5 w-5" />} label="مشتركو الخط الذهبي" value={fmtNum(data?.golden_count ?? 0)} />
        <StatCard icon={<Gauge className="h-5 w-5" />} label="إجمالي الأمبيرات" value={`${fmtNum(data?.total_amps ?? 0)} أمبير`} />
      </div>
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <Input className="ps-9" aria-label="بحث" placeholder="بحث بالاسم أو الهاتف أو رقم الجوزة" value={search} onChange={(x) => setSearch(x.target.value)} />
          </div>
          <Select aria-label="نوع الخط" className="w-auto" value={line} onChange={(x) => setLine(x.target.value)}><option value="">جميع الخطوط</option><option value="golden">الخط الذهبي</option><option value="regular">الخط العادي</option></Select>
          <Select aria-label="الحالة" className="w-auto" value={status} onChange={(x) => setStatus(x.target.value)}><option value="">جميع الحالات</option><option value="active">نشط</option><option value="suspended">موقوف مؤقتاً</option></Select>
          <Link to="/owner/import"><Button variant="outline"><Upload className="h-4 w-4" />استيراد إكسل</Button></Link>
          <Button variant="accent" onClick={() => setModal({ open: true, editing: null })}><Plus className="h-4 w-4" />إضافة مشترك جديد</Button>
        </div>
        <DataTable columns={cols} rows={data?.items ?? null} rowKey={(s) => s.id} loading={loading} error={error} onRetry={reload} emptyTitle="لا يوجد مشتركون مطابقون" emptyHint="أضف مشتركاً جديداً أو استورد قائمة من ملف إكسل." />
      </Card>
      <Modal open={modal.open} onClose={close} title={e ? 'تعديل بيانات المشترك' : 'إضافة مشترك جديد'}>
        <SubscriberForm key={e?.id ?? 'new'} editing={e} onCancel={close} onDone={() => { close(); reload(); }}
          initial={e ? { full_name: e.full_name, phone: e.phone, meter_code: e.meter_code, amps: String(e.amps), line_type: e.line_type, status: e.status } : blank} />
      </Modal>
    </>
  );
}
