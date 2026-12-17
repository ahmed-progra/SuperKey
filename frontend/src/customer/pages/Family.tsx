import { useRef, useState, type FormEvent } from 'react'
import { api, ApiError, type Bill } from '../../api'
import { errorMessage, formatDate, formatMonth } from '../../shared/format'
import { FamilyIcon, SearchIcon } from '../../shared/icons'
import { AmountText, Banner, Button, Card, Ltr, Skeleton, StatusPill } from '../../shared/ui'
import { GeneratorThumb } from '../components/parts'

/** «ادفع عن أهلي»: find another household's bill by its code, then pay it via the normal pay sheet. */
export default function Family() {
  const [code, setCode] = useState('')
  const [bill, setBill] = useState<Bill | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const revision = useRef(0)
  function changeCode(next: string) {
    revision.current++
    setCode(next.toUpperCase())
    setBill(null)
    setError(null)
    setLoading(false)
  }

  async function search(e: FormEvent) {
    e.preventDefault()
    const id = ++revision.current
    const q = code.trim()
    if (!q) return setError('أدخل رمز الفاتورة أولاً')
    setLoading(true)
    setError(null)
    setBill(null)
    try {
      const match = await api.getBillByCode(q)
      if (id !== revision.current) return
      if (match.code.trim().toUpperCase() !== q) return setError('رمز الفاتورة لا يطابق نتيجة البحث. حاول مرة أخرى.')
      setBill(match)
    } catch (err) {
      if (id !== revision.current) return
      setError(err instanceof ApiError && err.code === 'NOT_FOUND'
        ? 'لم نجد فاتورة بهذا الرمز. تأكّد منه وحاول مرة أخرى.'
        : errorMessage(err, 'تعذّر البحث الآن. تحقّق من الاتصال وحاول مرة أخرى.'))
    } finally {
      if (id === revision.current) setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 px-5">
      <div className="pt-2">
        <h1 className="text-2xl font-bold">ادفع عن أهلي</h1>
        <p className="mt-1 text-sm leading-6 text-muted">ادفع فاتورة أحد أفراد عائلتك باستخدام رمز الفاتورة المكتوب عليها.</p>
      </div>

      <Card className="p-4">
        <form onSubmit={search} className="flex flex-col gap-3">
          <label htmlFor="bill-code" className="text-sm font-semibold">رمز الفاتورة</label>
          <input id="bill-code" name="bill_code" spellCheck={false} value={code} onChange={(e) => changeCode(e.target.value)}
            placeholder="AMP-0000" dir="ltr" autoComplete="off" autoCapitalize="characters" inputMode="text"
            aria-invalid={Boolean(error)} aria-describedby={error ? 'code-error' : undefined}
            className="min-h-12 rounded-full bg-page px-5 text-center text-lg font-semibold tracking-wider ring-1 ring-muted outline-none placeholder:text-muted focus:ring-2 focus:ring-primary" />
          {error && <p id="code-error" role="alert" className="text-center text-sm text-overdue">{error}</p>}
          <Button type="submit" loading={loading} icon={<SearchIcon size={18} />} className="w-full">بحث عن الفاتورة</Button>
        </form>
      </Card>

      {loading && <Skeleton className="h-56 rounded-card" />}

      {bill && (
        <Card className="flex animate-[rise_260ms_var(--ease-out)] flex-col gap-4 p-4">
          <div className="flex items-center gap-3">
            <GeneratorThumb className="size-16" />
            <div className="min-w-0 flex-1">
              <p className="font-bold">{bill.subscriber_name}</p>
              <p className="truncate text-xs text-muted">{bill.generator_name}</p>
              <p className="text-xs text-muted">{formatMonth(bill.month)} · <Ltr>{bill.code}</Ltr></p>
            </div>
            <StatusPill bill={bill} className="self-start" />
          </div>
          <div className="flex items-center justify-between rounded-inner bg-page px-4 py-3">
            <span className="text-sm text-muted">المبلغ</span>
            <AmountText value={bill.total} size="md" />
          </div>
          {bill.status === 'unpaid' ? (
            <>
              <p className="text-xs text-muted">تاريخ الاستحقاق {formatDate(bill.due_date)}</p>
              <Button to={`/customer/pay/${bill.id}`} className="w-full">ادفع الآن</Button>
            </>
          ) : (
            <Banner tone="paid">هذه الفاتورة مدفوعة مسبقاً</Banner>
          )}
        </Card>
      )}

      {!bill && !loading && !error && (
        <div className="flex flex-col items-center gap-2 px-6 pt-4 text-center text-sm text-muted">
          <span className="grid size-16 place-items-center rounded-full bg-primary-50 text-primary"><FamilyIcon size={28} /></span>
          الرمز مكتوب على فاتورة المشترك ويبدأ بـ <Ltr>AMP-</Ltr>
        </div>
      )}
    </div>
  )
}
