// Owner screens read only README Section 9 data; these helpers combine it.
import { ownerApi, type Bill } from '../api'
import { useSearchParams } from 'react-router-dom'
import { addMonths, thisMonth } from '../shared/format'
import { useAsync } from '../shared/useAsync'

/** The last `n` months, oldest first, ending with this month. */
export const lastMonths = (n = 6) => Array.from({ length: n }, (_, i) => addMonths(thisMonth(), i - n + 1))

// Owners can issue next month's bills as well as managing the six-month history.
export const billingMonths = () => [...lastMonths(), addMonths(thisMonth(), 1)]

/** Summary of the latest month that has bills: this month, or last month before this month's bills are out. */
export async function cycleSummary() {
  const s = await ownerApi.getSummary(thisMonth())
  return s.bills_count ? s : ownerApi.getSummary(addMonths(thisMonth(), -1))
}

/** The month an owner list opens on: the cycle month until one is picked. */
export function useMonth() {
  const cycle = useAsync(cycleSummary)
  const [params, setParams] = useSearchParams()
  const requested = params.get('month')
  // A cash receipt may point to an older overdue month outside the normal range.
  const picked = requested && /^\d{4}-(0[1-9]|1[0-2])$/.test(requested) && requested <= addMonths(thisMonth(), 1)
    ? requested : undefined
  const months = billingMonths().reverse()
  if (picked && !months.includes(picked)) months.push(picked)
  function setMonth(month: string) {
    const next = new URLSearchParams(params)
    next.set('month', month)
    setParams(next, { replace: true })
  }
  return { months, month: picked ?? cycle.data?.month, setMonth, error: cycle.error, reload: cycle.reload }
}

/** Waits (never settles) until `month` is known, so useAsync keeps showing the skeleton. */
export const whenMonth = <T,>(month: string | undefined, load: (m: string) => Promise<T>) =>
  month ? load(month) : new Promise<T>(() => {})

/** Collected per month by channel. README statuses: `paid` = SuperQi, `paid_cash` = cash. */
export const toPoint = (month: string, bills: Bill[]) => ({
  month,
  superqi: bills.filter((b) => b.status === 'paid').reduce((a, b) => a + b.total, 0),
  cash: bills.filter((b) => b.status === 'paid_cash').reduce((a, b) => a + b.total, 0),
})

// Compare calendar dates, independent of time of day and daylight-saving changes.
export function daysLate(due: string, now = new Date()) {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.max(0, (today - Date.parse(due)) / 86_400_000)
}
