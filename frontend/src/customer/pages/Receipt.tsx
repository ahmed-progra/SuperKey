import { useLocation, useParams } from 'react-router-dom'
import { api, type Receipt as ReceiptT } from '../../api'
import { formatAmount, formatDate, formatMonth, lineLabel, methodLabel } from '../../shared/format'
import { ShareIcon } from '../../shared/icons'
import { Button, Card, DetailRow, ErrorState, Header, Ltr, Skeleton, Toast } from '../../shared/ui'
import { useAsync } from '../../shared/useAsync'
import { useShare } from '../../shared/useShare'
import { SuccessCheck } from '../components/parts'

export default function Receipt() {
  const id = Number(useParams().id)
  const justPaid = Boolean((useLocation().state as { justPaid?: boolean } | null)?.justPaid)
  const { data: r, error, reload } = useAsync(() => api.getReceipt(id), id)
  const { share, toast } = useShare()

  return (
    <>
      {!justPaid && <Header title="الوصل الرقمي" backTo="/customer/payments" />}
      <div className="flex flex-col gap-5 px-5 pb-8">
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !r ? (
          <div className="flex flex-col items-center gap-3 pt-6" aria-busy="true" aria-label="جارٍ التحميل">
            <Skeleton className="size-28 rounded-full" />
            <Skeleton className="h-7 w-44" />
            <Skeleton className="h-4 w-60" />
            <Skeleton className="h-28 w-full rounded-card" />
            <Skeleton className="h-56 w-full rounded-card" />
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center pt-2 text-center">
              <SuccessCheck />
              <h1 className="mt-1 text-2xl font-bold">تم الدفع بنجاح!</h1>
              <p className="mt-2 max-w-[300px] text-base leading-7 text-muted">
                تم دفع اشتراك {r.generator_name} بمبلغ{' '}
                <span className="font-bold whitespace-nowrap text-ink">{formatAmount(r.amount)}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 rounded-inner bg-card py-4 text-center ring-1 ring-inset ring-line">
              <div className="border-e border-line">
                <p className="text-xs text-muted">رقم الوصل</p>
                <p className="mt-1 font-bold"><Ltr>{r.receipt_no}</Ltr></p>
              </div>
              <div>
                <p className="text-xs text-muted">التاريخ</p>
                <p className="mt-1 font-bold">{formatDate(r.paid_at)}</p>
              </div>
            </div>

            <Card className="px-4 py-1">
              <DetailRow label="رقم العملية"><Ltr>{r.transaction_no}</Ltr></DetailRow>
              <DetailRow label="رقم الفاتورة"><Ltr>{r.bill_code}</Ltr></DetailRow>
              <DetailRow label="الشهر">{formatMonth(r.month)}</DetailRow>
              <DetailRow label="المشترك">{r.subscriber_name}</DetailRow>
              {r.paid_by_name && <DetailRow label="دفعها">{r.paid_by_name} (عن أهلي)</DetailRow>}
              <DetailRow label="الأمبيرات">{r.amps} أمبير · {lineLabel(r.line)}</DetailRow>
              <DetailRow label="سعر الأمبير">{formatAmount(r.price_per_amp)}</DetailRow>
              <DetailRow label="طريقة الدفع">{methodLabel(r.method)}</DetailRow>
              <DetailRow label="الوقت" last><Ltr>{r.paid_at.slice(11, 16)}</Ltr></DetailRow>
            </Card>

            <div className="flex flex-col gap-3">
              <Button to="/customer" className="w-full">حسناً</Button>
              <Button variant="outline" className="w-full" icon={<ShareIcon size={18} />}
                onClick={() => share('وصل أمبيري', receiptShareText(r))}>
                مشاركة الوصل
              </Button>
            </div>
          </>
        )}
      </div>
      <Toast message={toast} />
    </>
  )
}

const receiptShareText = (r: ReceiptT) =>
  [
    `وصل دفع: ${r.generator_name}`,
    `رقم الوصل: ${r.receipt_no}`,
    `رقم العملية: ${r.transaction_no}`,
    `المشترك: ${r.subscriber_name}`,
    `الشهر: ${formatMonth(r.month)}`,
    `المبلغ: ${formatAmount(r.amount)}`,
    `التاريخ: ${formatDate(r.paid_at)}`,
  ].join('\n')
