import { Link } from 'react-router-dom'
import { api } from '../../api'
import { formatDate, methodLabel } from '../../shared/format'
import { CheckIcon, HistoryIcon } from '../../shared/icons'
import { AmountText, Card, EmptyState, ErrorState, Ltr, Pill, Skeleton } from '../../shared/ui'
import { useAsync } from '../../shared/useAsync'

export default function Payments() {
  const { data, error, reload } = useAsync(() => api.getPayments())

  return (
    <div className="flex flex-col gap-4 px-5">
      <h1 className="pt-2 text-2xl font-bold">سجل الدفعات</h1>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-19 rounded-card" />)
      ) : data.length === 0 ? (
        <EmptyState icon={<HistoryIcon size={28} />} title="لا توجد دفعات بعد" body="ستظهر هنا كل دفعة تقوم بها مع وصلها الرقمي." />
      ) : (
        <ul className="stagger flex flex-col gap-3">
          {data.map((p) => (
            <li key={p.id}>
              <Link to={`/customer/receipts/${p.receipt_id}`} className="pressable block rounded-card">
                <Card className="flex items-center gap-3 p-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-50 text-paid">
                    <CheckIcon size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-bold">
                      <Ltr>{p.bill_code}</Ltr>
                      {p.paid_by_subscriber_id !== null && (
                        <Pill className="bg-unpaid-bg text-unpaid">دفعة عن أهلي</Pill>
                      )}
                    </p>
                    <p className="text-xs text-muted">{formatDate(p.paid_at)} · {methodLabel(p.method)}</p>
                    <p className="mt-1 break-all text-xs text-muted"><Ltr>{p.transaction_no}</Ltr></p>
                  </div>
                  <AmountText value={p.amount} size="sm" />
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
