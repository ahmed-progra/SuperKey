import { ApiError, type CustomerApi, type ErrorCode, type OwnerApi } from './types'
import { importResult, subscriberList } from './validation'

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
// Demo identities, README Section 9.
const CUSTOMER = { 'X-Customer-Id': '1' }
const OWNER = { 'X-Owner-Id': '1' }

async function request<T>(path: string, identity: Record<string, string>, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    // A FormData body sets its own multipart Content-Type (with boundary).
    const json: Record<string, string> = init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }
    res = await fetch(BASE + path, { ...init, headers: { ...json, ...identity } })
  } catch {
    throw new ApiError('SERVER_ERROR', 'تعذر الاتصال بالخادم', 0)
  }
  const body: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const err = isErrorBody(body) ? body.error : undefined
    throw new ApiError(err?.code ?? 'SERVER_ERROR', err?.message ?? 'حدث خطأ غير متوقع', res.status)
  }
  if (body == null && !path.endsWith('/read') && !path.endsWith('/remind') && init?.method !== 'DELETE') {
    throw new ApiError('SERVER_ERROR', 'استجابة الخادم غير مكتملة.', res.status)
  }
  return body as T
}

/** Narrows `{ error: { code, message } }` (README Section 9 error format). */
function isErrorBody(b: unknown): b is { error: { code?: ErrorCode; message?: string } } {
  if (!b || typeof b !== 'object' || !('error' in b) || !b.error || typeof b.error !== 'object') return false
  return 'code' in b.error && typeof b.error.code === 'string' && !!b.error.code &&
    'message' in b.error && typeof b.error.message === 'string' && !!b.error.message.trim()
}

const customer = <T,>(path: string, init?: RequestInit) => request<T>(path, CUSTOMER, init)
const owner = <T,>(path: string, init?: RequestInit) => request<T>(path, OWNER, init)
const post = (body?: unknown): RequestInit => ({ method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })

export const client: CustomerApi = {
  getProfile: () => customer('/api/customer/profile'),
  getBills: () => customer('/api/customer/bills'),
  getBill: (id) => customer(`/api/bills/${id}`),
  getBillByCode: (code) => customer(`/api/bills/by-code/${encodeURIComponent(code)}`),
  pay: (billId) => customer('/api/payments', post({ bill_id: billId })),
  getPayments: () => customer('/api/customer/payments'),
  getReceipt: (id) => customer(`/api/receipts/${id}`),
  getNotifications: () => customer('/api/customer/notifications'),
  markNotificationRead: (id) => customer(`/api/customer/notifications/${id}/read`, { method: 'POST' }),
}

export const ownerClient: OwnerApi = {
  getSummary: (month) => owner(`/api/owner/summary?month=${month}`),
  getSubscribers: (q = '') => owner(`/api/owner/subscribers?q=${encodeURIComponent(q)}`).then(subscriberList),
  createSubscriber: (body) => owner('/api/owner/subscribers', post(body)),
  updateSubscriber: (id, body) => owner(`/api/owner/subscribers/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteSubscriber: (id) => owner(`/api/owner/subscribers/${id}`, { method: 'DELETE' }),
  importSubscribers: (file) => {
    const form = new FormData()
    form.append('file', file)
    return owner('/api/owner/subscribers/import', { method: 'POST', body: form }).then(importResult)
  },
  issueBills: (body) => owner('/api/owner/bills/issue', post(body)),
  getBills: (month, status) => owner(`/api/owner/bills?month=${month}${status ? `&status=${status}` : ''}`),
  getLate: () => owner('/api/owner/late'),
  remind: (billId) => owner(`/api/owner/bills/${billId}/remind`, post()),
  payCash: (billId) => owner(`/api/owner/bills/${billId}/cash`, post()),
  // Proposed endpoint, not in the contract yet: real mode shows an empty list instead of an error.
  getNotifications: async () => [],
  markNotificationsRead: async () => ({ ok: true }),
}
