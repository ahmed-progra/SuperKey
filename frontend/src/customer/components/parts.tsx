import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import type { Bill } from '../../api'
import { formatAmount, formatDate, formatMonth } from '../../shared/format'
import { BellIcon, BillIcon, BoltIcon, CheckIcon, FamilyIcon, HistoryIcon, HomeIcon } from '../../shared/icons'
import { GeneratorArt } from '../../shared/art'
import { AmountText, Button, Card, Pill, StatusPill } from '../../shared/ui'

const TABS = [
  { to: '/customer', label: 'الرئيسية', icon: HomeIcon },
  { to: '/customer/bills', label: 'فواتيري', icon: BillIcon },
  { to: '/customer/payments', label: 'سجل الدفعات', icon: HistoryIcon },
  { to: '/customer/family', label: 'ادفع عن أهلي', icon: FamilyIcon },
]

export function BottomNav() {
  return (
    <nav aria-label="التنقل الرئيسي"
      className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-app rounded-t-card bg-card pb-[env(safe-area-inset-bottom)] shadow-nav">
      <ul className="grid grid-cols-4">
        {TABS.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink to={to} end
              className={({ isActive }) =>
                `flex min-h-16 flex-col items-center justify-center gap-1 text-xs ${isActive ? 'font-bold text-primary' : 'text-muted'}`}>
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

// Survives Home remounts, so the badge pops only when the count goes up (e.g. 2 → 3 after paying).
let lastUnread: number | undefined

export function HomeHeader({ name, unread }: { name: string; unread: number }) {
  const pop = lastUnread !== undefined && unread > lastUnread
  useEffect(() => {
    lastUnread = unread
  }, [unread])
  return (
    <header className="flex items-center gap-3 pt-2 pb-5">
      <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-50 text-lg font-bold text-primary">
        {name.trim().charAt(0)}
      </span>
      <div className="min-w-0">
        <p className="text-sm text-muted">مرحباً</p>
        <h1 className="truncate text-lg font-bold">{name}</h1>
      </div>
      <Link to="/customer/notifications" aria-label={unread ? `الإشعارات، ${unread} غير مقروءة` : 'الإشعارات'}
        className="relative ms-auto grid size-11 place-items-center rounded-full bg-card text-ink shadow-soft">
        <BellIcon />
        {unread > 0 && (
          <span className={`${pop ? 'badge-pop ' : ''}absolute -top-0.5 -end-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-overdue px-1 text-xs font-bold text-on-primary ring-2 ring-page`}>
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </Link>
    </header>
  )
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const COUNT_UP_MS = 350

/**
 * Hero amount counting up from 0 with an ease-out curve; instant under reduced motion.
 * Frames write the text straight to the DOM (no re-render per frame), like Magic UI's NumberTicker.
 * Screen readers get the final amount once, from the sr-only copy.
 */
function CountUpAmount({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || reducedMotion()) return
    el.textContent = formatAmount(0) // before the first paint, so the final value never flashes
    const start = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / COUNT_UP_MS)
      el.textContent = formatAmount(Math.round(value * (1 - (1 - t) ** 3)))
      if (t < 1) frame = requestAnimationFrame(tick)
    })
    return () => {
      cancelAnimationFrame(frame)
      el.textContent = formatAmount(value)
    }
  }, [value])
  return (
    <>
      <AmountText ref={ref} value={value} size="lg" className="mt-1 block" aria-hidden />
      <span className="sr-only">{formatAmount(value)}</span>
    </>
  )
}

/** Amount due this month. Replaces the board's SuperQi balance card: the API has no wallet balance. */
export function DueHeroCard({ bill }: { bill?: Bill }) {
  const due = bill?.status === 'unpaid'
  return (
    <section className="relative overflow-hidden rounded-card bg-primary-600 p-5 text-on-primary shadow-soft">
      <span aria-hidden="true" className="absolute -top-10 -start-10 size-36 rounded-full bg-on-primary/8" />
      <span aria-hidden="true" className="absolute -bottom-14 end-6 size-32 rounded-full bg-gold/15" />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-sm">المستحق هذا الشهر</p>
          {due ? (
            <CountUpAmount value={bill.total} />
          ) : (
            <p className="mt-2 text-lg font-bold">{bill ? 'لا يوجد مبلغ مستحق' : 'لا توجد فاتورة لهذا الشهر بعد'}</p>
          )}
        </div>
        <span className="grid size-11 place-items-center rounded-full bg-on-primary/15 text-bolt">
          <BoltIcon fill="currentColor" stroke="none" />
        </span>
      </div>
      {bill && (
        <p className="relative mt-3 text-sm">
          {due
            ? <>تاريخ الاستحقاق <span className="font-semibold">{formatDate(bill.due_date)}</span>{bill.is_overdue && ' · متأخرة'}</>
            : `تم دفع فاتورة ${formatMonth(bill.month)}`}
        </p>
      )}
    </section>
  )
}

export function GeneratorThumb({ className }: { className: string }) {
  return (
    <div className={`grid shrink-0 place-items-center overflow-hidden rounded-inner bg-page ${className}`}>
      <GeneratorArt className="w-[88%]" />
    </div>
  )
}

function statusLine(bill: Bill): ReactNode {
  if (bill.is_overdue) return <span className="text-overdue">متأخرة · كان الاستحقاق {formatDate(bill.due_date)}</span>
  if (bill.status === 'unpaid') return <span className="text-unpaid">مستحق الدفع قبل {formatDate(bill.due_date)}</span>
  return <span className="text-paid">{bill.status === 'paid_cash' ? 'مدفوعة نقداً' : 'مدفوعة'}</span>
}

/** Home: the current bill with a pay button. */
export function CurrentBillCard({ bill }: { bill: Bill }) {
  return (
    <Card className="flex gap-3 p-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link to={`/customer/bills/${bill.id}`} className="-my-2.5 flex min-h-11 items-center font-bold leading-6">
          {bill.generator_name}
        </Link>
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
    <Link to={`/customer/bills/${bill.id}`} className="pressable block rounded-card">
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

/** Last 6 bills, oldest → newest (RTL puts the oldest on the right). Unpaid months are light bars. */
export function PaymentsChart({ bills }: { bills: Bill[] }) {
  const last = bills.slice(0, 6).reverse()
  const max = Math.max(...last.map((b) => b.total), 1)
  const paidCount = last.filter((b) => b.status !== 'unpaid').length
  return (
    <Card className="p-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold">إحصائيات الدفع</h2>
        <Pill className="bg-primary-50 text-paid">{paidCount} من {last.length} مدفوعة</Pill>
      </div>
      <div className="flex h-32 items-end justify-between gap-2" role="img"
        aria-label={`آخر ${last.length} فواتير: ${paidCount} مدفوعة`}>
        {last.map((b, i) => {
          const paid = b.status !== 'unpaid'
          const latest = i === last.length - 1
          return (
            <div key={b.id} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <div
                className={`bar-grow w-full max-w-7 rounded-t-bar ${!paid ? 'bg-primary-50' : latest ? 'bg-bolt' : 'bg-primary-600'}`}
                style={{ height: `${Math.max(12, (b.total / max) * 100)}%`, animationDelay: `${120 + i * 35}ms` }}
                title={`${formatMonth(b.month)}: ${formatAmount(b.total)}`}
              />
              <span className="text-xs text-muted">{Number(b.month.slice(5))}</span>
            </div>
          )
        })}
      </div>
      <div className="mt-3 flex gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-primary-600" />مدفوعة</span>
        <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-full bg-primary-50 ring-1 ring-line" />غير مدفوعة</span>
      </div>
    </Card>
  )
}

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

/** Receipt success mark: the disc scales in, the check draws, then CSS-only confetti. */
export function SuccessCheck() {
  return (
    <div className="relative mx-auto grid size-40 place-items-center" aria-hidden="true">
      {CONFETTI.map((p, i) => (
        <i key={i}
          className={`absolute h-2.5 w-1 rounded-full opacity-0 animate-[confetti-pop_340ms_var(--ease-out)_forwards] ${p.c}`}
          style={{ '--dx': p.dx, '--dy': p.dy, '--r': p.r, animationDelay: `${300 + i * 15}ms` } as CSSProperties} />
      ))}
      <span className="grid size-28 place-items-center rounded-full bg-primary-50">
        <span className="grid size-20 animate-[check-in_300ms_var(--ease-out)] place-items-center rounded-full bg-primary-600 text-on-primary shadow-check">
          <CheckIcon size={40} strokeWidth={2.6} className="check-draw" />
        </span>
      </span>
    </div>
  )
}
