import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Bill } from '../../api'
import { formatAmount, formatMonth } from '../../shared/format'
import { BellIcon, BillIcon, BoltIcon, CoinsIcon, HomeIcon, UsersIcon } from '../../shared/icons'
import { BottomNav, Card, Ltr, StatusPill } from '../../shared/ui'

const TABS = [
  { to: '/owner', label: 'الرئيسية', icon: HomeIcon },
  { to: '/owner/subscribers', label: 'المشتركون', icon: UsersIcon },
  { to: '/owner/bills', label: 'الفواتير', icon: BillIcon },
  { to: '/owner/collect', label: 'التحصيل', icon: CoinsIcon },
]
export const OwnerNav = () => <BottomNav tabs={TABS} />

/** Owner home header: generator, role, bell with the unread count. */
export function OwnerHeader({ name, unread }: { name: string; unread: number }) {
  return (
    <header className="flex items-center gap-3 pt-2 pb-5">
      <Link to="/owner/profile" aria-label="ملف المولدة"
        className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-gold">
        <BoltIcon size={24} />
      </Link>
      <div className="min-w-0">
        <p className="text-sm text-muted">صاحب المولدة</p>
        <h1 className="wrap-anywhere text-lg font-bold">{name}</h1>
      </div>
      <Link to="/owner/notifications" aria-label={unread ? `الإشعارات، ${unread} غير مقروءة` : 'الإشعارات'}
        className="relative ms-auto grid size-11 shrink-0 place-items-center rounded-full bg-card text-ink shadow-soft">
        <BellIcon />
        {unread > 0 && (
          <span className="absolute -top-0.5 -end-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-overdue px-1 text-xs font-bold text-on-primary ring-2 ring-page">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </Link>
    </header>
  )
}

/** Tab-screen title row with an optional action on the end side. */
export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-3 pt-2">
      <h1 className="text-2xl font-bold">{title}</h1>
      {children}
    </div>
  )
}

const TONES = { ink: 'text-ink', paid: 'text-paid', unpaid: 'text-unpaid', overdue: 'text-overdue' }
export function StatTile({ label, value, tone = 'ink', children }: { label: string; value: string; tone?: keyof typeof TONES; children?: ReactNode }) {
  return (
    <Card className="flex flex-col gap-1 p-4">
      <span className="text-xs text-muted">{label}</span>
      <span className={`text-lg font-bold tabular-nums ${TONES[tone]}`}>{value}</span>
      {children && <span className="text-xs text-muted">{children}</span>}
    </Card>
  )
}

/** Several figures in one card, split by hairlines (instead of a row of identical stat cards). */
export function StatStrip({ items }: { items: { label: string; value: string }[] }) {
  return (
    <Card className="flex divide-x divide-line py-3 rtl:divide-x-reverse">
      {items.map((i) => (
        <div key={i.label} className="flex flex-1 flex-col items-center gap-0.5">
          <span className="text-lg font-bold tabular-nums">{i.value}</span>
          <span className="text-xs text-muted">{i.label}</span>
        </div>
      ))}
    </Card>
  )
}

/** One compact bill row (≈64 px): who, code · month, amount + status. With `onClick` the row is a button. */
export function BillLine({ bill, onClick, children }: { bill: Bill; onClick?: () => void; children?: ReactNode }) {
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{bill.subscriber_name}</span>
        <span className="block truncate text-xs text-muted"><Ltr>{bill.code}</Ltr> · {formatMonth(bill.month)}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-sm font-bold tabular-nums">{formatAmount(bill.total)}</span>
        <StatusPill bill={bill} className="px-2 py-0.5" />
      </span>
    </>
  )
  const row = 'flex min-h-16 w-full items-center gap-3 py-2 text-start'
  return (
    <li className="flex items-center gap-2">
      {onClick ? <button type="button" onClick={onClick} className={`pressable ${row}`}>{body}</button> : <div className={row}>{body}</div>}
      {children}
    </li>
  )
}

/** Card holding a divided list of rows. */
export const ListCard = ({ children }: { children: ReactNode }) => (
  <Card className="px-4"><ul className="divide-y divide-line">{children}</ul></Card>
)

export interface MonthPoint { month: string; superqi: number; cash: number }

/** Paired bars per month: SuperQi (green) and cash (gold). Oldest on the right (RTL). */
export function CollectionChart({ points }: { points: MonthPoint[] }) {
  const max = Math.max(...points.flatMap((p) => [p.superqi, p.cash]), 1)
  const total = points.reduce((a, p) => a + p.superqi + p.cash, 0)
  return (
    <Card className="p-4">
      <h2 className="text-lg font-bold">إحصائيات التحصيل الشهري</h2>
      <p className="mb-4 text-xs text-muted">سوبر كي مقابل النقدي، آخر {points.length} أشهر</p>
      <div className="flex h-32 items-end justify-between gap-2" role="img"
        aria-label={`مجموع التحصيل خلال آخر ${points.length} أشهر: ${formatAmount(total)}`}>
        {points.map((p, i) => (
          <div key={p.month} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
            <div className="flex h-full w-full items-end justify-center gap-0.5" title={`${formatMonth(p.month)}: سوبر كي ${formatAmount(p.superqi)}، نقداً ${formatAmount(p.cash)}`}>
              {([['bg-primary-600', p.superqi], ['bg-bolt ring-1 ring-inset ring-unpaid', p.cash]] as const).map(([cls, v]) => (
                <div key={cls} className={`bar-grow w-full max-w-3.5 rounded-t-bar ${cls}`}
                  style={{ height: `${v ? Math.max(6, (v / max) * 100) : 0}%`, animationDelay: `${120 + i * 35}ms` }} />
              ))}
            </div>
            <span className="text-xs text-muted">{Number(p.month.slice(5))}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-primary-600" />سوبر كي</span>
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-bolt" />نقداً</span>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer py-3 font-semibold text-primary">تفاصيل الأشهر</summary>
        {points.map((p) => (
          <p key={p.month} className="py-1">{formatMonth(p.month)} · سوبر كي {formatAmount(p.superqi)} · نقداً {formatAmount(p.cash)}</p>
        ))}
      </details>
    </Card>
  )
}

/** SuperQi vs cash share of everything collected in `points`. */
export function ChannelSplit({ points }: { points: MonthPoint[] }) {
  const superqi = points.reduce((a, p) => a + p.superqi, 0)
  const cash = points.reduce((a, p) => a + p.cash, 0)
  const all = superqi + cash || 1
  const rows = [['سوبر كي', superqi, 'bg-primary-600'], ['نقداً', cash, 'bg-bolt']] as const
  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="text-lg font-bold">قنوات الدفع</h2>
      {rows.map(([label, v, cls]) => (
        <div key={label} className="flex flex-col gap-1.5">
          <div className="flex justify-between text-sm">
            <span className="font-semibold">{label}</span>
            <span className="text-muted tabular-nums">{Math.round((v / all) * 100)}% · {formatAmount(v)}</span>
          </div>
          <div className="h-2 rounded-full bg-page"><div className={`h-full rounded-full ${cls}`} style={{ width: `${(v / all) * 100}%` }} /></div>
        </div>
      ))}
    </Card>
  )
}

/** Board's «حالة المشتركين»: paid vs unpaid bills of the month as a ring. */
export function StatusDonut({ paid, unpaid, overdue }: { paid: number; unpaid: number; overdue: number }) {
  const total = paid + unpaid
  const pct = total ? Math.round((paid / total) * 100) : 0
  const C = 2 * Math.PI * 40
  return (
    <Card className="flex items-center gap-5 p-4">
      <svg viewBox="0 0 100 100" className="size-28 shrink-0 -rotate-90" role="img" aria-label={`${pct}% من الفواتير مدفوعة`}>
        <circle cx="50" cy="50" r="40" fill="none" strokeWidth="12" className="stroke-gold/60" />
        <circle cx="50" cy="50" r="40" fill="none" strokeWidth="12" strokeLinecap="round" className="stroke-primary-600"
          strokeDasharray={`${(pct / 100) * C} ${C}`} />
      </svg>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <h2 className="text-lg font-bold">حالة المشتركين</h2>
        <p className="flex items-center gap-2 text-sm"><i className="size-2.5 rounded-full bg-primary-600" />مدفوع <b className="ms-auto tabular-nums">{paid}</b></p>
        <p className="flex items-center gap-2 text-sm"><i className="size-2.5 rounded-full bg-gold" />غير مدفوع <b className="ms-auto tabular-nums">{unpaid}</b></p>
        {overdue > 0 && <p className="text-xs text-overdue">منها {overdue} متأخرة</p>}
      </div>
    </Card>
  )
}
