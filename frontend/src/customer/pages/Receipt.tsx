import type { ReactNode } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { api, type Receipt as ReceiptT } from '../../api'
import { formatAmount, formatDate, formatMonth, lineLabel, methodLabel } from '../../shared/format'
import { ShareIcon } from '../../shared/icons'
import { Button, Card, ErrorState, Header, Ltr, Skeleton, Toast } from '../../shared/ui'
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

            <div className="grid grid-cols-2 divide-x divide-x-reverse divide-line rounded-inner bg-line/45 py-4 text-center">
              <div>
                <p className="text-xs text-muted">رقم الوصل</p>
                <p className="mt-1 font-bold"><Ltr>{r.receipt_no}</Ltr></p>
              </div>
              <div>
                <p className="text-xs text-muted">التاريخ</p>
                <p className="mt-1 font-bold">{formatDate(r.paid_at)}</p>
              </div>
            </div>

            <Card className="px-4 py-1">
              <Row label="رقم العملية" value={<Ltr>{r.transaction_no}</Ltr>} />
              <Row label="رقم الفاتورة" value={<Ltr>{r.bill_code}</Ltr>} />
              <Row label="الشهر" value={formatMonth(r.month)} />
              <Row label="المشترك" value={r.subscriber_name} />
              {r.paid_by_name && <Row label="دفعها" value={`${r.paid_by_name} (عن أهلي)`} />}
              <Row label="الأمبيرات" value={`${r.amps} أمبير · ${lineLabel(r.line)}`} />
              <Row label="سعر الأمبير" value={formatAmount(r.price_per_amp)} />
              <Row label="طريقة الدفع" value={methodLabel(r.method)} />
              <Row label="الوقت" value={<Ltr>{r.paid_at.slice(11, 16)}</Ltr>} last />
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

function Row({ label, value, last }: { label: string; value: ReactNode; last?: boolean }) {
  return (
    <div className={`flex min-h-11 items-center justify-between gap-4 py-2.5 ${last ? '' : 'border-b border-line'}`}>
      <span className="shrink-0 text-sm text-muted">{label}</span>
      <span className="text-end text-sm font-semibold">{value}</span>
    </div>
  )
}

const receiptShareText = (r: ReceiptT) =>
  [
    `وصل دفع — ${r.generator_name}`,
    `رقم الوصل: ${r.receipt_no}`,
    `رقم العملية: ${r.transaction_no}`,
    `المشترك: ${r.subscriber_name}`,
    `الشهر: ${formatMonth(r.month)}`,
    `المبلغ: ${formatAmount(r.amount)}`,
    `التاريخ: ${formatDate(r.paid_at)}`,
  ].join('\n')
