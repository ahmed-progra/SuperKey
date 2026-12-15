import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ApiError, type Bill } from '../api'
import { AlertIcon, BackIcon, CloseIcon } from './icons'
import { formatAmount } from './format'

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ')

/* ---------- Button ---------- */

type Variant = 'primary' | 'outline' | 'text'
const VARIANT: Record<Variant, string> = {
  primary: 'bg-primary text-white shadow-soft active:bg-primary/90 disabled:bg-primary/50',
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

export function Button({ variant = 'primary', loading, to, size = 'md', icon, className, children, disabled, ...rest }: ButtonProps) {
  const cls = cx(
    'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors select-none',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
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
  if (to) return <Link to={to} className={cls}>{content}</Link>
  return (
    <button type="button" className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {content}
    </button>
  )
}

/* ---------- Card ---------- */

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('rounded-card bg-card shadow-soft', className)}>{children}</div>
}

/* ---------- StatusPill ---------- */

const PILL = {
  paid: ['مدفوعة', 'text-paid bg-paid-bg'],
  paid_cash: ['مدفوعة نقداً', 'text-paid bg-paid-bg'],
  unpaid: ['غير مدفوعة', 'text-unpaid bg-unpaid-bg'],
  overdue: ['متأخرة', 'text-overdue bg-overdue-bg'],
} as const

/** Overdue comes from the API's `is_overdue`; nothing is calculated here. */
export function StatusPill({ bill, className }: { bill: Pick<Bill, 'status' | 'is_overdue'>; className?: string }) {
  const [label, color] = PILL[bill.is_overdue ? 'overdue' : bill.status]
  return <span className={cx('inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold', color, className)}>{label}</span>
}

/* ---------- AmountText ---------- */

const AMOUNT = { sm: 'text-base', md: 'text-xl', lg: 'text-[28px]', xl: 'text-[36px]' }
export function AmountText({ value, size = 'md', className }: { value: number; size?: keyof typeof AMOUNT; className?: string }) {
  return <span className={cx('font-bold tracking-tight whitespace-nowrap', AMOUNT[size], className)}>{formatAmount(value)}</span>
}

/* ---------- InfoRow ---------- */

export function InfoRow({ icon, label, value }: { icon?: ReactNode; label: string; value: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center gap-3 py-2">
      {icon && <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-50 text-primary">{icon}</span>}
      <span className="text-sm text-muted">{label}</span>
      <span className="ms-auto text-sm font-semibold text-ink">{value}</span>
    </div>
  )
}

/** Left-to-right island for codes like AMP-1002 inside Arabic text. */
export const Ltr = ({ children }: { children: ReactNode }) => <bdi dir="ltr">{children}</bdi>

/* ---------- Headers ---------- */

/** The SuperQi mini-app bar (README: back, «أمبيري», close). Close returns to the entry screen. */
export function MiniAppBar() {
  return (
    <div className="flex h-11 items-center justify-between px-4">
      <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
        <img src="/assets/logo-mark.png" alt="" className="size-6 rounded-md" />
        أمبيري
      </span>
      <Link to="/" aria-label="إغلاق التطبيق المصغر"
        className="grid size-11 place-items-center rounded-full text-muted active:bg-line/60">
        <span className="grid size-8 place-items-center rounded-full bg-card shadow-soft"><CloseIcon size={16} /></span>
      </Link>
    </div>
  )
}

/** Screen header: back arrow (right side, RTL) + centered title. */
export function Header({ title, backTo, end }: { title: string; backTo?: string; end?: ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const back = () => {
    // Deep link with no history → go to the given fallback.
    if (location.key !== 'default') navigate(-1)
    else navigate(backTo ?? '/customer')
  }
  return (
    <header className="relative flex h-14 items-center justify-center px-2">
      <button type="button" onClick={back} aria-label="رجوع"
        className="absolute start-2 grid size-11 place-items-center rounded-full text-primary active:bg-line/60">
        <BackIcon />
      </button>
      <h1 className="truncate px-12 text-lg font-bold">{title}</h1>
      {end && <div className="absolute end-2">{end}</div>}
    </header>
  )
}

/* ---------- States ---------- */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-inner bg-line/70', className)} />
}

export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-primary-50 text-primary">{icon}</span>
      <p className="text-base font-bold">{title}</p>
      {body && <p className="text-sm leading-6 text-muted">{body}</p>}
      {action}
    </Card>
  )
}

export function ErrorState({ error, onRetry }: { error?: Error; onRetry: () => void }) {
  const message = error instanceof ApiError && error.code !== 'SERVER_ERROR'
    ? error.message
    : 'تعذّر تحميل البيانات. تحقّق من الاتصال وحاول مرة أخرى.'
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-10 text-center" >
      <span className="grid size-16 place-items-center rounded-full bg-overdue-bg text-overdue"><AlertIcon size={28} /></span>
      <p className="text-base font-bold">حدث خطأ</p>
      <p role="alert" className="text-sm leading-6 text-muted">{message}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>إعادة المحاولة</Button>
    </Card>
  )
}

/* ---------- Sheet ---------- */

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-40 mx-auto flex max-w-[390px] flex-col justify-end">
      <div className="absolute inset-0 animate-[fade-in_.2s_ease-out] bg-ink/45" onClick={onClose} aria-hidden="true" />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        className="relative animate-[sheet-up_.28s_cubic-bezier(.2,.8,.2,1)] rounded-t-[28px] bg-page px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] outline-none">
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-line" />
        <h2 className="mb-4 text-center text-lg font-bold">{title}</h2>
        {children}
      </div>
    </div>
  )
}

/* ---------- Toast ---------- */

export function Toast({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div role="status" className="fixed inset-x-0 bottom-24 z-50 mx-auto w-fit max-w-[340px] animate-[fade-in_.2s] rounded-full bg-ink px-5 py-3 text-sm text-white shadow-soft">
      {message}
    </div>
  )
}
