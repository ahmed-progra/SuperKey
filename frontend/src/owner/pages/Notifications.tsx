import { useState } from 'react'
import { isMock, ownerApi, type OwnerNotification } from '../../api'
import { formatDate } from '../../shared/format'
import { AlertIcon, BellIcon, CheckIcon, CoinsIcon, UploadIcon } from '../../shared/icons'
import { Banner, Button, Chips, EmptyState, ErrorState, Header, Skeleton } from '../../shared/ui'
import { useAsync } from '../../shared/useAsync'

const STYLE = {
  payment: { icon: CoinsIcon, cls: 'bg-paid-bg text-paid' },
  overdue: { icon: AlertIcon, cls: 'bg-overdue-bg text-overdue' },
  import: { icon: UploadIcon, cls: 'bg-primary-50 text-primary' },
  system: { icon: BellIcon, cls: 'bg-unpaid-bg text-unpaid' },
} as const
type Tab = 'all' | 'payment' | 'overdue' | 'system'
const TABS: { value: Tab; label: string }[] = [
  { value: 'all', label: 'الكل' }, { value: 'payment', label: 'المدفوعات' }, { value: 'overdue', label: 'التأخير' }, { value: 'system', label: 'النظام' },
]

/** Owner notifications are a PROPOSED endpoint (not in README); the real client returns [] so this shows the empty state. */
export default function Notifications() {
  const { data, error, reload } = useAsync(() => ownerApi.getNotifications())
  const [tab, setTab] = useState<Tab>('all')
  const [allRead, setAllRead] = useState(false)
  const [busy, setBusy] = useState(false)

  async function markAll() {
    if (busy) return
    setBusy(true)
    try { await ownerApi.markNotificationsRead(); setAllRead(true) } catch { /* the dots stay; nothing lost */ } finally { setBusy(false) }
  }
  const isRead = (n: OwnerNotification) => allRead || n.is_read
  const shown = data?.filter((n) => tab === 'all' || (tab === 'system' ? n.type === 'system' || n.type === 'import' : n.type === tab))
  const unread = data?.filter((n) => !isRead(n)).length ?? 0
  return (
    <>
      <Header title="الإشعارات" backTo="/owner" />
      <div className="flex flex-col gap-3 px-5 pb-8">
        {isMock && <Banner tone="unpaid">تجريبي: إشعارات صاحب المولدة مقترحة وغير موجودة في واجهة الخادم بعد.</Banner>}
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !shown ? (
          [0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-card" />)
        ) : data?.length === 0 ? (
          <EmptyState icon={<BellIcon size={28} />} title="لا توجد إشعارات" body="ستظهر هنا الدفعات الجديدة ونتائج الاستيراد والإصدار." />
        ) : (
          <>
            <Chips label="نوع الإشعار" options={TABS} value={tab} onChange={setTab} />
            {unread > 0 && <Button variant="text" size="sm" loading={busy} icon={<CheckIcon size={18} />} onClick={markAll}>تعليم الكل كمقروء ({unread})</Button>}
            <ul className="stagger flex flex-col gap-3">
              {shown.map((n) => {
                const { icon: Icon, cls } = STYLE[n.type] ?? STYLE.system
                return (
                  <li key={n.id} className="flex gap-3 rounded-card bg-card p-4 shadow-soft">
                    <span className={`grid size-11 shrink-0 place-items-center rounded-full ${cls}`}><Icon size={20} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 font-semibold">{n.title}{!isRead(n) && <i className="size-2 rounded-full bg-overdue" aria-label="غير مقروء" />}</span>
                      <span className="mt-0.5 block text-sm leading-6 text-muted">{n.body}</span>
                      <span className="mt-1 block text-xs text-muted">{formatDate(n.created_at)}</span>
                    </span>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>
    </>
  )
}
