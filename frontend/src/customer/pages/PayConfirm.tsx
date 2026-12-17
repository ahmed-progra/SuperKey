import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, ApiError } from '../../api'
import { errorMessage, formatMonth } from '../../shared/format'
import { ShieldIcon } from '../../shared/icons'
import { AmountText, Banner, Button, DetailRow, ErrorState, Header, Sheet } from '../../shared/ui'
import { sparkAt } from '../../shared/effects'
import { useAsync } from '../../shared/useAsync'
import { useBack } from '../../shared/useBack'
import { BillDetailsSkeleton, BillDetailsView } from './BillDetails'

/** Mock SuperQi payment sheet over the bill. Payment fires only from the confirm button. */
export default function PayConfirm() {
  const id = Number(useParams().billId)
  const navigate = useNavigate()
  const back = useBack(`/customer/bills/${id}`)
  const { data: bill, error, reload } = useAsync(() => api.getBill(id), id)
  const [paying, setPaying] = useState(false)
  const [payError, setPayError] = useState<string | null>(null)

  const close = useCallback(() => {
    if (!paying) back()
  }, [paying, back])

  async function confirm() {
    if (paying || !bill || bill.id !== id || bill.status !== 'unpaid') return
    setPaying(true)
    setPayError(null)
    try {
      const payment = await api.pay(id)
      // Receipt replaces this screen; Home/Bills/Notifications refetch on their next mount.
      navigate(`/customer/receipts/${payment.receipt_id}`, { replace: true, state: { justPaid: true } })
    } catch (e) {
      setPayError(errorMessage(e, 'تعذّر إتمام الدفع. حاول مرة أخرى.'))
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
          <BillDetailsView bill={bill} />
          <Sheet title="تأكيد الدفع عبر سوبر كي" onClose={close} dismissible={!paying}>
            {(animateClose) => (
              <>
                <div className="rounded-card bg-card px-4 py-1 shadow-soft">
                  <DetailRow label="المستفيد">
                    <span className="flex flex-col items-end">
                      <span>{bill.generator_name}</span>
                      <span className="flex items-center gap-1 text-xs font-medium text-paid">
                        <ShieldIcon size={14} /> مستفيد موثّق · {bill.owner_name}
                      </span>
                    </span>
                  </DetailRow>
                  <DetailRow label="المشترك">{bill.subscriber_name}</DetailRow>
                  <DetailRow label="رمز الفاتورة"><bdi dir="ltr">{bill.code}</bdi></DetailRow>
                  <DetailRow label="الشهر">{formatMonth(bill.month)}</DetailRow>
                  <DetailRow label="المبلغ" last><AmountText value={bill.total} size="lg" className="text-primary" /></DetailRow>
                </div>

                <Banner tone="unpaid" className="mt-3">دفع تجريبي، لا تُخصم أموال حقيقية</Banner>

                {payError ? <Banner tone="overdue" alert className="mt-3">{payError}</Banner>
                  : bill.status !== 'unpaid' && <Banner tone="paid" className="mt-3">هذه الفاتورة مدفوعة مسبقاً</Banner>}

                <div className="mt-5 flex flex-col gap-2">
                  {bill.status === 'unpaid' ? (
                    <Button className="w-full" loading={paying} onClick={(e) => { sparkAt(e); confirm() }}>
                      {paying ? 'جارٍ الدفع…' : 'تأكيد الدفع'}
                    </Button>
                  ) : (
                    <Button className="w-full" onClick={() => navigate(`/customer/bills/${id}`, { replace: true })}>عرض الفاتورة</Button>
                  )}
                  <Button variant="text" className="w-full" disabled={paying} onClick={animateClose}>إلغاء</Button>
                </div>
              </>
            )}
          </Sheet>
        </>
      )}
    </>
  )
}
