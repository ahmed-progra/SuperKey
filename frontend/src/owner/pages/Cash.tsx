import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ownerApi, type Bill, type Payment } from '../../api'
import { errorMessage, formatAmount, formatDate, formatMonth } from '../../shared/format'
import { CoinsIcon } from '../../shared/icons'
import { Banner, Button, Card, DetailRow, EmptyState, ErrorState, Header, Ltr, Skeleton } from '../../shared/ui'
import { useAsync } from '../../shared/useAsync'
import { SuccessCheck } from '../../customer/components/parts'
import { BillLine, ListCard } from '../components/parts'
import { billingMonths } from '../data'

/** Record a cash payment for one unpaid bill (README: POST /api/owner/bills/{id}/cash). */
export default function Cash() {
  const [params, setParams] = useSearchParams()
  const subscriber = Number(params.get('subscriber')) || null
  const { data, error, reload } = useAsync(async () => {
    // The late list can link to bills older than the month picker.
    const range = billingMonths()
    const [late, ...months] = await Promise.all([
      ownerApi.getLate(),
      ...range.map((m) => ownerApi.getBills(m, 'unpaid')),
    ])
    const unpaid = new Map(months.flat().map((b) => [b.id, b]))
    for (const b of late) if (!range.includes(b.month)) unpaid.set(b.id, b)
    return [...unpaid.values()].filter((b) => !subscriber || b.subscriber_id === subscriber).sort((a, b) => a.due_date.localeCompare(b.due_date))
  }, String(subscriber))
  const billId = Number(params.get('bill')) || null
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [done, setDone] = useState<{ bill: Bill; payment: Payment } | null>(null)
  const bill = data?.find((b) => b.id === billId) ?? null

  async function pay() {
    if (!bill || busy) return
    setBusy(true); setErr(null)
    try {
      setDone({ bill, payment: await ownerApi.payCash(bill.id) })
    } catch (e) {
      setErr(errorMessage(e, 'تعذّر تسجيل الدفع. حاول مرة أخرى.'))
      reload() // e.g. someone paid it meanwhile (409): refresh the list
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <>
        <Header title="تم تسجيل الدفع" backTo="/owner/collect" />
        <div className="flex flex-col items-center gap-5 px-5 pb-8">
          <SuccessCheck />
          <p className="text-center text-lg font-bold">استُلم {formatAmount(done.payment.amount)} نقداً من {done.bill.subscriber_name}</p>
          <Card className="w-full px-4">
            <DetailRow label="رمز الفاتورة"><Ltr>{done.payment.bill_code}</Ltr></DetailRow>
            <DetailRow label="رقم العملية"><Ltr>{done.payment.transaction_no}</Ltr></DetailRow>
            <DetailRow label="التاريخ" last>{formatDate(done.payment.paid_at)}</DetailRow>
          </Card>
          <p className="text-center text-sm text-muted">ستظهر الفاتورة «مدفوعة نقداً» لدى المشترك، ووصله إشعار بالدفع.</p>
          <Button to={`/owner/collect?month=${done.bill.month}`} className="w-full">تم</Button>
          <Button variant="text" size="sm" onClick={() => { setDone(null); setParams({}) }}>تسجيل دفعة أخرى</Button>
        </div>
      </>
    )
  }

  return (
    <>
      <Header title="تسجيل دفع نقدي" backTo="/owner/collect" />
      <div className="flex flex-col gap-4 px-5 pb-8">
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !data ? (
          [0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-card" />)
        ) : bill ? (
          <>
            <Card className="px-4">
              <DetailRow label="المشترك">{bill.subscriber_name}</DetailRow>
              <DetailRow label="الفاتورة"><Ltr>{bill.code}</Ltr> · {formatMonth(bill.month)}</DetailRow>
              <DetailRow label="المبلغ" last><span className="text-lg font-bold">{formatAmount(bill.total)}</span></DetailRow>
            </Card>
            <p className="text-center text-sm text-muted">يُسجَّل المبلغ كاملاً. تأكد من استلامه قبل التأكيد.</p>
            {err && <Banner tone="overdue" alert>{err}</Banner>}
            <Button className="w-full" loading={busy} icon={<CoinsIcon size={18} />} onClick={pay}>تأكيد استلام {formatAmount(bill.total)}</Button>
            <Button variant="text" size="sm" disabled={busy} onClick={() => setParams(subscriber ? { subscriber: String(subscriber) } : {})}>اختيار فاتورة أخرى</Button>
          </>
        ) : data.length === 0 ? (
          <EmptyState icon={<CoinsIcon size={28} />} title="لا توجد فواتير غير مدفوعة" body={subscriber ? 'لا توجد على هذا المشترك فواتير مستحقة.' : 'جميع الفواتير مدفوعة.'} />
        ) : (
          <>
            {err && <Banner tone="overdue" alert>{err}</Banner>}
            <p className="text-sm text-muted">اختر فاتورة لتسجيل الدفع النقدي ({data.length})</p>
            <ListCard>
              {data.map((b) => <BillLine key={b.id} bill={b} onClick={() => setParams({ ...(subscriber && { subscriber: String(subscriber) }), bill: String(b.id) })} />)}
            </ListCard>
          </>
        )}
      </div>
    </>
  )
}
