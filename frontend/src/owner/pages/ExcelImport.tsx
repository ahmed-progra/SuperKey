import { useRef, useState, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { CheckCircle2, Download, FileSpreadsheet, FolderOpen, XCircle, Copy } from 'lucide-react';
import { api } from '../api/services';
import type { ImportResult, ImportRowInput, LineType } from '../api/types';
import { Alert, Badge, Button, Card, ErrorState, SectionHeader, StatCard } from '../components/ui';
import { useToast } from '../components/Toast';
import { errText } from '../hooks/useAsync';
import { cleanPhone, isValidPhone } from '../lib/validation';
import { normDigits } from '../lib/format';

/** Accepted column headers (Arabic or English). */
const HEADERS: Record<keyof ImportRowInput, string[]> = {
  full_name: ['الاسم', 'اسم المشترك', 'الاسم الكامل', 'name', 'full_name'],
  phone: ['الهاتف', 'رقم الهاتف', 'phone'],
  meter_code: ['رقم الجوزة', 'الجوزة', 'meter_code', 'meter'],
  amps: ['الأمبيرات', 'الامبيرات', 'عدد الأمبيرات', 'amps'],
  line_type: ['نوع الخط', 'الخط', 'line_type', 'line'],
};
const TEMPLATE_HEADERS = ['الاسم', 'الهاتف', 'رقم الجوزة', 'الأمبيرات', 'نوع الخط'];

type RowState = 'valid' | 'error' | 'duplicate';
interface Parsed { row: number; data: ImportRowInput; raw: { amps: string; line: string }; state: RowState; message: string }

function findKey(keys: string[], field: keyof ImportRowInput) {
  return keys.find((k) => HEADERS[field].some((h) => h.toLowerCase() === k.trim().toLowerCase()));
}

function parseSheet(rows: Record<string, unknown>[], existing: Set<string>): Parsed[] {
  const keys = rows.length ? Object.keys(rows[0]) : [];
  const col = { full_name: findKey(keys, 'full_name'), phone: findKey(keys, 'phone'), meter_code: findKey(keys, 'meter_code'), amps: findKey(keys, 'amps'), line_type: findKey(keys, 'line_type') };
  const seen = new Set<string>();
  return rows.map((r, i) => {
    const get = (k?: string) => (k ? String(r[k] ?? '').trim() : '');
    const name = get(col.full_name);
    const phoneRaw = get(col.phone);
    // Excel often drops the leading 0 of phone numbers stored as numbers
    let phone = cleanPhone(phoneRaw);
    if (/^7\d{9}$/.test(phone)) phone = '0' + phone;
    const meter = get(col.meter_code);
    const ampsRaw = normDigits(get(col.amps));
    const lineRaw = get(col.line_type);
    const lt: LineType = /ذهب|golden/i.test(lineRaw) ? 'golden' : 'regular';
    const amps = Number(ampsRaw);
    const problems: string[] = [];
    if (!name) problems.push('الاسم مفقود');
    if (!phone || !isValidPhone(phone)) problems.push('رقم الهاتف غير صحيح أو غير مكتمل');
    if (!meter) problems.push('رقم الجوزة مفقود');
    if (!ampsRaw || !Number.isInteger(amps) || amps <= 0) problems.push('عدد الأمبيرات غير صحيح');
    if (lineRaw && !/ذهب|golden|عاد|regular|normal/i.test(lineRaw)) problems.push('نوع الخط غير معروف');
    let state: RowState = problems.length ? 'error' : 'valid';
    let message = problems.length ? `خطأ: ${problems.join('، ')}` : 'صالح';
    if (state === 'valid') {
      const k = meter.toLowerCase();
      if (existing.has(k)) { state = 'duplicate'; message = 'مكرر: رقم الجوزة موجود مسبقاً في النظام'; }
      else if (seen.has(k)) { state = 'duplicate'; message = 'مكرر: رقم الجوزة مكرر داخل الملف'; }
      else seen.add(k);
    }
    return { row: i + 2, data: { full_name: name, phone, meter_code: meter, amps: Number.isFinite(amps) ? amps : 0, line_type: lt }, raw: { amps: ampsRaw, line: lineRaw }, state, message };
  });
}

function downloadTemplate() {
  const ws = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS, ['حسين علي كريم', '07701234567', 'B-104', 10, 'ذهبي'], ['سارة محمود', '07809876543', 'B-105', 5, 'عادي']]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'المشتركون');
  XLSX.writeFile(wb, 'amperi_subscribers_template.xlsx');
}

export default function ExcelImport() {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<Parsed[] | null>(null);
  const [parseErr, setParseErr] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [importErr, setImportErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  async function handleFile(f: File | undefined) {
    if (!f) return;
    setResult(null); setImportErr(null); setParseErr(null); setRows(null); setFile(f);
    if (!/\.(xlsx|xls|csv)$/i.test(f.name)) { setParseErr('نوع الملف غير مدعوم. استخدم ملف .xlsx أو .xls أو .csv'); return; }
    if (f.size > 5 * 1024 * 1024) { setParseErr('حجم الملف كبير جداً (الحد الأقصى 5 ميغابايت)'); return; }
    setReading(true);
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: false });
      if (!json.length) { setParseErr('الملف فارغ أو لا يحتوي على صفوف بيانات.'); return; }
      const keys = Object.keys(json[0]);
      const missing = (['full_name', 'phone', 'meter_code', 'amps'] as const).filter((k) => !findKey(keys, k));
      if (missing.length) { setParseErr(`أعمدة مطلوبة غير موجودة. يجب أن يحتوي الملف على: ${TEMPLATE_HEADERS.slice(0, 4).join('، ')} (ونوع الخط اختياري). حمّل القالب للمساعدة.`); return; }
      // existing meter codes for duplicate detection
      const existing = new Set((await api.getSubscribers()).items.map((s) => s.meter_code.toLowerCase()));
      setRows(parseSheet(json, existing));
    } catch (e) {
      setParseErr(`تعذّرت قراءة الملف: ${errText(e)}`);
    } finally { setReading(false); }
  }

  const valid = rows?.filter((r) => r.state === 'valid') ?? [];
  const errors = rows?.filter((r) => r.state === 'error').length ?? 0;
  const dups = rows?.filter((r) => r.state === 'duplicate').length ?? 0;

  async function doImport() {
    if (!file || !valid.length || busy) return;
    setBusy(true); setImportErr(null);
    try {
      const r = await api.importSubscribers(file, valid.map((v) => v.data));
      setResult(r); setRows(null); setFile(null);
      toast.success(`تم استيراد ${r.imported_count} مشتركاً بنجاح`);
    } catch (e) { setImportErr(errText(e)); } finally { setBusy(false); }
  }
  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); handleFile(e.dataTransfer.files[0]); };

  return (
    <>
      {result && (
        <Alert tone="success" title={`تم استيراد ${result.imported_count} مشتركاً بنجاح`}>
          {result.skipped_count > 0 && <p>تم تخطي {result.skipped_count} صف: {result.errors.map((e) => `الصف ${e.row} (${e.message})`).join('، ')}.</p>}
          <Link to="/owner/subscribers" className="mt-2 inline-block font-bold underline">عرض المشتركين</Link>
        </Alert>
      )}
      <Card
        className={`border-2 border-dashed p-8 text-center transition ${drag ? 'border-accent bg-accent-soft' : ''}`}
      >
        <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop}>
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-navy-soft text-navy"><FileSpreadsheet className="h-7 w-7" /></span>
          <h2 className="mt-3 text-lg font-bold text-navy">{file ? file.name : 'ارفع ملف إكسل لقائمة المشتركين'}</h2>
          <p className="mt-1 text-sm text-ink-muted">اسحب الملف هنا أو اخترْه. ستظهر معاينة وفحص للصفوف قبل الاستيراد، ولن يُحفظ شيء حتى تؤكد.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <input ref={input} type="file" accept=".xlsx,.xls,.csv" className="hidden" aria-label="اختيار ملف إكسل" data-testid="file-input" onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }} />
            <Button variant="primary" onClick={() => input.current?.click()} loading={reading}><FolderOpen className="h-4 w-4" />{file ? 'اختيار ملف آخر' : 'اختيار ملف'}</Button>
            <Button variant="outline" onClick={downloadTemplate}><Download className="h-4 w-4" />تحميل القالب</Button>
          </div>
        </div>
      </Card>
      {parseErr && <Card><ErrorState message={parseErr} /></Card>}
      {importErr && <Alert tone="danger" title="فشل الاستيراد">{importErr}</Alert>}
      {rows && (
        <>
          <div className="grid gap-4 sm:grid-cols-4">
            <StatCard icon={<FileSpreadsheet className="h-5 w-5" />} label="إجمالي الصفوف المقروءة" value={String(rows.length)} />
            <StatCard tone="success" icon={<CheckCircle2 className="h-5 w-5" />} label="صفوف صالحة للاستيراد" value={String(valid.length)} />
            <StatCard tone="danger" icon={<XCircle className="h-5 w-5" />} label="صفوف تحتوي على أخطاء" value={String(errors)} />
            <StatCard tone="warning" icon={<Copy className="h-5 w-5" />} label="صفوف مكررة" value={String(dups)} />
          </div>
          <Card>
            <SectionHeader title="معاينة الصفوف والتحقق من الصحة" subtitle="يتم فحص رقم الهاتف وتكرار رقم الجوزة تلقائياً" action={
              <Button variant="accent" onClick={doImport} loading={busy} disabled={!valid.length}><CheckCircle2 className="h-4 w-4" />استيراد الصفوف الصالحة ({valid.length})</Button>} />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead><tr className="border-b border-line bg-sunken/60 text-xs text-ink-muted">{['الصف', 'الاسم', 'الهاتف', 'رقم الجوزة', 'الأمبيرات', 'الخط', 'نتيجة التحقق'].map((h) => <th key={h} className="px-4 py-3 text-start font-semibold">{h}</th>)}</tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.row} data-state={r.state} className={`border-b border-line/70 ${r.state === 'error' ? 'bg-danger-container/40' : r.state === 'duplicate' ? 'bg-warning-container/40' : ''}`}>
                      <td className="num px-4 py-3">{r.row}</td>
                      <td className="px-4 py-3">{r.data.full_name || '—'}</td>
                      <td className="num px-4 py-3" dir="ltr">{r.data.phone || '—'}</td>
                      <td className="px-4 py-3 font-mono text-xs">{r.data.meter_code || '—'}</td>
                      <td className="px-4 py-3">{r.raw.amps || '—'}</td>
                      <td className="px-4 py-3">{r.data.line_type === 'golden' ? 'ذهبي' : 'عادي'}</td>
                      <td className="px-4 py-3"><Badge tone={r.state === 'valid' ? 'success' : r.state === 'error' ? 'danger' : 'warning'}>{r.message}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </>
  );
}
