import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { AlertTriangle, Inbox, Loader2, X } from 'lucide-react';
import type { BillStatus, PaymentMethod, PaymentStatus, SubscriberStatus, LineType } from '../api/types';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cx('animate-spin', className ?? 'h-5 w-5')} aria-hidden />;
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'accent' | 'outline' | 'ghost' | 'danger'; loading?: boolean; size?: 'sm' | 'md' };
export function Button({ variant = 'primary', loading, size = 'md', className, children, disabled, ...rest }: BtnProps) {
  const v = {
    primary: 'bg-navy text-white hover:bg-navy-container',
    accent: 'bg-accent text-accent-on hover:brightness-95',
    outline: 'border border-line bg-white text-navy hover:bg-sunken',
    ghost: 'text-navy hover:bg-sunken',
    danger: 'bg-danger text-white hover:brightness-110',
  }[variant];
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      className={cx('inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-accent', size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm', v, className)}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}

export function Field({ label, error, hint, required, children }: { label: string; error?: string; hint?: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-ink-muted">
        {label} {required && <span className="text-danger">*</span>}
      </span>
      {children}
      {error ? <span role="alert" className="mt-1 block text-xs text-danger">{error}</span> : hint ? <span className="mt-1 block text-xs text-ink-faint">{hint}</span> : null}
    </label>
  );
}
export function Input({ invalid, className, ...r }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input {...r} className={cx('field', invalid && 'field-error', className)} />;
}
export function Select({ invalid, className, children, ...r }: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return <select {...r} className={cx('field', invalid && 'field-error', className)}>{children}</select>;
}
export function Textarea({ className, ...r }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...r} className={cx('field', className)} />;
}
export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-line bg-canvas p-4">
      <div>
        <p className="text-sm font-semibold">{label}</p>
        {description && <p className="mt-0.5 text-xs text-ink-muted">{description}</p>}
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
        className={cx('relative h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-navy' : 'bg-line')}>
        <span className={cx('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'right-0.5' : 'right-[22px]')} />
      </button>
    </div>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('card', className)}>{children}</div>;
}
export function SectionHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
      <div>
        <h2 className="text-base font-bold text-navy">{title}</h2>
        {subtitle && <p className="text-xs text-ink-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

const TONES = {
  success: 'bg-success-container text-success-on',
  warning: 'bg-warning-container text-warning-on',
  danger: 'bg-danger-container text-danger-on',
  neutral: 'bg-sunken text-ink-muted',
  gold: 'bg-accent-soft text-accent-dark',
  navy: 'bg-navy-soft text-navy',
};
export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', TONES[tone])}>{children}</span>;
}
export const BillBadge = ({ s }: { s: BillStatus }) => {
  const m = { paid: ['success', 'مدفوعة'], pending: ['warning', 'قيد الانتظار'], overdue: ['danger', 'متأخرة'], partial: ['gold', 'مدفوعة جزئياً'] } as const;
  return <Badge tone={m[s][0]}>{m[s][1]}</Badge>;
};
export const PayBadge = ({ s }: { s: PaymentStatus }) => {
  const m = { confirmed: ['success', 'مؤكدة'], pending: ['warning', 'معلّقة'], failed: ['danger', 'فاشلة'] } as const;
  return <Badge tone={m[s][0]}>{m[s][1]}</Badge>;
};
export const SubBadge = ({ s }: { s: SubscriberStatus }) => <Badge tone={s === 'active' ? 'success' : 'neutral'}>{s === 'active' ? 'نشط' : 'موقوف مؤقتاً'}</Badge>;
export const LineBadge = ({ t }: { t: LineType }) => <Badge tone={t === 'golden' ? 'gold' : 'navy'}>{t === 'golden' ? 'ذهبي' : 'عادي'}</Badge>;
export const METHOD_LABEL: Record<PaymentMethod, string> = { cash: 'نقدي يدوي', zaincash: 'زين كاش', card: 'بطاقة مصرفية' };
export const MethodBadge = ({ m }: { m: PaymentMethod }) => <Badge tone={m === 'cash' ? 'warning' : 'navy'}>{METHOD_LABEL[m]}</Badge>;

export function LoadingBlock({ label = 'جارٍ التحميل…' }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-3 py-16 text-ink-muted">
      <Spinner className="h-7 w-7 text-accent" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-danger-container text-danger"><AlertTriangle className="h-6 w-6" /></span>
      <p className="max-w-md text-sm text-ink-muted">{message}</p>
      {onRetry && <Button variant="outline" onClick={onRetry}>إعادة المحاولة</Button>}
    </div>
  );
}
export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 py-14 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-sunken text-ink-faint"><Inbox className="h-6 w-6" /></span>
      <p className="font-semibold text-navy">{title}</p>
      {hint && <p className="max-w-sm text-sm text-ink-muted">{hint}</p>}
      {action}
    </div>
  );
}
export function Alert({ tone, title, children }: { tone: 'success' | 'danger' | 'warning' | 'info'; title?: string; children?: ReactNode }) {
  const t = { success: 'bg-success-container text-success-on border-success/30', danger: 'bg-danger-container text-danger-on border-danger/30', warning: 'bg-warning-container text-warning-on border-warning/30', info: 'bg-navy-soft text-navy border-navy/20' }[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('anim-in rounded-xl border p-4 text-sm', t)}>
      {title && <p className="font-bold">{title}</p>}
      {children && <div className={title ? 'mt-1' : ''}>{children}</div>}
    </div>
  );
}

export function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-navy/50" onClick={onClose} />
      <div className="anim-in relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-pop">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-bold text-navy">{title}</h2>
          <button onClick={onClose} aria-label="إغلاق" className="rounded-xl p-1 text-ink-muted hover:bg-sunken"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function StatCard({ label, value, sub, icon, tone = 'navy' }: { label: string; value: string; sub?: ReactNode; icon: ReactNode; tone?: 'navy' | 'gold' | 'warning' | 'danger' | 'success' }) {
  const c = { navy: 'bg-navy-soft text-navy', gold: 'bg-accent-soft text-accent-dark', warning: 'bg-warning-container text-warning', danger: 'bg-danger-container text-danger', success: 'bg-success-container text-success' }[tone];
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-ink-muted">{label}</p>
          <p className="num mt-2 truncate font-display text-2xl font-bold text-navy">{value}</p>
          {sub && <div className="mt-1 text-xs text-ink-muted">{sub}</div>}
        </div>
        <span className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-xl', c)}>{icon}</span>
      </div>
    </Card>
  );
}
