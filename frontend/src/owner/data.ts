// Owner screens read only README Section 9 data; these helpers combine it.
import { ownerApi, type Bill } from '../api'
import { addMonths, thisMonth } from '../shared/format'

/** The last `n` months, oldest first, ending with this month. */
export const lastMonths = (n = 6) => Array.from({ length: n }, (_, i) => addMonths(thisMonth(), i - n + 1))

/** Summary of the latest month that has bills: this month, or last month before this month's bills are out. */
export async function cycleSummary() {
  const s = await ownerApi.getSummary(thisMonth())
  return s.bills_count ? s : ownerApi.getSummary(addMonths(thisMonth(), -1))
}

/** Collected per month by channel. README statuses: `paid` = SuperQi, `paid_cash` = cash. */
export const toPoint = (month: string, bills: Bill[]) => ({
  month,
  superqi: bills.filter((b) => b.status === 'paid').reduce((a, b) => a + b.total, 0),
  cash: bills.filter((b) => b.status === 'paid_cash').reduce((a, b) => a + b.total, 0),
})

/** Arabic counted noun: 1 يوم واحد, 2 يومان, 3–10 أيام, 11+ يوماً. */
export const days = (n: number) => (n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : n <= 10 ? `${n} أيام` : `${n} يوماً`)

/** Days since the due date (late lists). */
export const daysLate = (due: string) => Math.max(0, Math.round((Date.now() - new Date(`${due}T00:00:00`).getTime()) / 86_400_000))
