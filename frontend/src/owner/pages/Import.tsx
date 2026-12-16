import { useRef, useState, type DragEvent } from 'react'
import { ApiError, ownerApi, type ImportResult } from '../../api'
import { CSV_TEMPLATE, parseSubscribersCsv, type CsvRow } from '../../shared/csv'
import { countAr, ROWS, SUBSCRIBERS } from '../../shared/count'
import { errorMessage, lineLabel } from '../../shared/format'
import { DownloadIcon, UploadIcon } from '../../shared/icons'
import { Banner, Button, Card, Header, Ltr, Pill } from '../../shared/ui'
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
  const [rows, setRows] = useState<Checked[] | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [importError, setImportError] = useState<string | null>(null)

  async function pick(f: File | undefined) {
    if (!f) return
    setFile(f); setRows(null); setResult(null); setFileError(null); setImportError(null)
    if (/\.xlsx?$/i.test(f.name)) return setFileError('احفظ ملف Excel بصيغة CSV: ملف ← حفظ باسم ← CSV UTF-8، ثم ارفعه هنا.')
    if (!/\.csv$/i.test(f.name)) return setFileError('نوع الملف غير مدعوم. ارفع ملف CSV.')
    if (f.size > 5 * 1024 * 1024) return setFileError('حجم الملف كبير جداً (الحد الأقصى 5 ميغابايت).')
    setReading(true)
    try {
      const parsed = parseSubscribersCsv(await f.text())
      if (!parsed.ok) return setFileError(parsed.error)
      // Preview only: the server re-validates and is the one that decides.
      const known = new Set((await ownerApi.getSubscribers()).map((s) => s.phone))
      const seen = new Set<string>()
      setRows(parsed.rows.map((r) => {
        if (r.problems.length) return { ...r, state: 'error', message: r.problems.join('، ') }
        if (known.has(r.phone)) return { ...r, state: 'duplicate', message: 'رقم الهاتف مسجّل مسبقاً' }
        if (seen.has(r.phone)) return { ...r, state: 'duplicate', message: 'رقم الهاتف مكرر داخل الملف' }
        seen.add(r.phone)
        return { ...r, state: 'valid', message: '' }
      }))
    } catch (e) {
      // An ApiError came from the duplicate check (server), not from reading the file.
      setFileError(e instanceof ApiError ? errorMessage(e, 'تعذّر الاتصال بالخادم لمعاينة الملف. تحقّق من الاتصال وحاول مرة أخرى.') : 'تعذّرت قراءة الملف.')
    } finally {
      setReading(false)
    }
  }

  async function run() {
    if (!file || busy) return
    setBusy(true); setImportError(null)
    try {
      setResult(await ownerApi.importSubscribers(file))
      setRows(null); setFile(null)
    } catch (e) {
      setImportError(errorMessage(e, 'فشل الاستيراد. حاول مرة أخرى.'))
    } finally {
      setBusy(false)
    }
  }

  const onDrop = (e: DragEvent) => { e.preventDefault(); pick(e.dataTransfer.files[0]) }
  const valid = rows?.filter((r) => r.state === 'valid').length ?? 0
  return (
    <>
      <Header title="استيراد المشتركين" backTo="/owner/subscribers" />
      <div className="flex flex-col gap-4 px-5 pb-8">
        {result && (
          <Banner tone="paid">
            {result.imported ? `أُضيف ${countAr(result.imported, SUBSCRIBERS)}` : 'لم يُضف أي مشترك'}{result.skipped > 0 && `، وتُخطّي ${countAr(result.skipped, ROWS)}`}.
            {result.errors.length > 0 && <span className="mt-1 block text-xs">{result.errors.slice(0, 5).map((e) => `الصف ${e.row}: ${e.message}`).join(' · ')}</span>}
          </Banner>
        )}

        <Card className="flex flex-col items-center gap-3 p-5 text-center">
          <div onDragOver={(e) => e.preventDefault()} onDrop={onDrop} className="flex flex-col items-center gap-3">
            <span className="grid size-14 place-items-center rounded-full bg-primary-50 text-primary"><UploadIcon size={26} /></span>
            <h2 className="text-lg font-bold">{file ? file.name : 'ارفع ملف CSV لقائمة المشتركين'}</h2>
            <p className="text-sm leading-6 text-muted">
              الأعمدة: <Ltr>name,phone,amps,line</Ltr> (الخط: <Ltr>normal</Ltr> أو <Ltr>golden</Ltr>). تظهر معاينة قبل الحفظ.
            </p>
            <Banner tone="unpaid" className="w-full">احفظ ملف Excel بصيغة CSV</Banner>
          </div>
          <input ref={input} type="file" accept=".csv,text/csv" className="hidden" aria-label="اختيار ملف CSV"
            onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
          <div className="grid w-full grid-cols-2 gap-2">
            <Button size="sm" loading={reading} onClick={() => input.current?.click()}>{file ? 'ملف آخر' : 'اختيار ملف'}</Button>
            <Button size="sm" variant="outline" icon={<DownloadIcon size={18} />} onClick={downloadTemplate}>القالب</Button>
          </div>
        </Card>

        {fileError && <Banner tone="overdue" alert>{fileError}</Banner>}
        {importError && <Banner tone="overdue" alert>{importError}</Banner>}

        {rows && (
          <>
            <StatStrip items={[
              { label: 'صالحة', value: String(valid) },
              { label: 'أخطاء', value: String(rows.filter((r) => r.state === 'error').length) },
              { label: 'مكررة', value: String(rows.filter((r) => r.state === 'duplicate').length) },
            ]} />
            <Button className="w-full" loading={busy} disabled={!valid} onClick={run}>استيراد الصفوف الصالحة ({valid})</Button>
            <ListCard>
              {rows.map((r) => (
                <li key={r.row} className="flex min-h-14 items-center gap-3 py-2">
                  <span className="w-8 shrink-0 text-xs text-muted tabular-nums">{r.row}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{r.name || '—'}</span>
                    <span className="block truncate text-xs text-muted">
                      {r.message || <><Ltr>{r.phone}</Ltr> · {r.amps} أمبير · {lineLabel(r.line)}</>}
                    </span>
                  </span>
                  <Pill className={`${STATE[r.state][1]} px-2 py-0.5`}>{STATE[r.state][0]}</Pill>
                </li>
              ))}
            </ListCard>
          </>
        )}
      </div>
    </>
  )
}
