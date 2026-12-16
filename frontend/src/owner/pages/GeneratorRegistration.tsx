import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Zap } from 'lucide-react';
import { api } from '../api/services';
import type { Generator, GeneratorCreate } from '../api/types';
import { Alert, Button, Card, Field, Input, Select, SectionHeader, Toggle } from '../components/ui';
import { useGenerator } from '../components/GeneratorContext';
import { useToast } from '../components/Toast';
import { errText } from '../hooks/useAsync';
import { cleanPhone, isValidPhone } from '../lib/validation';

const GOVS = ['بغداد', 'البصرة', 'نينوى', 'أربيل', 'السليمانية', 'دهوك', 'كركوك', 'الأنبار', 'ديالى', 'صلاح الدين', 'بابل', 'كربلاء المقدسة', 'النجف الأشرف', 'واسط', 'ذي قار', 'ميسان', 'المثنى', 'القادسية'];
type Form = { name: string; code: string; governorate: string; area: string; capacity_kva: string; max_amps: string; billing_day: string; golden_line_enabled: boolean; electronic_payments_enabled: boolean; owner_name: string; owner_phone: string };
const EMPTY: Form = { name: '', code: '', governorate: 'بغداد', area: '', capacity_kva: '', max_amps: '', billing_day: '1', golden_line_enabled: true, electronic_payments_enabled: true, owner_name: '', owner_phone: '' };

function validate(f: Form) {
  const e: Partial<Record<keyof Form, string>> = {};
  if (!f.name.trim()) e.name = 'يرجى إدخال اسم المولدة';
  if (!f.code.trim()) e.code = 'يرجى إدخال رقم التعريف';
  if (!f.area.trim()) e.area = 'يرجى إدخال المنطقة / المحلة';
  const kva = Number(f.capacity_kva);
  if (!f.capacity_kva || !(kva > 0)) e.capacity_kva = 'أدخل قدرة صحيحة أكبر من صفر';
  if (f.max_amps && !(Number(f.max_amps) > 0)) e.max_amps = 'قيمة غير صحيحة';
  if (!f.owner_name.trim()) e.owner_name = 'يرجى إدخال اسم المالك';
  if (!isValidPhone(f.owner_phone)) e.owner_phone = 'رقم الهاتف يجب أن يبدأ بـ 07 ويتكون من 11 رقماً';
  return e;
}

export default function GeneratorRegistration() {
  const { generator, setGenerator, refreshUnread } = useGenerator();
  const toast = useToast();
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<ReturnType<typeof validate>>({});
  const [busy, setBusy] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [created, setCreated] = useState<Generator | null>(null);
  const [showForm, setShowForm] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    if (busy) return;
    const e = validate(form);
    setErrors(e);
    if (Object.keys(e).length) return;
    const body: GeneratorCreate = {
      name: form.name.trim(), code: form.code.trim(), governorate: form.governorate, area: form.area.trim(),
      capacity_kva: Number(form.capacity_kva), max_amps: form.max_amps ? Number(form.max_amps) : null,
      billing_day: Number(form.billing_day), golden_line_enabled: form.golden_line_enabled,
      electronic_payments_enabled: form.electronic_payments_enabled, owner_name: form.owner_name.trim(), owner_phone: cleanPhone(form.owner_phone),
    };
    setBusy(true);
    setApiError(null);
    try {
      const g = await api.createGenerator(body);
      setGenerator(g);
      setCreated(g);
      refreshUnread();
      toast.success('تم تسجيل المولدة بنجاح');
    } catch (err) {
      setApiError(errText(err));
    } finally {
      setBusy(false);
    }
  }

  if (created) {
    return (
      <Card className="mx-auto max-w-xl p-8 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success-container text-success"><CheckCircle2 className="h-8 w-8" /></span>
        <h2 className="mt-4 text-xl font-bold text-navy">تم تسجيل المولدة بنجاح</h2>
        <p className="mt-1 text-sm text-ink-muted">{created.name} — {created.area}. يمكنك الآن استيراد قائمة المشتركين أو تحديد التسعيرة الشهرية.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/owner"><Button>الانتقال للوحة التحكم</Button></Link>
          <Link to="/owner/import"><Button variant="outline">استيراد المشتركين</Button></Link>
        </div>
      </Card>
    );
  }

  if (generator && !showForm) {
    const rows: [string, string][] = [['اسم المولدة', generator.name], ['رقم التعريف', generator.code], ['الموقع', `${generator.governorate} — ${generator.area}`], ['القدرة الكلية', `${generator.capacity_kva} KVA`], ['يوم استحقاق الفاتورة', `اليوم ${generator.billing_day} من كل شهر`], ['المالك', `${generator.owner_name} — ${generator.owner_phone}`]];
    return (
      <Card>
        <SectionHeader title="المولدة المسجلة" subtitle="بيانات المولدة المرتبطة بحسابك" action={<Button variant="outline" onClick={() => setShowForm(true)}>تسجيل مولدة جديدة</Button>} />
        <dl className="grid gap-4 p-5 sm:grid-cols-2">
          {rows.map(([k, v]) => <div key={k}><dt className="text-xs text-ink-muted">{k}</dt><dd className="mt-0.5 font-semibold text-navy">{v}</dd></div>)}
        </dl>
      </Card>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-2xl bg-navy p-6 text-white">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-on"><Zap className="h-3.5 w-3.5" fill="currentColor" />الخطوة الأولى — تفعيل الحساب التشغيلي</span>
        <h2 className="mt-3 text-2xl font-bold">أضف مولدتك الأهلية إلى شبكة أمبيري</h2>
        <p className="mt-2 text-sm text-navy-soft">سجّل تفاصيل المولدة والقدرة الكهربائية ومنطقة التغذية لتفعيل إدارة المشتركين وإصدار الفواتير والتحصيل الرقمي والنقدي.</p>
      </div>
      {apiError && <Alert tone="danger" title="تعذّر تسجيل المولدة">{apiError}</Alert>}
      <Card>
        <SectionHeader title="1. المعلومات الأساسية للمولدة" subtitle="الحقول المميزة بـ * مطلوبة" />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="اسم المولدة" required error={errors.name}><Input value={form.name} invalid={!!errors.name} onChange={(e) => set('name', e.target.value)} placeholder="مولدة النور الأهلية" /></Field>
          <Field label="رقم التعريف / الرمز" required error={errors.code}><Input dir="ltr" className="text-end" value={form.code} invalid={!!errors.code} onChange={(e) => set('code', e.target.value)} placeholder="GEN-0142" /></Field>
          <Field label="المحافظة" required><Select value={form.governorate} onChange={(e) => set('governorate', e.target.value)}>{GOVS.map((g) => <option key={g}>{g}</option>)}</Select></Field>
          <Field label="المنطقة / المحلة" required error={errors.area}><Input value={form.area} invalid={!!errors.area} onChange={(e) => set('area', e.target.value)} placeholder="المنصور" /></Field>
        </div>
      </Card>
      <Card>
        <SectionHeader title="2. المواصفات الفنية ونظام الاشتراك" />
        <div className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="القدرة الكلية (KVA)" required error={errors.capacity_kva}><Input type="number" min="0" inputMode="decimal" value={form.capacity_kva} invalid={!!errors.capacity_kva} onChange={(e) => set('capacity_kva', e.target.value)} placeholder="500" /></Field>
            <Field label="الحد الأقصى للأمبيرات" error={errors.max_amps}><Input type="number" min="0" value={form.max_amps} invalid={!!errors.max_amps} onChange={(e) => set('max_amps', e.target.value)} placeholder="اختياري" /></Field>
            <Field label="يوم استحقاق الفاتورة"><Select value={form.billing_day} onChange={(e) => set('billing_day', e.target.value)}>{[1, 5, 10, 15].map((d) => <option key={d} value={d}>اليوم {d} من كل شهر</option>)}</Select></Field>
          </div>
          <Toggle checked={form.golden_line_enabled} onChange={(v) => set('golden_line_enabled', v)} label="دعم الخط الذهبي (24 ساعة)" description="تفعيل تسعيرة مخصصة لمشتركي الخط الذهبي بالإضافة للخط العادي." />
          <Toggle checked={form.electronic_payments_enabled} onChange={(v) => set('electronic_payments_enabled', v)} label="تفعيل الدفع الإلكتروني" description="استلام المدفوعات عبر زين كاش أو البطاقة المصرفية إضافة إلى التحصيل النقدي اليدوي." />
        </div>
      </Card>
      <Card>
        <SectionHeader title="3. بيانات المسؤول والتواصل" />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="اسم المالك / المدير" required error={errors.owner_name}><Input value={form.owner_name} invalid={!!errors.owner_name} onChange={(e) => set('owner_name', e.target.value)} /></Field>
          <Field label="رقم هاتف الجباية" required error={errors.owner_phone}><Input dir="ltr" className="text-end" inputMode="tel" value={form.owner_phone} invalid={!!errors.owner_phone} onChange={(e) => set('owner_phone', e.target.value)} placeholder="07701234567" /></Field>
        </div>
      </Card>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="accent" loading={busy}>{busy ? 'جارٍ الحفظ…' : 'حفظ وتسجيل المولدة'}</Button>
        {generator && <Button variant="outline" onClick={() => setShowForm(false)}>إلغاء</Button>}
      </div>
    </form>
  );
}
