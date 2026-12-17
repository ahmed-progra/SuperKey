import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ownerApi } from '../../api'
import { formatAmount, formatMonth, thisMonth } from '../../shared/format'
import { AlertIcon, CoinsIcon, SearchIcon } from '../../shared/icons'
import { Button, Chips, EmptyState, ErrorState, inputCls, Skeleton } from '../../shared/ui'
import { useAsync } from '../../shared/useAsync'
import { BillLine, ListCard, PageTitle, StatTile } from '../components/parts'
import { useMonth, whenMonth } from '../data'

type Method = 'all' | 'paid' | 'paid_cash'
const METHODS: { value: Method; label: string }[] = [
  { value: 'all', label: 'كل القنوات' }, { value: 'paid', label: 'سوبر كي' }, { value: 'paid_cash', label: 'نقداً' },
]

/** Teammate's «المدفوعات»: what was collected in a month, by channel. Read only. */
export default function Collect() {
  const [params] = useSearchParams()
  const cycle = useMonth()
  const { month, setMonth } = cycle
  const [method, setMethod] = useState<Method>('all')
  const [search, setSearch] = useState(params.get('search') ?? '')
  const bills = useAsync(() => whenMonth(month, (m) => ownerApi.getBills(m)), String(month))
  const { data } = bills
  const error = cycle.error ?? bills.error
  const reload = () => { cycle.reload(); bills.reload() }

  const paid = data?.filter((b) => b.status !== 'unpaid')
  const sum = (s: Method) => paid?.filter((b) => b.status === s).reduce((a, b) => a + b.total, 0) ?? 0
  const t = search.trim()
  const shown = paid?.filter((b) => (method === 'all' || b.status === method) && (!t || b.subscriber_name.includes(t) || b.code.includes(t.toUpperCase())))
  return (
    <div className="flex flex-col gap-4 px-5">
      <PageTitle title="التحصيل">
        <Button to="/owner/collect/cash" size="sm" icon={<CoinsIcon size={18} />}>دفع نقدي</Button>
      </PageTitle>
      <Chips label="الشهر" options={cycle.months.map((m) => ({ value: m, label: formatMonth(m) }))} value={month ?? thisMonth()} onChange={setMonth} />
      {!error && (!paid ? <Skeleton className="h-20 rounded-card" /> : <div className="grid grid-cols-2 gap-3">
        <StatTile label="عبر سوبر كي" value={formatAmount(sum('paid'))} tone="paid" />
        <StatTile label="نقداً" value={formatAmount(sum('paid_cash'))} />
      </div>)}
      <Button to="/owner/late" variant="outline" size="sm" icon={<AlertIcon size={18} />}>المتأخرون عن السداد</Button>
      <Chips label="قناة الدفع" options={METHODS} value={method} onChange={setMethod} />
      <div className="relative">
        <SearchIcon size={18} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted" />
        <input type="search" aria-label="بحث باسم المشترك أو رمز الفاتورة" placeholder="بحث باسم المشترك أو رمز الفاتورة"
          value={search} onChange={(e) => setSearch(e.target.value)} className={`${inputCls} ps-11`} />
      </div>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !shown ? (
        [0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-card" />)
      ) : shown.length === 0 ? (
        <EmptyState icon={<CoinsIcon size={28} />} title="لا توجد دفعات" body="تظهر هنا الفواتير المدفوعة عبر سوبر كي أو نقداً." />
      ) : (
        <ListCard>{shown.map((b) => <BillLine key={b.id} bill={b} />)}</ListCard>
      )}
      <p className="text-center text-xs text-muted">سجل الدفعات للقراءة فقط ولا يمكن تعديله.</p>
      <div className="h-2" />
    </div>
  )
}
