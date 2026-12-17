import { useRef, useState, type DragEvent } from 'react'
import { ApiError, ownerApi, type ImportResult } from '../../api'
import { CSV_TEMPLATE, parseSubscribersCsv, type CsvRow } from '../../shared/csv'
import { importMessage } from '../../shared/count'
import { errorMessage, lineLabel } from '../../shared/format'
import { DownloadIcon, UploadIcon } from '../../shared/icons'
import { Banner, Button, Card, Header, Ltr, Pill, Sheet } from '../../shared/ui'
import { ListCard, StatStrip } from '../components/parts'

type Checked = CsvRow & { state: 'valid' | 'error' | 'duplicate'; message: string }
const STATE = {
  valid: ['صالح', 'bg-paid-bg text-paid'],
  error: ['خطأ', 'bg-overdue-bg text-overdue'],
  duplicate: ['مكرر', 'bg-unpaid-bg text-unpaid'],
} as const

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: 'amperi-subscribers.csv' })
  a.click()
  URL.revokeObjectURL(url)
}

export default function Import() {
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const revision = useRef(0)
  const submitting = useRef(false)
  const [preview, setPreview] = useState<{ file: File; id: number; rows: Checked[] } | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [page, setPage] = useState(0)
  const rows = preview?.rows
  const pageSize = 50
  const [fileError, setFileError] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [importError, setImportError] = useState<string | null>(null)

  async function pick(f: File | undefined) {
    if (!f || submitting.current) return
    const id = ++revision.current
    setConfirm(false); setPage(0); setPreview(null); setReading(false)
    setFile(f); setResult(null); setFileError(null); setImportError(null)
    if (/\.xlsx?$/i.test(f.name)) return setFileError('احفظ ملف Excel بصيغة CSV: ملف ← حفظ باسم ← CSV UTF-8، ثم ارفعه هنا.')
    if (!/\.csv$/i.test(f.name)) return setFileError('نوع الملف غير مدعوم. ارفع ملف CSV.')
    if (f.size > 5 * 1024 * 1024) return setFileError('حجم الملف كبير جداً (الحد الأقصى 5 ميغابايت).')
    setReading(true)
    try {
      let parsed
      try {
        parsed = parseSubscribersCsv(await f.text())
      } catch {
        if (id === revision.current) setFileError('تعذّرت قراءة الملف.')
        return
      }
      if (id !== revision.current) return
      if (!parsed.ok) return setFileError(parsed.error)
      // Preview only: the server re-validates and is the one that decides.
      const known = new Set((await ownerApi.getSubscribers()).map((s) => s.phone))
      if (id !== revision.current) return
      const seen = new Set<string>()
      const checked = parsed.rows.map((r): Checked => {
        if (r.problems.length) return { ...r, state: 'error', message: r.problems.join('، ') }
        if (known.has(r.phone)) return { ...r, state: 'duplicate', message: 'رقم الهاتف مسجّل مسبقاً' }
        if (seen.has(r.phone)) return { ...r, state: 'duplicate', message: 'رقم الهاتف مكرر داخل الملف' }
        seen.add(r.phone)
        return { ...r, state: 'valid', message: '' }
      })
      setPreview({ file: f, id, rows: checked })
    } catch (e) {
      if (id !== revision.current) return
      const fallback = e instanceof ApiError && (e.status === 0 || e.status >= 500)
        ? 'تعذّر الاتصال بالخادم لمعاينة الملف. تحقّق من الاتصال وحاول مرة أخرى.'
        : 'تعذّر التحقق من بيانات المشتركين. حاول مرة أخرى.'
      setFileError(errorMessage(e, fallback))
    } finally {
      if (id === revision.current) setReading(false)
    }
  }

  const valid = rows?.filter((r) => r.state === 'valid').length ?? 0
  const canSubmit = preview && preview.file === file && !reading && !busy && valid > 0 && !fileError

  async function run() {
    if (!canSubmit || !preview || preview.id !== revision.current || submitting.current) return
    submitting.current = true
    setBusy(true); setImportError(null)
    try {
      const outcome = await ownerApi.importSubscribers(preview.file)
      if (outcome.imported + outcome.skipped !== preview.rows.length) {
        throw new ApiError('SERVER_ERROR', 'تعذّر تأكيد عدد الصفوف.', 200)
      }
      setResult(outcome)
      setFile(null)
    } catch (e) {
      const uncertain = 'تعذّر تأكيد نتيجة الاستيراد. تحقّق من قائمة المشتركين قبل إعادة المحاولة.'
      setImportError(e instanceof ApiError && e.status >= 400 && e.status < 500 ? errorMessage(e, uncertain) : uncertain)
    } finally {
      setPreview(null); setConfirm(false); setBusy(false)
      submitting.current = false
    }
  }

  const onDrop = (e: DragEvent) => { e.preventDefault(); pick(e.dataTransfer.files[0]) }
  return (
    <>
      <Header title="استيراد المشتركين" backTo="/owner/subscribers" />
      <div className="flex flex-col gap-4 px-5 pb-8">
        {result && (
          <Banner tone={result.imported ? 'paid' : 'unpaid'}>
            {importMessage(result.imported, result.skipped)}.
            {result.errors.length > 0 && <span className="mt-1 block text-xs">{result.errors.slice(0, 5).map((e) => `الصف ${e.row}: ${e.message}`).join(' · ')}</span>}
          </Banner>
        )}

        <Card className="flex flex-col items-center gap-3 p-5 text-center">
          <div onDragOver={(e) => e.preventDefault()} onDrop={onDrop} className="flex flex-col items-center gap-3">
            <span className="grid size-14 place-items-center rounded-full bg-primary-50 text-primary"><UploadIcon size={26} /></span>
            <h2 className="max-w-full wrap-anywhere text-lg font-bold">{file ? file.name : 'ارفع ملف CSV لقائمة المشتركين'}</h2>
            <p className="text-sm leading-6 text-muted">
              الأعمدة: <Ltr>name,phone,amps,line</Ltr> (الخط: <Ltr>normal</Ltr> أو <Ltr>golden</Ltr>). تظهر معاينة قبل الحفظ.
            </p>
            <Banner tone="unpaid" className="w-full">احفظ ملف Excel بصيغة CSV</Banner>
          </div>
          <input ref={input} disabled={busy} type="file" accept=".csv,text/csv" className="hidden" aria-label="اختيار ملف CSV"
            onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
          <div className="grid w-full grid-cols-2 gap-2">
            <Button size="sm" disabled={busy} onClick={() => input.current?.click()}>{file ? 'ملف آخر' : 'اختيار ملف'}</Button>
            <Button size="sm" variant="outline" icon={<DownloadIcon size={18} />} onClick={downloadTemplate}>القالب</Button>
          </div>
        </Card>

        {reading && <p role="status" className="text-center text-sm text-muted">جارٍ التحقق من الملف…</p>}
        {fileError && <Banner tone="overdue" alert>{fileError}</Banner>}
        {importError && <Banner tone="overdue" alert>{importError}</Banner>}

        {rows && (
          <>
            <StatStrip items={[
              { label: 'صالحة', value: String(valid) },
              { label: 'أخطاء', value: String(rows.filter((r) => r.state === 'error').length) },
              { label: 'مكررة', value: String(rows.filter((r) => r.state === 'duplicate').length) },
            ]} />
            <Button className="w-full" loading={busy} disabled={!canSubmit} onClick={() => setConfirm(true)}>استيراد الصفوف الصالحة ({valid})</Button>
            <ListCard>
              {rows.slice(page * pageSize, (page + 1) * pageSize).map((r) => (
                <li key={r.row} className="flex min-h-14 items-center gap-3 py-2">
                  <span className="w-8 shrink-0 text-xs text-muted tabular-nums">{r.row}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{r.name || '—'}</span>
                    <span className="block wrap-anywhere text-xs text-muted">
                      {r.message || <><Ltr>{r.phone}</Ltr> · {r.amps} أمبير · {lineLabel(r.line)}</>}
                    </span>
                  </span>
                  <Pill className={`${STATE[r.state][1]} px-2 py-0.5`}>{STATE[r.state][0]}</Pill>
                </li>
              ))}
            </ListCard>
            {rows.length > pageSize && (
              <div className="flex items-center justify-between gap-2">
                <Button size="sm" variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>السابق</Button>
                <span role="status">{page + 1} من {Math.ceil(rows.length / pageSize)}</span>
                <Button size="sm" variant="outline" disabled={(page + 1) * pageSize >= rows.length} onClick={() => setPage(page + 1)}>التالي</Button>
              </div>
            )}
          </>
        )}
      </div>
      {confirm && preview && (
        <Sheet title="تأكيد استيراد المشتركين" dismissible={!busy} onClose={() => setConfirm(false)}>
          {(close) => (
            <div className="flex flex-col gap-3 text-center">
              <p className="wrap-anywhere font-bold"><bdi>{preview.file.name}</bdi></p>
              <p>الصفوف الصالحة: {valid} · المستبعدة: {preview.rows.length - valid}</p>
              <p className="text-sm text-muted">سيُرفع الملف كاملاً لإعادة التحقق من الصفوف قبل الحفظ.</p>
              <Button loading={busy} disabled={!canSubmit} onClick={run}>تأكيد الاستيراد</Button>
              <Button variant="text" disabled={busy} onClick={close}>إلغاء</Button>
            </div>
          )}
        </Sheet>
      )}
    </>
  )
}
