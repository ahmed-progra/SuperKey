import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banknote, CheckCircle2, CreditCard, Search } from 'lucide-react';
import { api } from '../api/services';
import type { Payment, PaymentMethod } from '../api/types';
import { useAsync, useDebounced } from '../hooks/useAsync';
import { Button, Card, Input, MethodBadge, PayBadge, Select, StatCard } from '../components/ui';
import { DataTable, type Column } from '../components/DataTable';
import { fmtDate, fmtMoney, fmtNum } from '../lib/format';

const cols: Column<Payment>[] = [
  { key: 'no', header: 'رقم العملية', cell: (p) => <span className="font-mono text-xs">{p.payment_no}</span> },
  { key: 'sub', header: 'المشترك', primary: true, cell: (p) => p.subscriber_name },
  { key: 'inv', header: 'رقم الفاتورة', cell: (p) => <span className="font-mono text-xs">{p.invoice_no}</span> },
  { key: 'a', header: 'المبلغ', cell: (p) => <span className="num font-semibold">{fmtMoney(p.amount)}</span> },
  { key: 'm', header: 'طريقة الدفع', cell: (p) => <MethodBadge m={p.method} /> },
  { key: 'd', header: 'التاريخ', cell: (p) => fmtDate(p.paid_at) },
  { key: 's', header: 'الحالة', cell: (p) => <PayBadge s={p.status} /> },
  { key: 'by', header: 'سُجلت بواسطة', cell: (p) => p.method === 'cash' ? (p.recorded_by ?? '—') : <span className="text-ink-faint">{p.reference ?? 'إلكتروني'}</span> },
  { key: 'n', header: 'ملاحظات', cell: (p) => <span className="text-ink-muted">{p.notes ?? '—'}</span> },
  { key: 'c', header: 'وقت التسجيل', cell: (p) => <span className="num text-xs text-ink-muted">{p.created_at.slice(0, 16).replace('T', ' ')}</span> },
];

export default function PaymentsManagement() {
  const [sp] = useSearchParams();
  const [search, setSearch] = useState(sp.get('search') ?? '');
  const [method, setMethod] = useState('');
  const q = useDebounced(search);
  const { data, loading, error, reload } = useAsync(() => api.getPayments({ search: q, method: method as PaymentMethod | '' }), [q, method]);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={<CreditCard className="h-5 w-5" />} label="الدفع الإلكتروني (زين كاش / بطاقة)" value={fmtMoney(data?.electronic_total ?? 0)} />
        <StatCard tone="gold" icon={<Banknote className="h-5 w-5" />} label="التحصيل النقدي اليدوي" value={fmtMoney(data?.cash_total ?? 0)} />
        <StatCard tone="success" icon={<CheckCircle2 className="h-5 w-5" />} label="إجمالي العمليات المكتملة" value={`${fmtNum(data?.confirmed_count ?? 0)} دفعة`} />
      </div>
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <Input className="ps-9" aria-label="بحث" placeholder="بحث بالمشترك أو رقم الفاتورة أو العملية" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select aria-label="طريقة الدفع" className="w-auto" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="">جميع طرق الدفع</option><option value="zaincash">زين كاش</option><option value="card">بطاقة مصرفية</option><option value="cash">نقدي يدوي</option>
          </Select>
          <Link to="/owner/payments/cash"><Button variant="accent"><Banknote className="h-4 w-4" />تسجيل دفع نقدي</Button></Link>
        </div>
        <DataTable columns={cols} rows={data?.items ?? null} rowKey={(p) => p.id} loading={loading} error={error} onRetry={reload} emptyTitle="لا توجد دفعات مطابقة" />
        <p className="border-t border-line px-5 py-3 text-xs text-ink-muted">سجل الدفعات للقراءة فقط: لا يمكن تعديل أو حذف أي دفعة مسجلة، ويُحفظ اسم المسجِّل ووقت التسجيل لأغراض التدقيق.</p>
      </Card>
    </>
  );
}
