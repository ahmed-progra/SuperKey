import { useState } from 'react';
import { AlertTriangle, Bell, CheckCheck, CreditCard, Upload } from 'lucide-react';
import { api } from '../api/services';
import type { AppNotification, NotificationType } from '../api/types';
import { useAsync, errText } from '../hooks/useAsync';
import { Button, Card, EmptyState, ErrorState, LoadingBlock, cx } from '../components/ui';
import { useGenerator } from '../components/GeneratorContext';
import { useToast } from '../components/Toast';

const ICON: Record<NotificationType, { i: typeof Bell; c: string }> = {
  payment: { i: CreditCard, c: 'bg-success-container text-success' },
  overdue: { i: AlertTriangle, c: 'bg-danger-container text-danger' },
  import: { i: Upload, c: 'bg-navy-soft text-navy' },
  system: { i: Bell, c: 'bg-accent-soft text-accent-dark' },
};
const TABS: { k: string; label: string; match: (n: AppNotification) => boolean }[] = [
  { k: 'all', label: 'الكل', match: () => true },
  { k: 'payment', label: 'الدفعات', match: (n) => n.type === 'payment' },
  { k: 'overdue', label: 'المتأخرين', match: (n) => n.type === 'overdue' },
  { k: 'system', label: 'النظام', match: (n) => n.type === 'system' || n.type === 'import' },
];
function ago(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return 'الآن';
  if (m < 60) return `منذ ${m} دقيقة`;
  if (m < 1440) return `منذ ${Math.round(m / 60)} ساعة`;
  return `منذ ${Math.round(m / 1440)} يوماً`;
}

export default function Notifications() {
  const toast = useToast();
  const { refreshUnread } = useGenerator();
  const { data, loading, error, status, reload } = useAsync(() => api.getNotifications(), []);
  const [tab, setTab] = useState('all');
  const [busy, setBusy] = useState(false);
  const missing = status === 404 || status === 405;

  async function readAll() {
    setBusy(true);
    try { await api.markAllNotificationsRead(); reload(); refreshUnread(); toast.success('تم تحديد الكل كمقروء'); }
    catch (e) { toast.error(errText(e)); } finally { setBusy(false); }
  }
  if (loading && !data) return <LoadingBlock />;
  if (missing) return <Card><ErrorState message="خدمة الإشعارات غير متوفرة بعد في الخادم (GET /api/generators/me/notifications). الواجهة جاهزة وستعمل فور إضافتها — انظر docs/BACKEND_INTEGRATION.md." onRetry={reload} /></Card>;
  if (error) return <Card><ErrorState message={error} onRetry={reload} /></Card>;
  const all = data ?? [];
  const cur = TABS.find((t) => t.k === tab)!;
  const list = all.filter(cur.match);
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <div className="flex gap-1 rounded-xl bg-sunken p-1" role="tablist">
          {TABS.map((t) => (
            <button key={t.k} role="tab" aria-selected={tab === t.k} onClick={() => setTab(t.k)} className={cx('rounded-xl px-3 py-1.5 text-sm font-semibold', tab === t.k ? 'bg-white text-navy shadow-sm' : 'text-ink-muted')}>
              {t.label} ({all.filter(t.match).length})
            </button>))}
        </div>
        <Button variant="outline" onClick={readAll} loading={busy} disabled={!all.some((n) => !n.read)}><CheckCheck className="h-4 w-4" />تحديد الكل كمقروء</Button>
      </div>
      {list.length === 0 ? <EmptyState title="لا توجد إشعارات" /> : (
        <ul className="divide-y divide-line">
          {list.map((n) => { const I = ICON[n.type]; return (
            <li key={n.id} className={cx('flex gap-4 p-4 sm:p-5', !n.read && 'bg-accent-soft/40')}>
              <span className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-full', I.c)}><I.i className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3"><p className="font-semibold text-navy">{n.title}{!n.read && <span className="ms-2 inline-block h-2 w-2 rounded-full bg-accent" aria-label="غير مقروء" />}</p><span className="shrink-0 text-xs text-ink-faint">{ago(n.created_at)}</span></div>
                <p className="mt-1 text-sm text-ink-muted">{n.body}</p>
              </div>
            </li>); })}
        </ul>
      )}
    </Card>
  );
}
