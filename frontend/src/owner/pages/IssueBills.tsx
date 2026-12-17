import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ownerApi, type IssueResult, type Line } from '../../api'
import { issueMessage } from '../../shared/count'
import { positiveInteger } from '../../shared/csv'
import { addMonths, errorMessage, formatAmount, formatMonth, lineLabel, thisMonth } from '../../shared/format'
import { Banner, Button, Card, Chips, DetailRow, ErrorState, Field, Header, inputCls, Sheet, Skeleton } from '../../shared/ui'
import { useAsync } from '../../shared/useAsync'
import { ListCard } from '../components/parts'
import { lastMonths } from '../data'

export default function IssueBills() {
  const [params] = useSearchParams()
  const choices = [thisMonth(), addMonths(thisMonth(), 1)]
  const [month, setMonth] = useState(() => choices.find((m) => m === params.get('month')) ?? thisMonth())
  const { data, error, reload } = useAsync(async () => {
    const months = lastMonths().reverse() // newest first
    const [subscribers, ...history] = await Promise.all([ownerApi.getSubscribers(), ...months.map((m) => ownerApi.getBills(m))])
    // Price history comes from the bills themselves: price_per_amp is copied into each bill.
    const priceOf = (i: number, line: Line) => history[i].find((b) => b.line === line)?.price_per_amp
    const prices = months.map((m, i) => ({ month: m, golden: priceOf(i, 'golden'), normal: priceOf(i, 'normal') }))
      .filter((p) => p.golden || p.normal)
    return { subscribers, prices }
  })
  const issued = useAsync(() => ownerApi.getBills(month), month)
  const [golden, setGolden] = useState<string | null>(null)
  const [normal, setNormal] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [result, setResult] = useState<IssueResult | null>(null)

  if (error || issued.error) return <><Header title="إصدار الفواتير" backTo="/owner/bills" /><div className="px-5"><ErrorState error={error ?? issued.error} onRetry={() => { reload(); issued.reload() }} /></div></>
  if (!data || !issued.data) {
    return <><Header title="إصدار الفواتير" backTo="/owner/bills" /><div className="flex flex-col gap-4 px-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32 rounded-card" />)}</div></>
  }

  const last = data.prices[0]
  const g = golden ?? String(last?.golden ?? '')
  const n = normal ?? String(last?.normal ?? '')
  const price = (line: Line) => positiveInteger(line === 'golden' ? g : n)
  const billed = new Set(issued.data.map((b) => b.subscriber_id))
  const pending = data.subscribers.filter((s) => !billed.has(s.id)) // the server skips the rest
  const total = pending.reduce((a, s) => a + s.amps * price(s.line), 0)
  const amps = (line: Line) => pending.filter((s) => s.line === line).reduce((a, s) => a + s.amps, 0)
  const monthlyTotal = issued.data.reduce((sum, bill) => sum + bill.total, total)
  const valid = price('normal') > 0 && price('golden') > 0 && Number.isSafeInteger(monthlyTotal) && total > 0

  async function run() {
    if (!valid || !pending.length || busy) return
    setBusy(true); setErr(null)
    try {
      setResult(await ownerApi.issueBills({ month, price_per_amp_normal: price('normal'), price_per_amp_golden: price('golden') }))
      setConfirm(false)
      issued.reload()
    } catch (e) {
      setErr(errorMessage(e, 'تعذّر إصدار الفواتير. حاول مرة أخرى.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Header title="إصدار الفواتير" backTo="/owner/bills" />
      <div className="flex flex-col gap-4 px-5 pb-8">
        {result && (
          <Banner tone="paid">
            {issueMessage(result.issued)} · {formatMonth(month)}{result.issued > 0 && ' · ' + formatAmount(result.total_amount)}
            {result.skipped > 0 && `، عدد الفواتير الموجودة مسبقاً (${result.skipped})`}.
          </Banner>
        )}
        <Chips label="شهر الفاتورة" options={choices.map((m) => ({ value: m, label: formatMonth(m) }))}
          value={month} onChange={(m) => { setMonth(m); setResult(null); setErr(null) }} />

        {!pending.length && !result ? (
          <Banner tone="paid">صدرت فواتير جميع المشتركين ({billed.size}) لشهر {formatMonth(month)}.</Banner>
        ) : pending.length > 0 && (<>
        <Card className="flex flex-col gap-4 p-4">
          <h2 className="text-lg font-bold">سعر الأمبير لهذا الشهر</h2>
          <div className="grid grid-cols-2 gap-3">
            <Field label="الخط الذهبي (د.ع)" hint={`${amps('golden')} أمبير`}>
              <input type="text" inputMode="numeric" value={g} onChange={(e) => setGolden(e.target.value)} placeholder="12000" className={inputCls} />
            </Field>
            <Field label="الخط العادي (د.ع)" hint={`${amps('normal')} أمبير`}>
              <input type="text" inputMode="numeric" value={n} onChange={(e) => setNormal(e.target.value)} placeholder="8000" className={inputCls} />
            </Field>
          </div>
          <p className="text-xs text-muted">تاريخ الاستحقاق بعد 10 أيام من الإصدار، ويصل إشعار «صدرت فاتورة» لكل مشترك.</p>
        </Card>

        {!valid && <Banner tone="overdue" alert>أدخل سعرين صحيحين موجبين ضمن النطاق الآمن للحساب.</Banner>}
        {valid && <Card className="px-4">
          <DetailRow label="فواتير جديدة">{pending.length} من {data.subscribers.length}</DetailRow>
          <DetailRow label="الخط الذهبي">{formatAmount(amps('golden') * price('golden'))}</DetailRow>
          <DetailRow label="الخط العادي">{formatAmount(amps('normal') * price('normal'))}</DetailRow>
          <DetailRow label="الإجمالي المتوقع" last><span className="text-lg font-bold text-primary">{formatAmount(total)}</span></DetailRow>
        </Card>}

        {billed.size > 0 && <Banner tone="unpaid">صدرت فواتير {billed.size} من المشتركين لهذا الشهر؛ سيُصدر للباقين فقط.</Banner>}
        <Button className="w-full" disabled={!valid} onClick={() => setConfirm(true)}>
          إصدار الفواتير ({pending.length})
        </Button>
        </>)}
        {!pending.length && <Button to={`/owner/bills?month=${month}`} variant="outline" className="w-full">عرض الفواتير</Button>}

        {pending.length > 0 && valid && (
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-bold">معاينة</h2>
            <ListCard>
              {pending.slice(0, 15).map((s) => (
                <li key={s.id} className="flex min-h-14 items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{s.name}</span>
                    <span className="block text-xs text-muted">{s.amps} أمبير · {lineLabel(s.line)}</span>
                  </span>
                  <span className="text-sm font-bold tabular-nums">{formatAmount(s.amps * price(s.line))}</span>
                </li>
              ))}
            </ListCard>
            {pending.length > 15 && <p className="text-center text-xs text-muted">أول 15 من {pending.length}</p>}
          </section>
        )}

        {data.prices.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="text-lg font-bold">التسعيرات السابقة</h2>
            <ListCard>
              {data.prices.map((p) => (
                <li key={p.month} className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm">
                  <span className="font-semibold">{formatMonth(p.month)}</span>
                  <span className="text-muted tabular-nums">ذهبي {p.golden?.toLocaleString('en-US') ?? '—'} · عادي {p.normal?.toLocaleString('en-US') ?? '—'}</span>
                </li>
              ))}
            </ListCard>
          </section>
        )}
      </div>

      {confirm && pending.length > 0 && valid && (
        <Sheet title="تأكيد إصدار الفواتير" onClose={() => setConfirm(false)} dismissible={!busy}>
          {(close) => (
            <div className="flex flex-col gap-4">
              <p className="text-center text-sm leading-7 text-muted">
                عدد الفواتير الجديدة: <b className="text-ink">{pending.length}</b> لشهر <b className="text-ink">{formatMonth(month)}</b> بإجمالي <b className="text-ink">{formatAmount(total)}</b>. لا تتكرر فاتورة المشترك في الشهر نفسه.
              </p>
              {err && <Banner tone="overdue" alert>{err}</Banner>}
              <Button className="w-full" loading={busy} onClick={run}>{busy ? 'جارٍ الإصدار…' : 'نعم، أصدر الفواتير'}</Button>
              <Button variant="text" size="sm" onClick={close} disabled={busy}>رجوع</Button>
            </div>
          )}
        </Sheet>
      )}
    </>
  )
}
