import { useSearchParams } from 'react-router-dom'
import { api } from '../../api'
import { BillIcon } from '../../shared/icons'
import { EmptyState, ErrorState, Skeleton } from '../../shared/ui'
import { useAsync } from '../../shared/useAsync'
import { BillRow } from '../components/parts'

type Filter = 'all' | 'unpaid' | 'paid'
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'الكل' },
  { value: 'unpaid', label: 'غير مدفوعة' },
  { value: 'paid', label: 'مدفوعة' },
]
const EMPTY: Record<Filter, string> = {
  all: 'لا توجد فواتير بعد',
  unpaid: 'لا توجد فواتير غير مدفوعة',
  paid: 'لا توجد فواتير مدفوعة',
}

export default function Bills() {
  const { data, error, reload } = useAsync(() => api.getBills())
  const [params, setParams] = useSearchParams()
  const filter = FILTERS.find((f) => f.value === params.get('status'))?.value ?? 'all'

  // Filtering only groups the API's own status values; nothing is calculated.
  const shown = data?.filter((b) =>
    filter === 'all' ? true : filter === 'unpaid' ? b.status === 'unpaid' : b.status !== 'unpaid')

  return (
    <div className="flex flex-col gap-4 px-5">
      <h1 className="pt-2 text-2xl font-bold">فواتيري</h1>
      <div role="group" aria-label="تصفية الفواتير" className="flex gap-2">
        {FILTERS.map((f) => (
          <button key={f.value} type="button" aria-pressed={filter === f.value} onClick={() => setParams(f.value === 'all' ? {} : { status: f.value }, { replace: true })}
            className={`min-h-11 rounded-full px-5 text-sm font-semibold transition-[color,background-color,transform] duration-200 ease-(--ease-out) active:scale-97 ${
              filter === f.value ? 'bg-primary text-on-primary' : 'bg-card text-muted shadow-soft'}`}>
            {f.label}
          </button>
        ))}
      </div>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !shown ? (
        [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-22 rounded-card" />)
      ) : shown.length === 0 ? (
        <EmptyState icon={<BillIcon size={28} />}
          title={EMPTY[filter]}
          body={filter === 'unpaid' ? 'أحسنت! كل فواتيرك مدفوعة.' : undefined} />
      ) : (
        <ul className="stagger flex flex-col gap-3">
          {shown.map((b) => <li key={b.id}><BillRow bill={b} /></li>)}
        </ul>
      )}
    </div>
  )
}
