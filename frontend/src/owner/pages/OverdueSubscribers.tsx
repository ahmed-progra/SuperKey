import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BellRing, Banknote, Users } from 'lucide-react';
import { api } from '../api/services';
import type { OverdueSubscriber } from '../api/types';
import { useAsync, errText } from '../hooks/useAsync';
import { Alert, Button, Card, StatCard } from '../components/ui';
import { DataTable, type Column } from '../components/DataTable';
import { useToast } from '../components/Toast';
import { fmtMoney, fmtNum } from '../lib/format';

export default function OverdueSubscribers() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => api.getOverdue(), []);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const items = data?.items ?? [];
  const toggle = (id: number) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allOn = items.length > 0 && items.every((i) => sel.has(i.subscriber_id));

  async function send() {
    if (busy || !sel.size) return;
    setBusy(true); setErr(null); setMsg(null);
    try {
      const r = await api.remind({ subscriber_ids: [...sel] });
      setMsg(`تم إرسال إشعار تذكير بالسداد إلى ${r.sent_count} مشترك بنجاح`);
      toast.success('تم إرسال التذكيرات');
      setSel(new Set());
    } catch (e) { setErr(errText(e)); } finally { setBusy(false); }
  }

  const cols: Column<OverdueSubscriber>[] = [
    { key: 'c', header: '', className: 'w-10', cell: (r) => <input type="checkbox" aria-label={`تحديد ${r.full_name}`} className="h-4 w-4 accent-navy" checked={sel.has(r.subscriber_id)} onChange={() => toggle(r.subscriber_id)} /> },
    { key: 'n', header: 'المشترك', primary: true, cell: (r) => r.full_name },
    { key: 'p', header: 'رقم الهاتف', cell: (r) => <span dir="ltr" className="num">{r.phone}</span> },
    { key: 'a', header: 'المبلغ المتأخر', cell: (r) => <span className="num font-semibold text-danger">{fmtMoney(r.overdue_amount)}</span> },
    { key: 'd', header: 'مدة التأخير', cell: (r) => `${r.overdue_days} يوماً` },
    { key: 'x', header: 'إجراء', cell: (r) => <Link to={`/owner/payments/cash?subscriber=${r.subscriber_id}`}><Button size="sm" variant="outline"><Banknote className="h-3.5 w-3.5" />تحصيل نقدي</Button></Link> },
  ];
  return (
    <>
      {msg && <Alert tone="success">{msg}</Alert>}
      {err && <Alert tone="danger" title="تعذّر إرسال التذكير">{err}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard tone="danger" icon={<AlertTriangle className="h-5 w-5" />} label="إجمالي المتأخرات" value={fmtMoney(data?.total_overdue_amount ?? 0)} />
        <StatCard tone="warning" icon={<Users className="h-5 w-5" />} label="عدد المتأخرين" value={`${fmtNum(data?.total_count ?? 0)} مشتركاً`} />
      </div>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-4 w-4 accent-navy" checked={allOn} disabled={!items.length} onChange={() => setSel(allOn ? new Set() : new Set(items.map((i) => i.subscriber_id)))} />تحديد الكل ({sel.size} محدد)</label>
          <Button variant="accent" onClick={send} loading={busy} disabled={!sel.size}><BellRing className="h-4 w-4" />إرسال تذكير جماعي للمحددين</Button>
        </div>
        <DataTable columns={cols} rows={data ? items : null} rowKey={(r) => r.subscriber_id} loading={loading} error={error} onRetry={reload} emptyTitle="لا يوجد متأخرون عن السداد" emptyHint="جميع الفواتير المستحقة مسددة أو لم يحن موعدها بعد." />
      </Card>
    </>
  );
}
