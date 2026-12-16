import { Link } from 'react-router-dom';
import { AlertTriangle, Banknote, Clock, Receipt, Users, Wallet } from 'lucide-react';
import { api } from '../api/services';
import { useAsync } from '../hooks/useAsync';
import { Button, Card, ErrorState, LoadingBlock, MethodBadge, PayBadge, SectionHeader, StatCard } from '../components/ui';
import { ChannelBreakdown, CollectionBarChart } from '../components/Charts';
import { DataTable, type Column } from '../components/DataTable';
import { fmtDate, fmtMoney, fmtMonth, fmtNum } from '../lib/format';
import type { Payment } from '../api/types';

const cols: Column<Payment>[] = [
  { key: 'no', header: 'رقم الوصل', cell: (p) => <span className="font-mono text-xs">{p.payment_no}</span> },
  { key: 'sub', header: 'المشترك', primary: true, cell: (p) => p.subscriber_name },
  { key: 'inv', header: 'الفاتورة', cell: (p) => <span className="font-mono text-xs">{p.invoice_no}</span> },
  { key: 'amt', header: 'المبلغ', cell: (p) => <span className="num font-semibold">{fmtMoney(p.amount)}</span> },
  { key: 'm', header: 'طريقة الدفع', cell: (p) => <MethodBadge m={p.method} /> },
  { key: 'd', header: 'التاريخ', cell: (p) => fmtDate(p.paid_at) },
  { key: 's', header: 'الحالة', cell: (p) => <PayBadge s={p.status} /> },
];

export default function OwnerDashboard() {
  const { data: d, loading, error, reload } = useAsync(() => api.getDashboard(), []);
  if (loading && !d) return <LoadingBlock />;
  if (error || !d) return <Card><ErrorState message={error ?? 'تعذّر تحميل لوحة التحكم'} onRetry={reload} /></Card>;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-ink-muted">دورة الفوترة الحالية</p>
          <p className="font-display text-lg font-bold text-navy">{fmtMonth(d.billing_month)}</p>
        </div>
        <div className="flex gap-2">
          <Link to="/owner/payments/cash"><Button variant="accent"><Banknote className="h-4 w-4" />تسجيل دفع نقدي</Button></Link>
          <Link to="/owner/bills/generate"><Button><Receipt className="h-4 w-4" />إصدار فواتير الشهر</Button></Link>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="success" icon={<Wallet className="h-5 w-5" />} label="إجمالي التحصيل (الشهر الحالي)" value={fmtMoney(d.total_collected)} sub={<>نسبة التحصيل: <b className="num">{d.collection_rate_percent}%</b></>} />
        <StatCard icon={<Users className="h-5 w-5" />} label="المشتركون النشطون" value={`${fmtNum(d.active_subscribers)} مشتركاً`} sub={<>إجمالي الأمبيرات: <b className="num">{fmtNum(d.total_amps)}</b></>} />
        <StatCard tone="warning" icon={<Clock className="h-5 w-5" />} label="مبالغ قيد الانتظار" value={fmtMoney(d.pending_amount)} sub={`${fmtNum(d.pending_bills_count)} فاتورة بانتظار السداد`} />
        <StatCard tone="danger" icon={<AlertTriangle className="h-5 w-5" />} label="المتأخرون عن السداد" value={fmtMoney(d.overdue_amount)} sub={<Link to="/owner/overdue" className="font-semibold text-danger underline">{fmtNum(d.overdue_subscribers_count)} مشتركاً — عرض القائمة</Link>} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionHeader title="إحصائيات التحصيل الشهري" subtitle="التحصيل الإلكتروني مقابل النقدي خلال آخر 6 أشهر" />
          <div className="p-5"><CollectionBarChart data={d.monthly_collection} /></div>
        </Card>
        <Card>
          <SectionHeader title="توزيع قنوات الدفع" subtitle="كل المدفوعات المؤكدة" />
          <div className="p-5"><ChannelBreakdown data={d.channel_breakdown} /></div>
          <div className="border-t border-line px-5 py-3"><Link to="/owner/payments" className="text-sm font-semibold text-navy hover:underline">عرض سجل الدفعات الكامل ←</Link></div>
        </Card>
      </div>
      <Card>
        <SectionHeader title="أحدث عمليات التحصيل" subtitle="آخر الدفعات المسجلة إلكترونياً أو نقدياً" action={<Link to="/owner/bills" className="text-sm font-semibold text-navy hover:underline">عرض جميع الفواتير</Link>} />
        <DataTable columns={cols} rows={d.recent_payments} rowKey={(p) => p.id} emptyTitle="لا توجد دفعات بعد" />
      </Card>
    </>
  );
}
