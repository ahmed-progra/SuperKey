import { Link } from 'react-router-dom'
import { api } from '../../api'
import { BillIcon, ForwardIcon } from '../../shared/icons'
import { EmptyState, ErrorState, Skeleton } from '../../shared/ui'
import { useAsync } from '../../shared/useAsync'
import { CurrentBillCard, DueHeroCard, HomeHeader, PaymentsChart } from '../components/parts'

export default function Home() {
  const { data, error, reload } = useAsync(() =>
    Promise.all([api.getProfile(), api.getBills(), api.getNotifications().catch(() => [])] /* badge only: never blank Home */),
  )

  if (error) return <div className="px-5 pt-4"><ErrorState error={error} onRetry={reload} /></div>
  if (!data) return <HomeSkeleton />

  const [profile, bills, notifications] = data
  // Follow the server's overdue flag, then the earliest due date.
  const unpaid = bills.filter((b) => b.status === 'unpaid')
    .sort((a, b) => Number(b.is_overdue) - Number(a.is_overdue) || a.due_date.localeCompare(b.due_date))
  const current = unpaid[0] ?? bills[0]
  const unread = notifications.filter((n) => !n.is_read).length

  return (
    <div className="stagger flex flex-col gap-6 px-5">
      <div>
        <HomeHeader name={profile.name} unread={unread} />
        <DueHeroCard bill={current} />
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">فواتير المولدات</h2>
          <Link to="/customer/bills" className="flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">
            عرض الكل <ForwardIcon size={16} />
          </Link>
        </div>
        {current ? (
          <>
            <CurrentBillCard bill={current} />
            {unpaid.length > 1 && (
              <Link to="/customer/bills?status=unpaid" className="flex min-h-11 items-center justify-center font-semibold text-primary underline">
                عرض الفواتير غير المدفوعة ({unpaid.length})
              </Link>
            )}
          </>
        ) : (
          <EmptyState icon={<BillIcon size={28} />} title="لا توجد فواتير بعد"
            body="ستظهر فاتورتك هنا عندما يصدرها صاحب المولدة." />
        )}
      </section>

      {bills.length > 0 && (
        <section>
          <PaymentsChart bills={bills} />
        </section>
      )}
    </div>
  )
}

function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-6 px-5 pt-2" aria-busy="true" aria-label="جارٍ التحميل">
      <div className="flex items-center gap-3">
        <Skeleton className="size-12 rounded-full" />
        <div className="flex flex-col gap-2"><Skeleton className="h-3 w-14" /><Skeleton className="h-4 w-32" /></div>
      </div>
      <Skeleton className="h-36 rounded-card" />
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-40 rounded-card" />
      <Skeleton className="h-52 rounded-card" />
    </div>
  )
}
