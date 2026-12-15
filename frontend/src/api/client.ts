import { ApiError, type CustomerApi, type ErrorCode } from './types'

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
const CUSTOMER_ID = '1' // demo identity, README Section 9

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(BASE + path, {
      ...init,
      headers: { 'Content-Type': 'application/json', 'X-Customer-Id': CUSTOMER_ID, ...init?.headers },
    })
  } catch {
    throw new ApiError('SERVER_ERROR', 'تعذر الاتصال بالخادم', 0)
  }
  const body: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const err = isErrorBody(body) ? body.error : undefined
    throw new ApiError(err?.code ?? 'SERVER_ERROR', err?.message ?? 'حدث خطأ غير متوقع', res.status)
  }
  // Trust boundary: the backend is our own and follows README Section 9.
  return body as T
}

/** Narrows `{ error: { code, message } }` (README Section 9 error format). */
function isErrorBody(b: unknown): b is { error: { code?: ErrorCode; message?: string } } {
  return typeof b === 'object' && b !== null && 'error' in b && typeof b.error === 'object' && b.error !== null
}

export const client: CustomerApi = {
  getProfile: () => request('/api/customer/profile'),
  getBills: () => request('/api/customer/bills'),
  getBill: (id) => request(`/api/bills/${id}`),
  getBillByCode: (code) => request(`/api/bills/by-code/${encodeURIComponent(code)}`),
  pay: (billId) => request('/api/payments', { method: 'POST', body: JSON.stringify({ bill_id: billId }) }),
  getPayments: () => request('/api/customer/payments'),
  getReceipt: (id) => request(`/api/receipts/${id}`),
  getNotifications: () => request('/api/customer/notifications'),
  markNotificationRead: (id) => request(`/api/customer/notifications/${id}/read`, { method: 'POST' }),
}
