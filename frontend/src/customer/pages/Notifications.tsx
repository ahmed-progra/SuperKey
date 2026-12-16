import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, type AppNotification } from '../../api'
import { formatDate } from '../../shared/format'
import { AlertIcon, BellIcon, BillIcon, CalendarIcon, CheckIcon } from '../../shared/icons'
import { EmptyState, ErrorState, Header, Skeleton } from '../../shared/ui'
import { useAsync } from '../../shared/useAsync'

const NOTIFICATION_STYLE = {
  bill_issued: { icon: BillIcon, cls: 'bg-primary-50 text-primary' },
  due_soon: { icon: CalendarIcon, cls: 'bg-unpaid-bg text-unpaid' },
  reminder: { icon: AlertIcon, cls: 'bg-overdue-bg text-overdue' },
  payment_success: { icon: CheckIcon, cls: 'bg-paid-bg text-paid' },
} as const

export default function Notifications() {
  const navigate = useNavigate()
  const { data, error, reload } = useAsync(() => api.getNotifications())
  const [readIds, setReadIds] = useState<number[]>([])

  function open(n: AppNotification) {
    if (!n.is_read && !readIds.includes(n.id)) {
      setReadIds((ids) => [...ids, n.id])
      api.markNotificationRead(n.id).catch(() => setReadIds((ids) => ids.filter((x) => x !== n.id)))
    }
    if (n.bill_id) navigate(`/customer/bills/${n.bill_id}`)
  }

  return (
    <>
      <Header title="الإشعارات" />
      <div className="flex flex-col gap-3 px-5 pb-8">
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !data ? (
          [0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-card" />)
        ) : data.length === 0 ? (
          <EmptyState icon={<BellIcon size={28} />} title="لا توجد إشعارات" body="سنخبرك هنا عند صدور فاتورة جديدة أو اقتراب موعد الدفع." />
        ) : (
          <ul className="stagger flex flex-col gap-3">
            {data.map((n) => {
              const unread = !n.is_read && !readIds.includes(n.id)
              const { icon: Icon, cls } = NOTIFICATION_STYLE[n.type] ?? NOTIFICATION_STYLE.bill_issued // unknown type from the API must not crash the list
              return (
                <li key={n.id}>
                  <button type="button" onClick={() => open(n)}
                    className={`pressable flex w-full gap-3 rounded-card bg-card p-4 text-start shadow-soft ${unread ? 'ring-2 ring-primary-50' : ''}`}>
                      <span className={`grid size-11 shrink-0 place-items-center rounded-full ${cls}`}><Icon size={20} /></span>
                      <span className="block min-w-0 flex-1">
                        <span className="flex items-center gap-2 font-bold">
                          {n.title}
                          {unread && <><span aria-hidden="true" className="size-2 rounded-full bg-overdue" /><span className="sr-only">غير مقروء</span></>}
                        </span>
                        <span className="mt-0.5 block text-sm leading-6 text-muted">{n.body}</span>
                        <span className="mt-1 block text-xs text-muted">{formatDate(n.created_at)}</span>
                      </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </>
  )
}
