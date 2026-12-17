import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ownerApi } from '../../api'
import { formatAmount } from '../../shared/format'
import { BellIcon, CheckIcon, CoinsIcon } from '../../shared/icons'
import { Banner, Button, EmptyState, ErrorState, Header, Ltr, Skeleton, Toast } from '../../shared/ui'
import { useAsync } from '../../shared/useAsync'
import { useToast } from '../../shared/useToast'
import { ListCard, StatTile } from '../components/parts'
import { daysLate } from '../data'

/** Teammate's «المتأخرون»: compact rows, select, remind in bulk (one README call per bill). */
export default function Late() {
  const { data, error, reload } = useAsync(() => ownerApi.getLate())
  const [picked, setPicked] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(0)
  const [toast, setToast] = useToast()

  const ids = data?.map((b) => b.id) ?? []
  const chosen = picked.filter((id) => ids.includes(id))
  const all = ids.length > 0 && chosen.length === ids.length
  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  async function remind() {
    if (busy || !chosen.length) return
    setBusy(true); setFailed(0)
    const results = await Promise.allSettled(chosen.map((id) => ownerApi.remind(id)))
    const bad = results.filter((r) => r.status === 'rejected').length
    setFailed(bad)
    if (bad < chosen.length) setToast(`تم إرسال التذكيرات (${chosen.length - bad})`)
    setPicked([])
    setBusy(false)
  }

  return (
    <>
      <Header title="المتأخرون عن السداد" backTo="/owner" />
      <div className="flex flex-col gap-4 px-5 pb-28">
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !data ? (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-card" />)
        ) : data.length === 0 ? (
          <EmptyState icon={<CheckIcon size={28} />} title="لا يوجد متأخرون" body="كل الفواتير المستحقة مدفوعة." />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <StatTile label="فواتير متأخرة" value={String(data.length)} tone="overdue" />
              <StatTile label="المبلغ المتأخر" value={formatAmount(data.reduce((a, b) => a + b.total, 0))} tone="overdue" />
            </div>
            {failed > 0 && <Banner tone="overdue" alert>تعذّر إرسال بعض التذكيرات ({failed}). حاول مرة أخرى.</Banner>}
            <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
              <input type="checkbox" checked={all} onChange={() => setPicked(all ? [] : ids)} className="size-5 accent-primary" />
              تحديد الكل
            </label>
            <ListCard>
              {data.map((b) => (
                <li key={b.id} className="flex min-h-16 items-center gap-3 py-2">
                  <label className="flex min-h-11 min-w-0 flex-1 flex-wrap items-center gap-2 py-2">
                    <input type="checkbox" checked={chosen.includes(b.id)} onChange={() => toggle(b.id)} className="size-5 shrink-0 accent-primary" />
                    <span className="min-w-28 flex-1">
                      <span className="block wrap-anywhere font-semibold">{b.subscriber_name}</span>
                      <span className="block text-xs text-muted"><Ltr>{b.code}</Ltr> · أيام التأخير: {daysLate(b.due_date)}</span>
                    </span>
                    <span className="shrink-0 text-sm font-bold tabular-nums">{formatAmount(b.total)}</span>
                  </label>
                  <Link to={`/owner/collect/cash?bill=${b.id}`} aria-label={`دفع نقدي: ${b.subscriber_name}`}
                    className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-50 text-primary">
                    <CoinsIcon size={20} />
                  </Link>
                </li>
              ))}
            </ListCard>
          </>
        )}
      </div>
      {data && data.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-app bg-page/95 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur">
          {chosen.length || busy ? (
            <Button className="w-full" loading={busy} icon={<BellIcon size={18} />} onClick={remind}>إرسال تذكير ({chosen.length})</Button>
          ) : (
            <p className="flex min-h-12 items-center justify-center text-sm text-muted">حدّد مشتركين لإرسال تذكير</p>
          )}
        </div>
      )}
      <Toast message={toast} />
    </>
  )
}
