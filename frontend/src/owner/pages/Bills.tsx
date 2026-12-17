import { useState } from 'react'
import { ownerApi, type Bill, type OwnerBillFilter } from '../../api'
import { BILLS, countAr } from '../../shared/count'
import { errorMessage, formatAmount, formatDate, formatMonth, lineLabel, thisMonth } from '../../shared/format'
import { BellIcon, BillIcon, CoinsIcon, PlusIcon, SearchIcon } from '../../shared/icons'
import { Banner, Button, Chips, DetailRow, EmptyState, ErrorState, inputCls, Ltr, Sheet, Skeleton, StatusPill, Toast } from '../../shared/ui'
import { useAsync } from '../../shared/useAsync'
import { useToast } from '../../shared/useToast'
import { BillLine, ListCard, PageTitle } from '../components/parts'
import { useMonth, whenMonth } from '../data'

type Status = 'all' | OwnerBillFilter
const STATUSES: { value: Status; label: string }[] = [
  { value: 'all', label: 'الكل' }, { value: 'unpaid', label: 'غير مدفوعة' }, { value: 'overdue', label: 'متأخرة' },
  { value: 'paid', label: 'مدفوعة إلكترونياً' }, { value: 'paid_cash', label: 'مدفوعة نقداً' },
]

export default function Bills() {
  const cycle = useMonth()
  const { month, setMonth } = cycle
  const [status, setStatus] = useState<Status>('all')
  const [search, setSearch] = useState('')
  const bills = useAsync(() => whenMonth(month, (m) => ownerApi.getBills(m, status === 'all' ? undefined : status)), `${month}|${status}`)
  const { data } = bills
  const error = cycle.error ?? bills.error
  const reload = () => { cycle.reload(); bills.reload() }
  const [open, setOpen] = useState<Bill | null>(null)
  const [toast, setToast] = useToast()

  // README has no search parameter for bills: filter the month's list here.
  const t = search.trim().toUpperCase()
  const shown = data?.filter((b) => !t || b.subscriber_name.includes(search.trim()) || b.code.toUpperCase().includes(t))
  return (
    <div className="flex flex-col gap-4 px-5">
      <PageTitle title="الفواتير">
        <Button to={`/owner/bills/issue?month=${month ?? thisMonth()}`} size="sm" icon={<PlusIcon size={18} />}>إصدار</Button>
      </PageTitle>
      <Chips label="الشهر" options={cycle.months.map((m) => ({ value: m, label: formatMonth(m) }))} value={month ?? thisMonth()} onChange={setMonth} />
      <Chips label="الحالة" options={STATUSES} value={status} onChange={setStatus} />
      <div className="relative">
        <SearchIcon size={18} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted" />
        <input type="search" aria-label="بحث باسم المشترك أو رمز الفاتورة" placeholder="بحث باسم المشترك أو رمز الفاتورة"
          value={search} onChange={(e) => setSearch(e.target.value)} className={`${inputCls} ps-11`} />
      </div>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !shown ? (
        [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-card" />)
      ) : shown.length === 0 ? (
        <EmptyState icon={<BillIcon size={28} />} title="لا توجد فواتير" body="أصدر فواتير الشهر من «إصدار»، أو غيّر الشهر أو الحالة.">
          <Button to={`/owner/bills/issue?month=${month ?? thisMonth()}`} size="sm">إصدار فواتير الشهر</Button>
        </EmptyState>
      ) : (
        <>
          <p className="text-sm text-muted">{countAr(shown.length, BILLS)} · {formatAmount(shown.reduce((a, b) => a + b.total, 0))}</p>
          <ListCard>{shown.map((b) => <BillLine key={b.id} bill={b} onClick={() => setOpen(b)} />)}</ListCard>
        </>
      )}
      <div className="h-2" />
      {open && <BillSheet bill={open} onClose={() => setOpen(null)} onReminded={(msg) => { setToast(msg); bills.reload() }} />}
      <Toast message={toast} />
    </div>
  )
}

/** Bill details; unpaid bills get «إرسال تذكير» and «تسجيل دفع نقدي». */
function BillSheet({ bill: b, onClose, onReminded }: { bill: Bill; onClose: () => void; onReminded: (msg: string) => void }) {
  const [sending, setSending] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  async function remind(close: () => void) {
    if (sending) return
    setSending(true); setErr(null)
    try {
      await ownerApi.remind(b.id)
      onReminded(`تم إرسال تذكير إلى ${b.subscriber_name}`)
      close()
    } catch (e) {
      setErr(errorMessage(e, 'تعذّر إرسال التذكير.'))
    } finally {
      setSending(false)
    }
  }
  return (
    <Sheet title={b.subscriber_name} onClose={onClose} dismissible={!sending}>
      {(close) => (
        <div className="flex flex-col gap-4">
          <div className="rounded-card bg-card px-4 shadow-soft">
            <DetailRow label="رمز الفاتورة"><Ltr>{b.code}</Ltr></DetailRow>
            <DetailRow label="الشهر">{formatMonth(b.month)}</DetailRow>
            <DetailRow label="الأمبيرات">{b.amps} أمبير · {lineLabel(b.line)}</DetailRow>
            <DetailRow label="تاريخ الاستحقاق">{formatDate(b.due_date)}</DetailRow>
            <DetailRow label="الحالة"><StatusPill bill={b} /></DetailRow>
            <DetailRow label="المبلغ" last><span className="text-lg font-bold">{formatAmount(b.total)}</span></DetailRow>
          </div>
          {err && <Banner tone="overdue" alert>{err}</Banner>}
          {b.status === 'unpaid' ? (
            <div className="grid grid-cols-2 gap-2">
              <Button to={`/owner/collect/cash?bill=${b.id}`} icon={<CoinsIcon size={18} />}>دفع نقدي</Button>
              <Button variant="outline" loading={sending} icon={<BellIcon size={18} />} onClick={() => remind(close)}>تذكير</Button>
            </div>
          ) : (
            <Banner tone="paid">{b.status === 'paid_cash' ? 'دُفعت نقداً' : 'دُفعت عبر سوبر كي'}</Banner>
          )}
          <Button variant="text" size="sm" onClick={close} disabled={sending}>إغلاق</Button>
        </div>
      )}
    </Sheet>
  )
}
