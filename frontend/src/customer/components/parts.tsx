import type { CSSProperties, ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import type { Bill } from '../../api'
import { formatAmount, formatDate, formatMonth } from '../../shared/format'
import { BellIcon, BillIcon, FamilyIcon, HistoryIcon, HomeIcon } from '../../shared/icons'
import { AmountText, Button, Card, StatusPill } from '../../shared/ui'

/* ---------- BottomNav ---------- */

const TABS = [
  { to: '/customer', label: 'الرئيسية', icon: HomeIcon },
  { to: '/customer/bills', label: 'فواتيري', icon: BillIcon },
  { to: '/customer/payments', label: 'سجل الدفعات', icon: HistoryIcon },
  { to: '/customer/family', label: 'ادفع عن أهلي', icon: FamilyIcon },
]

export function BottomNav() {
  return (
    <nav aria-label="التنقل الرئيسي"
      className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[390px] rounded-t-[22px] bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_20px_rgba(29,42,36,.07)]">
      <ul className="grid grid-cols-4">
        {TABS.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink to={to} end
              className={({ isActive }) =>
                `flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] ${isActive ? 'font-bold text-primary' : 'text-muted'}`}>
              {({ isActive }) => (
                <>
                  <span className={`grid h-7 w-12 place-items-center rounded-full ${isActive ? 'bg-primary-50' : ''}`}>
                    <Icon size={21} strokeWidth={isActive ? 2.2 : 1.8} />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/* ---------- Home header ---------- */

export function HomeHeader({ name, unread }: { name: string; unread: number }) {
  return (
    <header className="flex items-center gap-3 pt-2 pb-5">
      <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-50 text-lg font-bold text-primary">
        {name.trim().charAt(0)}
      </span>
      <div className="min-w-0">
        <p className="text-sm text-muted">مرحباً</p>
        <p className="truncate text-lg font-bold">{name}</p>
      </div>
      <Link to="/customer/notifications" aria-label={unread ? `الإشعارات، ${unread} غير مقروءة` : 'الإشعارات'}
        className="relative ms-auto grid size-11 place-items-center rounded-full bg-card text-ink shadow-soft">
        <BellIcon />
        {unread > 0 && (
          <span className="absolute -top-0.5 -end-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-overdue px-1 text-[11px] font-bold text-white ring-2 ring-page">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </Link>
    </header>
  )
}

/* ---------- Hero: amount due this month (replaces the board's balance card) ---------- */

export function DueHeroCard({ bill }: { bill?: Bill }) {
  const paid = bill && bill.status !== 'unpaid'
  return (
    <section className="relative overflow-hidden rounded-card bg-primary-600 p-5 text-white shadow-soft">
      <span aria-hidden="true" className="absolute -top-10 -start-10 size-36 rounded-full bg-white/8" />
      <span aria-hidden="true" className="absolute -bottom-14 end-6 size-32 rounded-full bg-gold/15" />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-white/80">المستحق هذا الشهر</p>
          {bill ? (
            <p className="mt-1 text-[30px] font-bold tracking-tight">{formatAmount(paid ? 0 : bill.total)}</p>
          ) : (
            <p className="mt-2 text-base font-semibold">لا توجد فاتورة لهذا الشهر بعد</p>
          )}
        </div>
        <span className="grid size-11 place-items-center rounded-full bg-white/15 text-bolt">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>
        </span>
      </div>
      {bill && (
        <p className="relative mt-3 text-sm text-white/85">
          {paid
            ? `تم دفع فاتورة ${formatMonth(bill.month)}`
            : <>تاريخ الاستحقاق <span className="font-semibold text-white">{formatDate(bill.due_date)}</span>{bill.is_overdue && ' · متأخرة'}</>}
        </p>
      )}
    </section>
  )
}

/* ---------- Generator image ---------- */

export function GeneratorThumb({ className = 'size-20' }: { className?: string }) {
  return (
    <div className={`grid shrink-0 place-items-center overflow-hidden rounded-inner bg-page ${className}`}>
      <img src="/assets/generator.png" alt="" className="w-[88%] object-contain img-soft" />
    </div>
  )
}

/* ---------- Bill cards ---------- */

function statusLine(bill: Bill): ReactNode {
  if (bill.is_overdue) return <span className="text-overdue">متأخرة — كان الاستحقاق {formatDate(bill.due_date)}</span>
  if (bill.status === 'unpaid') return <span className="text-unpaid">مستحق الدفع قبل {formatDate(bill.due_date)}</span>
  return <span className="text-paid">{bill.status === 'paid_cash' ? 'مدفوعة نقداً' : 'مدفوعة'}</span>
}

/** Home: the current bill with a pay button. */
export function CurrentBillCard({ bill }: { bill: Bill }) {
  return (
    <Card className="flex gap-3 p-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link to={`/customer/bills/${bill.id}`} className="font-bold leading-6">{bill.generator_name}</Link>
        <p className="text-xs font-medium">{statusLine(bill)}</p>
        <AmountText value={bill.total} size="md" className="mt-1" />
        {bill.status === 'unpaid' ? (
          <Button to={`/customer/pay/${bill.id}`} size="sm" className="mt-2 w-full">ادفع الآن</Button>
        ) : (
          <Button to={`/customer/bills/${bill.id}`} variant="outline" size="sm" className="mt-2 w-full">عرض الفاتورة</Button>
        )}
      </div>
      <GeneratorThumb className="w-28 self-stretch" />
    </Card>
  )
}

/** Bills list row. */
export function BillRow({ bill }: { bill: Bill }) {
  return (
    <Link to={`/customer/bills/${bill.id}`} className="block rounded-card focus-visible:outline-2 focus-visible:outline-primary">
      <Card className="flex items-center gap-3 p-3">
        <GeneratorThumb className="size-16" />
        <div className="min-w-0 flex-1">
          <p className="font-bold">{formatMonth(bill.month)}</p>
          <p className="truncate text-xs text-muted">{bill.generator_name}</p>
          <AmountText value={bill.total} size="sm" className="mt-1 block" />
        </div>
        <StatusPill bill={bill} className="self-start" />
      </Card>
    </Link>
  )
}

/* ---------- Filter pills ---------- */

export function FilterPills<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label="تصفية الفواتير" className="flex gap-2">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={`min-h-11 rounded-full px-5 text-sm font-semibold transition-colors ${
            value === o.value ? 'bg-primary text-white' : 'bg-card text-muted shadow-soft'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ---------- Payments chart: last 6 bills, unpaid months as light bars ---------- */

export function PaymentsChart({ bills }: { bills: Bill[] }) {
  const last = bills.slice(0, 6).reverse() // oldest → newest; RTL puts the oldest on the right
  const max = Math.max(...last.map((b) => b.total), 1)
  const paidCount = last.filter((b) => b.status !== 'unpaid').length
  return (
    <Card className="p-4">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-bold">إحصائيات الدفع</h3>
        <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-paid">
          {paidCount} من {last.length} مدفوعة
        </span>
      </div>
      <div className="flex h-32 items-end justify-between gap-2" role="img"
        aria-label={`آخر ${last.length} فواتير: ${paidCount} مدفوعة`}>
        {last.map((b, i) => {
          const paid = b.status !== 'unpaid'
          const latest = i === last.length - 1
          return (
            <div key={b.id} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <div
                className={`w-full max-w-7 rounded-t-[8px] rounded-b-[4px] ${!paid ? 'bg-primary-50' : latest ? 'bg-bolt' : 'bg-primary-600'}`}
                style={{ height: `${Math.max(12, (b.total / max) * 100)}%` }}
                title={`${formatMonth(b.month)}: ${formatAmount(b.total)}`}
              />
              <span className="text-[11px] text-muted">{Number(b.month.slice(5))}</span>
            </div>
          )
        })}
      </div>
      <div className="mt-3 flex gap-4 text-[11px] text-muted">
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-primary-600" />مدفوعة</span>
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-primary-50 ring-1 ring-line" />غير مدفوعة</span>
      </div>
    </Card>
  )
}

/* ---------- Success check with CSS confetti ---------- */

const CONFETTI = [
  { dx: '-74px', dy: '-58px', r: '30deg', c: 'bg-bolt' },
  { dx: '70px', dy: '-64px', r: '-40deg', c: 'bg-primary-600' },
  { dx: '-92px', dy: '6px', r: '70deg', c: 'bg-primary' },
  { dx: '90px', dy: '0px', r: '-20deg', c: 'bg-gold' },
  { dx: '-60px', dy: '62px', r: '15deg', c: 'bg-gold' },
  { dx: '64px', dy: '58px', r: '55deg', c: 'bg-bolt' },
  { dx: '-14px', dy: '-86px', r: '80deg', c: 'bg-overdue/70' },
  { dx: '20px', dy: '84px', r: '-60deg', c: 'bg-primary-600' },
  { dx: '-100px', dy: '-30px', r: '10deg', c: 'bg-primary-600' },
  { dx: '102px', dy: '34px', r: '45deg', c: 'bg-primary' },
]

export function SuccessCheck() {
  return (
    <div className="relative mx-auto grid size-40 place-items-center" aria-hidden="true">
      {CONFETTI.map((p, i) => (
        <i key={i}
          className={`absolute h-2.5 w-1 rounded-full opacity-0 animate-[confetti-pop_.7s_ease-out_forwards] ${p.c}`}
          style={{ '--dx': p.dx, '--dy': p.dy, '--r': p.r, animationDelay: `${120 + i * 25}ms` } as CSSProperties} />
      ))}
      <span className="grid size-28 place-items-center rounded-full bg-primary-50">
        <span className="grid size-20 animate-[check-in_.45s_ease-out] place-items-center rounded-full bg-primary-600 text-white shadow-[0_10px_24px_rgba(62,111,76,.35)]">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
        </span>
      </span>
    </div>
  )
}
