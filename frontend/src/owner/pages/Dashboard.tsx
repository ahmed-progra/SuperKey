import { Link } from 'react-router-dom'
import { ownerApi } from '../../api'
import { formatAmount, formatMonth } from '../../shared/format'
import { BillIcon, CoinsIcon, ForwardIcon } from '../../shared/icons'
import { AmountText, Button, ErrorState, Skeleton } from '../../shared/ui'
import { useAsync } from '../../shared/useAsync'
import { BillLine, ChannelSplit, CollectionChart, ListCard, OwnerHeader, StatTile, StatusDonut } from '../components/parts'
import { cycleSummary, lastMonths, toPoint } from '../data'

export default function Dashboard() {
  const { data, error, reload } = useAsync(async () => {
    const months = lastMonths()
    const [summary, history, late, notes] = await Promise.all([
      cycleSummary(),
      Promise.all(months.map((m) => ownerApi.getBills(m))),
      ownerApi.getLate(),
      ownerApi.getNotifications().catch(() => []), // badge only: never blank the dashboard
    ])
    return { summary, points: months.map((m, i) => toPoint(m, history[i])), late, unread: notes.filter((n) => !n.is_read).length }
  })

  if (error) return <div className="px-5 pt-4"><ErrorState error={error} onRetry={reload} /></div>
  if (!data) return <DashboardSkeleton />

  const { summary: s, points, late, unread } = data
  const rate = s.bills_count ? Math.round((s.paid_count / s.bills_count) * 100) : 0
  const lateSubscribers = new Set(late.map((b) => b.subscriber_id)).size
  return (
    <div className="stagger flex flex-col gap-6 px-5">
      <div>
        <OwnerHeader name={s.generator_name} unread={unread} />
        <section aria-label="ملخص الشهر" className="rounded-card bg-primary p-5 text-on-primary shadow-soft">
          <p className="text-sm opacity-85">إجمالي الجباية · {formatMonth(s.month)}</p>
          <AmountText value={s.collected_amount} size="xl" className="mt-1 block" />
          <p className="mt-2 text-sm opacity-85">نسبة الفواتير المدفوعة {rate}% · المتبقي {formatAmount(s.outstanding_amount)}</p>
        </section>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Button to="/owner/collect/cash" icon={<CoinsIcon size={18} />}>دفع نقدي</Button>
          <Button to="/owner/bills/issue" variant="outline" icon={<BillIcon size={18} />}>إصدار الفواتير</Button>
        </div>
      </div>

      <StatusDonut paid={s.paid_count} unpaid={s.unpaid_count} overdue={s.overdue_count} />

      <div className="grid grid-cols-2 gap-3">
        <StatTile label="الفواتير الصادرة" value={String(s.bills_count)}>{formatMonth(s.month)}</StatTile>
        <StatTile label="المتأخرون عن السداد" value={String(lateSubscribers)} tone="overdue">{formatAmount(late.reduce((a, b) => a + b.total, 0))}</StatTile>
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">المشتركون المتأخرون ({lateSubscribers})</h2>
          <Link to="/owner/late" className="flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">
            عرض الكل <ForwardIcon size={16} />
          </Link>
        </div>
        {late.length ? (
          <ListCard>{late.slice(0, 3).map((b) => <BillLine key={b.id} bill={b} />)}</ListCard>
        ) : (
          <p className="rounded-card bg-paid-bg px-4 py-3 text-center text-sm font-medium text-paid">لا يوجد متأخرون عن السداد</p>
        )}
      </section>

      <CollectionChart points={points} />
      <ChannelSplit points={points} />
      <div className="h-2" />
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6 px-5 pt-2" aria-busy="true" aria-label="جارٍ التحميل">
      <div className="flex items-center gap-3"><Skeleton className="size-12 rounded-full" /><Skeleton className="h-10 w-40" /></div>
      <Skeleton className="h-36 rounded-card" />
      <Skeleton className="h-36 rounded-card" />
      <Skeleton className="h-48 rounded-card" />
    </div>
  )
}
