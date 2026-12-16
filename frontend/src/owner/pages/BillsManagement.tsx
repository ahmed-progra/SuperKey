import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Banknote, Plus, Receipt, Search } from 'lucide-react';
import { api } from '../api/services';
import type { Bill, BillStatus } from '../api/types';
import { useAsync, useDebounced, errText } from '../hooks/useAsync';
import { BillBadge, Button, Card, Input, LineBadge, Select } from '../components/ui';
import { DataTable, type Column } from '../components/DataTable';
import { useToast } from '../components/Toast';
import { fmtDate, fmtMoney, fmtMonth } from '../lib/format';

export default function BillsManagement() {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const q = useDebounced(search);
  const { data, loading, error, reload } = useAsync(() => api.getBills({ search: q, status: status as BillStatus | '' }), [q, status]);
  const [sending, setSending] = useState<number | null>(null);

  async function remind(b: Bill) {
    if (sending) return;
    setSending(b.id);
    try { await api.remind({ subscriber_ids: [b.subscriber_id] }); toast.success(`تم إرسال تذكير إلى ${b.subscriber_name}`); }
    catch (e) { toast.error(errText(e)); } finally { setSending(null); }
  }

  const cols: Column<Bill>[] = [
    { key: 'no', header: 'رقم الفاتورة', cell: (b) => <span className="font-mono text-xs">{b.invoice_no}</span> },
    { key: 'sub', header: 'المشترك', primary: true, cell: (b) => <>{b.subscriber_name} <span className="ms-1"><LineBadge t={b.line_type} /></span></> },
    { key: 'm', header: 'الشهر', cell: (b) => fmtMonth(b.month) },
    { key: 'a', header: 'المبلغ', cell: (b) => <span className="num font-semibold">{fmtMoney(b.amount)}</span> },
    { key: 'p', header: 'المسدد', cell: (b) => <span className="num">{fmtMoney(b.paid_amount)}</span> },
    { key: 'd', header: 'تاريخ الاستحقاق', cell: (b) => fmtDate(b.due_date) },
    { key: 's', header: 'الحالة', cell: (b) => <BillBadge s={b.status} /> },
    { key: 'ac', header: 'إجراء', cell: (b) => b.status === 'paid'
      ? <Link to={`/owner/payments?search=${b.invoice_no}`}><Button size="sm" variant="outline"><Receipt className="h-3.5 w-3.5" />عرض الوصل</Button></Link>
      : <div className="flex gap-2">
          <Link to={`/owner/payments/cash?bill=${b.id}`}><Button size="sm" variant="outline"><Banknote className="h-3.5 w-3.5" />تحصيل نقدي</Button></Link>
          {b.status === 'overdue' && <Button size="sm" variant="ghost" loading={sending === b.id} onClick={() => remind(b)}><Bell className="h-3.5 w-3.5" />تذكير</Button>}
        </div> },
  ];
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
          <Input className="ps-9" aria-label="بحث" placeholder="بحث برقم الفاتورة أو اسم المشترك" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select aria-label="الحالة" className="w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">جميع الحالات</option><option value="paid">مدفوعة</option><option value="pending">قيد الانتظار</option><option value="partial">مدفوعة جزئياً</option><option value="overdue">متأخرة</option>
        </Select>
        <Link to="/owner/bills/generate"><Button variant="accent"><Plus className="h-4 w-4" />إصدار دفعة جديدة</Button></Link>
      </div>
      <DataTable columns={cols} rows={data?.items ?? null} rowKey={(b) => b.id} loading={loading} error={error} onRetry={reload} emptyTitle="لا توجد فواتير" emptyHint="أصدر فواتير الشهر من صفحة إصدار الفواتير." />
    </Card>
  );
}
