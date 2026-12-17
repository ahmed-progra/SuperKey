import { useCallback, useEffect, useRef, useState, type ButtonHTMLAttributes, type ComponentType, type PointerEvent, type ReactNode, type Ref } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink } from 'react-router-dom'
import type { Bill } from '../api'
import { LogoMark } from './art'
import { ripple } from './effects'
import { AlertIcon, BackIcon, SwitchIcon } from './icons'
import { errorMessage, formatAmount } from './format'
import { clearRole, getRole } from './session'
import { useBack } from './useBack'

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ')

type Variant = 'primary' | 'outline' | 'text'
const VARIANT: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary shadow-soft active:bg-primary/90 disabled:bg-primary/50',
  outline: 'bg-card text-primary ring-1 ring-inset ring-line active:bg-primary-50 disabled:text-muted',
  text: 'text-muted active:bg-line/60 disabled:opacity-50',
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  loading?: boolean
  to?: string
  size?: 'md' | 'sm'
  icon?: ReactNode
}

export function Button({ variant = 'primary', loading, to, size = 'md', icon, className, children, disabled, onPointerDown, ...rest }: ButtonProps) {
  const cls = cx(
    'relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full font-semibold select-none',
    'transition-[color,background-color,transform] duration-150 ease-(--ease-out) active:scale-97 disabled:active:scale-100',
    size === 'md' ? 'min-h-12 px-6 text-base' : 'min-h-11 px-5 text-sm',
    VARIANT[variant],
    className,
  )
  const content = (
    <>
      {loading ? <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : icon}
      {children}
    </>
  )
  if (to) return <Link to={to} className={cls} onPointerDown={ripple}>{content}</Link>
  return (
    <button type="button" className={cls} disabled={disabled || loading} aria-busy={loading || undefined} onPointerDown={(e) => { ripple(e); onPointerDown?.(e) }} {...rest}>
      {content}
    </button>
  )
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('rounded-card bg-card shadow-soft', className)}>{children}</div>
}

const PILL = {
  paid: ['مدفوعة', 'text-paid bg-paid-bg'],
  paid_cash: ['مدفوعة نقداً', 'text-paid bg-paid-bg'],
  unpaid: ['غير مدفوعة', 'text-unpaid bg-unpaid-bg'],
  overdue: ['متأخرة', 'text-overdue bg-overdue-bg'],
} as const

export function Pill({ className, children }: { className: string; children: ReactNode }) {
  return <span className={cx('inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold transition-colors duration-200', className)}>{children}</span>
}

/** Overdue comes from the API's `is_overdue`; nothing is calculated here. */
export function StatusPill({ bill, className }: { bill: Pick<Bill, 'status' | 'is_overdue'>; className?: string }) {
  const [label, color] = PILL[bill.is_overdue ? 'overdue' : bill.status]
  return <Pill className={cx(color, className)}>{label}</Pill>
}

const BANNER = { unpaid: 'bg-unpaid-bg text-unpaid', overdue: 'bg-overdue-bg text-overdue', paid: 'bg-paid-bg text-paid' }
/** Tinted one-line note (demo notice, payment error, already paid). */
export function Banner({ tone, alert, className, children }: { tone: keyof typeof BANNER; alert?: boolean; className?: string; children: ReactNode }) {
  return (
    <p role={alert ? 'alert' : undefined} className={cx('rounded-inner px-4 py-3 text-center text-sm font-medium', BANNER[tone], className)}>
      {children}
    </p>
  )
}

const AMOUNT = { sm: 'text-base', md: 'text-xl', lg: 'text-amount', xl: 'text-amount-xl' }
export function AmountText({ value, size = 'md', className, 'aria-hidden': hidden, ref }: {
  value: number; size?: keyof typeof AMOUNT; className?: string; 'aria-hidden'?: boolean; ref?: Ref<HTMLSpanElement>
}) {
  return <span ref={ref} aria-hidden={hidden} className={cx('font-bold tracking-tight whitespace-nowrap tabular-nums', AMOUNT[size], className)}>{formatAmount(value)}</span>
}

/** Icon + label + value row (bill details). */
export function InfoRow({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center gap-3 py-2">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-50 text-primary">{icon}</span>
      <span className="text-sm text-muted">{label}</span>
      <span className="ms-auto text-sm font-semibold text-ink">{value}</span>
    </div>
  )
}

/** Label + value row with a divider (pay sheet, receipt). */
export function DetailRow({ label, children, last }: { label: string; children: ReactNode; last?: boolean }) {
  return (
    <div className={cx('flex min-h-11 items-center justify-between gap-4 py-2.5', !last && 'border-b border-line')}>
      <span className="shrink-0 text-sm text-muted">{label}</span>
      <span className="text-end text-sm font-semibold">{children}</span>
    </div>
  )
}

export interface Tab { to: string; label: string; icon: ComponentType<{ size?: number; strokeWidth?: number }> }

/** Fixed bottom tab bar; each role passes its own four tabs. */
export function BottomNav({ tabs }: { tabs: Tab[] }) {
  return (
    <nav aria-label="التنقل الرئيسي"
      className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-app rounded-t-card bg-card pb-[env(safe-area-inset-bottom)] shadow-nav">
      <ul className="grid grid-cols-4">
        {tabs.map(({ to, label, icon: Icon }) => (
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

/** Pill toggles (filters, months). Scrolls sideways when they don't fit. */
export function Chips<T extends string>({ label, options, value, onChange }: {
  label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={`min-h-11 shrink-0 rounded-full px-5 text-sm font-semibold whitespace-nowrap transition-[color,background-color,transform] duration-200 ease-(--ease-out) active:scale-97 ${
            value === o.value ? 'bg-primary text-on-primary' : 'bg-card text-muted shadow-soft'}`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Text input, select and textarea share one look (owner forms, family search). */
export const inputCls = 'min-h-12 w-full rounded-inner bg-card px-4 text-base ring-1 ring-muted focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary placeholder:text-muted focus:ring-2 focus:ring-primary aria-invalid:ring-2 aria-invalid:ring-overdue focus-visible:aria-invalid:outline-solid disabled:bg-page disabled:text-muted'

/** Label wrapping its control (so it is labelled without ids), plus hint or error. */
export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      {children}
      {error ? <span role="alert" className="text-sm text-overdue">{error}</span> : hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  )
}

/** Left-to-right island for codes like AMP-1002 inside Arabic text. */
export const Ltr = ({ children }: { children: ReactNode }) => <bdi dir="ltr" translate="no">{children}</bdi>

/** The SuperQi mini-app bar: «أمبيري» and, once a side is chosen, «تبديل الحساب» back to the role choice. */
export function MiniAppBar() {
  const role = getRole()
  return (
    <div className="flex h-11 items-center justify-between px-4">
      <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
        <LogoMark className="size-6" />
        أمبيري
      </span>
      {role && (
        <Link to="/" replace onClick={clearRole}
          className="flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-semibold text-primary active:bg-line/60">
          <span className="flex h-8 items-center gap-1.5 rounded-full bg-card px-3 shadow-soft"><SwitchIcon size={16} />تبديل الحساب</span>
        </Link>
      )}
    </div>
  )
}

/** Screen header: back arrow (right side, RTL) + centered title. */
export function Header({ title, backTo = '/customer' }: { title: string; backTo?: string }) {
  const back = useBack(backTo)
  return (
    <header className="relative flex h-14 items-center justify-center px-2">
      <button type="button" onClick={back} aria-label="رجوع"
        className="absolute start-2 grid size-11 place-items-center rounded-full text-primary active:bg-line/60">
        <BackIcon />
      </button>
      <h1 className="truncate px-12 text-lg font-bold">{title}</h1>
    </header>
  )
}

export function Skeleton({ className }: { className?: string }) {
  // The default radius would win over a caller's `rounded-*` in the generated CSS, so add it only when none is given.
  return <div className={cx('skeleton bg-line/70', !className?.includes('rounded-') && 'rounded-inner', className)} />
}

const TONE = { primary: 'bg-primary-50 text-primary', overdue: 'bg-overdue-bg text-overdue' }

/** Icon + title + body card for empty, error and notice screens; `children` go below (e.g. an action). */
export function EmptyState({ icon, title, body, tone = 'primary', heading, children }: {
  icon: ReactNode; title: string; body?: string; tone?: keyof typeof TONE; heading?: boolean; children?: ReactNode
}) {
  const Title = heading ? 'h1' : 'p'
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <span className={cx('grid size-16 place-items-center rounded-full', TONE[tone])}>{icon}</span>
      <Title className="text-base font-bold">{title}</Title>
      {body && <p className="text-sm leading-6 text-muted">{body}</p>}
      {children}
    </Card>
  )
}

export function ErrorState({ error, onRetry }: { error?: Error; onRetry: () => void }) {
  return (
    <EmptyState tone="overdue" icon={<AlertIcon size={28} />} title="حدث خطأ">
      <p role="alert" className="text-sm leading-6 text-muted">
        {errorMessage(error, 'تعذّر تحميل البيانات. تحقّق من الاتصال وحاول مرة أخرى.')}
      </p>
      <Button variant="outline" size="sm" onClick={onRetry}>إعادة المحاولة</Button>
    </EmptyState>
  )
}

const DISMISS_DISTANCE = 80 // px dragged down
const DISMISS_VELOCITY = 0.5 // px/ms, a quick flick closes regardless of distance

/**
 * Bottom sheet, rendered in a portal. While open the app (#root) is inert, so focus
 * cannot leave the sheet; on close, focus returns to whatever opened it.
 * Closing (Escape, backdrop, drag down) animates out first, then calls `onClose`.
 * With `dismissible={false}` none of those close it (e.g. while a payment is running).
 */
export function Sheet({ title, onClose, dismissible = true, children }: {
  title: string; onClose: () => void; dismissible?: boolean
  /** A function receives `close`, which plays the exit animation (for a «إلغاء» button). */
  children: ReactNode | ((close: () => void) => ReactNode)
}) {
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef<{ y: number; t: number } | null>(null)
  const [closing, setClosing] = useState(false)
  const requestClose = useCallback(() => {
    if (dismissible) setClosing(true)
  }, [dismissible])

  // `onClose` runs once: on the exit animation's end, or after a timeout if no animation runs.
  const closed = useRef(false)
  const finishClose = useCallback(() => {
    if (closed.current) return
    closed.current = true
    onClose()
  }, [onClose])
  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(finishClose, 400)
    return () => clearTimeout(timer)
  }, [closing, finishClose])

  useEffect(() => {
    const root = document.getElementById('root')
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    root?.setAttribute('inert', '')
    ref.current?.focus()
    return () => {
      root?.removeAttribute('inert')
      opener?.focus()
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && requestClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [requestClose])

  const moveTo = (y: number, transition = 'none') => {
    if (!ref.current) return
    ref.current.style.transition = transition
    ref.current.style.transform = y ? `translateY(${y}px)` : ''
  }

  function onDragStart(e: PointerEvent) {
    if (!dismissible || closing || drag.current) return
    drag.current = { y: e.clientY, t: e.timeStamp }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function onDragMove(e: PointerEvent) {
    if (!drag.current) return
    const dy = e.clientY - drag.current.y
    moveTo(dy > 0 ? dy : dy / 4) // upward drag meets resistance
  }
  function onDragEnd(e: PointerEvent) {
    if (!drag.current) return
    const dy = e.clientY - drag.current.y
    const velocity = dy / Math.max(1, e.timeStamp - drag.current.t)
    drag.current = null
    if (dismissible && (dy > DISMISS_DISTANCE || velocity > DISMISS_VELOCITY)) setClosing(true)
    else moveTo(0, 'transform 200ms var(--ease-out)')
  }

  return createPortal(
    <div className="fixed inset-0 z-40 mx-auto flex max-w-app flex-col justify-end overscroll-contain">
      <div aria-hidden="true" onClick={requestClose}
        className={cx('absolute inset-0 bg-ink/45', closing ? 'animate-[fade-out_200ms_ease-out_forwards]' : 'animate-[fade-in_240ms_ease-out]')} />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} inert={closing}
        onAnimationEnd={(e) => closing && e.target === e.currentTarget && finishClose()}
        className={cx(
          'relative max-h-[calc(100dvh-env(safe-area-inset-top)-0.5rem)] overflow-y-auto overscroll-contain rounded-t-sheet bg-page px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] outline-none',
          closing ? 'animate-[sheet-down_200ms_var(--ease-out)_forwards]' : 'animate-[sheet-up_320ms_var(--ease-drawer)]',
        )}>
        <div className="cursor-grab touch-none pt-3 pb-4 select-none"
          onPointerDown={onDragStart} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}>
          <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-line" />
          <h2 className="text-center text-lg font-bold">{title}</h2>
        </div>
        {typeof children === 'function' ? children(requestClose) : children}
      </div>
    </div>,
    document.body,
  )
}

/** The live region stays mounted so screen readers announce each new message. */
export function Toast({ message }: { message: string | null }) {
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-6">
      {message && (
        <div className="max-w-[340px] animate-[fade-in_.2s] rounded-full bg-ink px-5 py-3 text-sm text-on-primary shadow-soft">
          {message}
        </div>
      )}
    </div>
  )
}
