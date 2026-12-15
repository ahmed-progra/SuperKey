import { useCallback, useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { api, ApiError } from '../../api'
import { formatMonth } from '../../shared/format'
import { ShieldIcon } from '../../shared/icons'
import { AmountText, Button, ErrorState, Header, Sheet } from '../../shared/ui'
import { useAsync } from '../../shared/useAsync'
import { BillDetailsSkeleton, BillDetailsView } from './BillDetails'

/** Mock SuperQi payment sheet over the bill. Payment fires only from the confirm button. */
export default function PayConfirm() {
  const id = Number(useParams().billId)
  const navigate = useNavigate()
  const location = useLocation()
  const { data: bill, error, reload } = useAsync(() => api.getBill(id), id)
  const [paying, setPaying] = useState(false)
  const [payError, setPayError] = useState<string | null>(null)

  const close = useCallback(() => {
    if (paying) return
    if (location.key !== 'default') navigate(-1)
    else navigate(`/customer/bills/${id}`, { replace: true })
  }, [paying, location.key, navigate, id])

  async function confirm() {
    setPaying(true)
    setPayError(null)
    try {
      const payment = await api.pay(id)
      // Receipt replaces this screen; Home/Bills/Notifications refetch on their next mount.
      navigate(`/customer/receipts/${payment.receipt_id}`, { replace: true, state: { justPaid: true } })
    } catch (e) {
      setPayError(e instanceof ApiError && e.code !== 'SERVER_ERROR' ? e.message : 'تعذّر إتمام الدفع. حاول مرة أخرى.')
      setPaying(false)
      if (e instanceof ApiError && e.code === 'BILL_ALREADY_PAID') reload()
    }
  }

  return (
    <>
      <Header title="تفاصيل الفاتورة" backTo={`/customer/bills/${id}`} />
      {error ? (
        <div className="px-5"><ErrorState error={error} onRetry={reload} /></div>
      ) : !bill ? (
        <BillDetailsSkeleton />
      ) : (
        <>
          <div inert><BillDetailsView bill={bill} /></div>
          <Sheet title="تأكيد الدفع عبر سوبر كي" onClose={close}>
            <div className="rounded-card bg-card px-4 py-1 shadow-soft">
              <Row label="المستفيد">
                <span className="flex flex-col items-end">
                  <span>{bill.generator_name}</span>
                  <span className="flex items-center gap-1 text-xs font-medium text-paid">
                    <ShieldIcon size={14} /> مستفيد موثّق · {bill.owner_name}
                  </span>
                </span>
              </Row>
              <Row label="المشترك">{bill.subscriber_name}</Row>
              <Row label="الشهر">{formatMonth(bill.month)}</Row>
              <Row label="المبلغ" last><AmountText value={bill.total} size="lg" className="text-primary" /></Row>
            </div>

            <p className="mt-3 rounded-inner bg-unpaid-bg px-4 py-3 text-center text-sm font-medium text-unpaid">
              دفع تجريبي — لا يتم خصم أموال حقيقية
            </p>

            {(payError || bill.status !== 'unpaid') && (
              <p role="alert" className="mt-3 rounded-inner bg-overdue-bg px-4 py-3 text-center text-sm font-medium text-overdue">
                {payError ?? 'هذه الفاتورة مدفوعة مسبقاً'}
              </p>
            )}

            <div className="mt-5 flex flex-col gap-2">
              {bill.status === 'unpaid' ? (
                <Button className="w-full" loading={paying} onClick={confirm}>
                  {paying ? 'جارٍ الدفع…' : 'تأكيد الدفع'}
                </Button>
              ) : (
                <Button className="w-full" onClick={() => navigate(`/customer/bills/${id}`, { replace: true })}>عرض الفاتورة</Button>
              )}
              <Button variant="text" className="w-full" disabled={paying} onClick={close}>إلغاء</Button>
            </div>
          </Sheet>
        </>
      )}
    </>
  )
}

function Row({ label, children, last }: { label: string; children: ReactNode; last?: boolean }) {
  return (
    <div className={`flex min-h-12 items-center justify-between gap-4 py-3 ${last ? '' : 'border-b border-line'}`}>
      <span className="shrink-0 text-sm text-muted">{label}</span>
      <span className="text-end text-sm font-semibold">{children}</span>
    </div>
  )
}
