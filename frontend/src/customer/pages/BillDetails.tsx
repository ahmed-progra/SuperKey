import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { api, type Bill } from '../../api'
import { formatAmount, formatDate, formatMonth, lineLabel } from '../../shared/format'
import { BoltIcon, CableIcon, CalendarIcon, CoinsIcon, HashIcon, ShareIcon } from '../../shared/icons'
import { AmountText, Button, Card, ErrorState, Header, InfoRow, Ltr, Skeleton, StatusPill, Toast } from '../../shared/ui'
import { useAsync } from '../../shared/useAsync'
import { useShare } from '../../shared/useShare'

export default function BillDetails() {
  const id = Number(useParams().id)
  const { data: bill, error, reload } = useAsync(() => api.getBill(id), id)
  const { share, toast } = useShare()

  return (
    <>
      <Header title="تفاصيل الفاتورة" backTo="/customer/bills" />
      {error ? (
        <div className="px-5"><ErrorState error={error} onRetry={reload} /></div>
      ) : !bill ? (
        <BillDetailsSkeleton />
      ) : (
        <BillDetailsView bill={bill}>
          {bill.status === 'unpaid' && <Button to={`/customer/pay/${bill.id}`} className="w-full">ادفع الآن</Button>}
          <Button variant="outline" className="w-full" icon={<ShareIcon size={18} />}
            onClick={() => share('فاتورة أمبيري', billShareText(bill))}>
            مشاركة الفاتورة
          </Button>
        </BillDetailsView>
      )}
      <Toast message={toast} />
    </>
  )
}

export function BillDetailsView({ bill, children }: { bill: Bill; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-5 px-5 pb-8">
      <div className="flex flex-col items-center text-center">
        <div className="grid h-40 w-full place-items-center rounded-card bg-gradient-to-b from-primary-50/70 to-page">
          <img src="/assets/generator.png" alt="صورة المولدة" className="h-32 object-contain img-soft" />
        </div>
        <h2 className="mt-3 text-lg font-bold">{bill.generator_name}</h2>
        <p className="text-sm text-muted">فاتورة {formatMonth(bill.month)} · {bill.subscriber_name}</p>
        <StatusPill bill={bill} className="mt-3" />
        <AmountText value={bill.total} size="xl" className="mt-2" />
      </div>

      <Card className="px-4 py-2">
        <InfoRow icon={<BoltIcon size={16} />} label="عدد الأمبيرات" value={`${bill.amps} أمبير`} />
        <InfoRow icon={<CoinsIcon size={16} />} label="سعر الأمبير" value={formatAmount(bill.price_per_amp)} />
        <InfoRow icon={<CableIcon size={16} />} label="نوع الخط" value={lineLabel(bill.line)} />
        <InfoRow icon={<CalendarIcon size={16} />} label="تاريخ الاستحقاق"
          value={<span className={bill.is_overdue ? 'text-overdue' : ''}>{formatDate(bill.due_date)}</span>} />
        <InfoRow icon={<HashIcon size={16} />} label="رقم الفاتورة" value={<Ltr>{bill.code}</Ltr>} />
      </Card>

      {children && <div className="flex flex-col gap-3">{children}</div>}
    </div>
  )
}

const billShareText = (b: Bill) =>
  [
    `فاتورة ${b.generator_name}`,
    `المشترك: ${b.subscriber_name}`,
    `الشهر: ${formatMonth(b.month)}`,
    `المبلغ: ${formatAmount(b.total)}`,
    `تاريخ الاستحقاق: ${formatDate(b.due_date)}`,
    `رمز الفاتورة: ${b.code} (للدفع عبر «ادفع عن أهلي» في أمبيري)`,
  ].join('\n')

export function BillDetailsSkeleton() {
  return (
    <div className="flex flex-col items-center gap-3 px-5" aria-busy="true" aria-label="جارٍ التحميل">
      <Skeleton className="h-40 w-full rounded-card" />
      <Skeleton className="h-5 w-48" />
      <Skeleton className="h-6 w-24 rounded-full" />
      <Skeleton className="h-9 w-40" />
      <Skeleton className="h-64 w-full rounded-card" />
    </div>
  )
}
