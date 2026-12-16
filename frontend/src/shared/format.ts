import { ApiError, type Line, type PaymentMethod } from '../api'

const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول']

/** 60000 → "60,000 د.ع" (Western digits, thin space before the currency). */
export const formatAmount = (n: number) => `${n.toLocaleString('en-US')} د.ع`

/** "2026-12-11" or "2026-12-11T09:00:00" → "2026/12/11". */
export const formatDate = (iso: string) => iso.slice(0, 10).replaceAll('-', '/')

/** "2026-12" → "كانون الأول 2026". */
export const formatMonth = (month: string) => `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`

export const lineLabel = (line: Line) => (line === 'golden' ? 'خط ذهبي' : 'خط عادي')
export const methodLabel = (m: PaymentMethod) => (m === 'superqi' ? 'سوبر كي' : 'نقداً')

/** The API's own Arabic message when it has one; otherwise `fallback` (network or unexpected errors). */
export const errorMessage = (e: unknown, fallback: string) =>
  e instanceof ApiError && e.code !== 'SERVER_ERROR' ? e.message : fallback

/** Local calendar month, "2026-12". */
export const thisMonth = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`

/** "2026-12" + 1 → "2027-01". */
export const addMonths = (month: string, n: number) =>
  thisMonth(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + n, 1))
