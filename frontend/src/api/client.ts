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
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    const err = body?.error as { code?: ErrorCode; message?: string } | undefined
    throw new ApiError(err?.code ?? 'SERVER_ERROR', err?.message ?? 'حدث خطأ غير متوقع', res.status)
  }
  return body as T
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
