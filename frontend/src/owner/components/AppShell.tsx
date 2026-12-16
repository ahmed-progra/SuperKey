import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, Navigate } from 'react-router-dom';
import { signOut } from '../../shared/session';
import { AlertTriangle, Bell, Menu, Receipt, FileText, LayoutDashboard, Users, Upload, Tag, Wallet, Banknote, Zap, PlusCircle, X, FlaskConical, LogOut } from 'lucide-react';
import { useGenerator } from './GeneratorContext';
import { ErrorState, LoadingBlock, cx } from './ui';
import { USE_MOCK } from '../api/config';

export const NAV = [
  { to: '/owner', label: 'لوحة التحكم', icon: LayoutDashboard, end: true },
  { to: '/owner/subscribers', label: 'إدارة المشتركين', icon: Users },
  { to: '/owner/import', label: 'استيراد ملف إكسل', icon: Upload },
  { to: '/owner/pricing', label: 'التسعيرة الشهرية', icon: Tag },
  { to: '/owner/bills/generate', label: 'إصدار الفواتير الشهرية', icon: Receipt },
  { to: '/owner/bills', label: 'إدارة الفواتير', icon: FileText },
  { to: '/owner/payments', label: 'إدارة الدفعات', icon: Wallet },
  { to: '/owner/payments/cash', label: 'الدفع النقدي اليدوي', icon: Banknote },
  { to: '/owner/overdue', label: 'المتأخرين عن السداد', icon: AlertTriangle },
  { to: '/owner/notifications', label: 'الإشعارات', icon: Bell },
] as const;

function Brand() {
  return (
    <div className="flex items-center gap-3 px-5 py-5">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-accent-on"><Zap className="h-6 w-6" fill="currentColor" /></span>
      <div>
        <p className="font-display text-xl font-bold leading-tight text-white">أمبيري</p>
        <p className="text-xs text-navy-light">بوابة مالك المولدة</p>
      </div>
    </div>
  );
}

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const { unread } = useGenerator();
  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4" aria-label="التنقل الرئيسي">
      {NAV.map(({ to, label, icon: I, ...r }) => (
        <NavLink key={to} to={to} end={'end' in r} onClick={onNavigate}
          className={({ isActive }) => cx('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition', isActive ? 'bg-accent text-accent-on' : 'text-navy-soft hover:bg-white/10')}>
          <I className="h-5 w-5 shrink-0" />
          <span className="flex-1">{label}</span>
          {to === '/owner/notifications' && unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-bold text-white">{unread}</span>}
        </NavLink>
      ))}
      <NavLink to="/owner/register" onClick={onNavigate} className={({ isActive }) => cx('mt-3 flex items-center gap-3 rounded-xl border border-white/20 px-3 py-2.5 text-sm font-medium', isActive ? 'bg-accent text-accent-on' : 'text-navy-soft hover:bg-white/10')}>
        <PlusCircle className="h-5 w-5" /> تسجيل مولدة جديدة
      </NavLink>
      <NavLink to="/" replace onClick={signOut} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-navy-soft hover:bg-white/10">
        <LogOut className="h-5 w-5" /> تسجيل الخروج
      </NavLink>
    </nav>
  );
}

export function AppShell() {
  const { generator, loading, error, reload, unread } = useGenerator();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);

  const title = NAV.find((n) => n.to === loc.pathname)?.label ?? (loc.pathname === '/owner/register' ? 'تسجيل مولدة' : 'أمبيري');

  if (loading) return <div className="grid min-h-screen place-items-center"><LoadingBlock label="جارٍ تحميل بيانات المولدة…" /></div>;
  if (error) return <div className="grid min-h-screen place-items-center"><ErrorState message={error} onRetry={reload} /></div>;
  if (!generator && loc.pathname !== '/owner/register') return <Navigate to="/owner/register" replace />;

  return (
    <div className="min-h-screen lg:flex">
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-[260px] flex-col bg-navy lg:flex"><Brand /><SideNav /></aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy/60" onClick={() => setOpen(false)} />
          <aside className="anim-in absolute inset-y-0 start-0 flex w-[280px] max-w-[85vw] flex-col bg-navy" aria-label="القائمة الجانبية">
            <button onClick={() => setOpen(false)} aria-label="إغلاق القائمة" className="absolute end-3 top-4 rounded-xl p-1 text-white hover:bg-white/10"><X className="h-5 w-5" /></button>
            <Brand /><SideNav onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
      <div className="min-w-0 flex-1 lg:ms-[260px]">
        {USE_MOCK && (
          <div className="flex items-center justify-center gap-2 bg-accent-soft px-4 py-1.5 text-center text-xs font-semibold text-accent-dark">
            <FlaskConical className="h-4 w-4 shrink-0" /> وضع المعاينة: البيانات تجريبية ومحفوظة في متصفحك فقط (ليست بيانات حقيقية)
          </div>
        )}
        <header className="sticky top-0 z-20 flex h-[72px] items-center gap-3 border-b border-line bg-white px-4 sm:px-6">
          <button onClick={() => setOpen(true)} aria-label="فتح القائمة" className="rounded-xl p-2 text-navy hover:bg-sunken lg:hidden"><Menu className="h-6 w-6" /></button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-lg font-bold text-navy sm:text-xl">{title}</h1>
            {generator && <p className="truncate text-xs text-ink-muted">{generator.name} — {generator.area} ({generator.capacity_kva} KVA)</p>}
          </div>
          <NavLink to="/owner/notifications" aria-label="الإشعارات" className="relative rounded-xl p-2 text-navy hover:bg-sunken">
            <Bell className="h-5 w-5" />
            {unread > 0 && <span className="absolute end-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{unread}</span>}
          </NavLink>
          {generator && (
            <div className="hidden items-center gap-3 border-s border-line ps-4 sm:flex">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-navy text-sm font-bold text-white">{generator.owner_name.charAt(0)}</span>
              <div className="leading-tight"><p className="text-sm font-semibold">{generator.owner_name}</p><p className="text-xs text-ink-muted">مالك المولدة</p></div>
            </div>
          )}
        </header>
        <main className="mx-auto max-w-[1200px] space-y-6 p-4 sm:p-6"><Outlet /></main>
      </div>
    </div>
  );
}
