import { request } from './client';
import { ENDPOINTS as E } from './endpoints';
import { USE_MOCK } from './config';
import type * as T from './types';

/** Centralized API service: every backend call the owner dashboard makes. */
export const api = {
  createGenerator: (b: T.GeneratorCreate) => request<T.Generator>(E.generators, { method: 'POST', body: b }),
  getMyGenerator: () => request<T.Generator>(E.generatorMe),
  getDashboard: () => request<T.DashboardData>(E.dashboard),

  getSubscribers: (f: T.SubscriberFilters = {}) => request<T.SubscribersResponse>(E.subscribers, { query: { ...f } }),
  createSubscriber: (b: T.SubscriberCreate) => request<T.Subscriber>(E.subscribers, { method: 'POST', body: b }),
  updateSubscriber: (id: number, b: T.SubscriberUpdate) => request<T.Subscriber>(E.subscriberById(id), { method: 'PUT', body: b }),
  /** Real mode: multipart `file` (backend is the source of truth for validation). Mock mode: uses the parsed rows. */
  importSubscribers: (file: File, rows: T.ImportRowInput[]) => {
    if (USE_MOCK) return request<T.ImportResult>(E.subscribersImport, { method: 'POST', body: { rows } });
    const fd = new FormData();
    fd.append('file', file);
    return request<T.ImportResult>(E.subscribersImport, { method: 'POST', formData: fd });
  },

  getPricing: () => request<T.PricingResponse>(E.pricing),
  savePricing: (b: T.PricingCreate) => request<T.PricingEntry>(E.pricing, { method: 'POST', body: b }),

  generateBills: (b: T.GenerateBillsRequest) => request<T.GenerateBillsResult>(E.billsGenerate, { method: 'POST', body: b }),
  getBills: (f: T.BillFilters = {}) => request<T.BillsResponse>(E.bills, { query: { ...f } }),

  getPayments: (f: T.PaymentFilters = {}) => request<T.PaymentsResponse>(E.payments, { query: { ...f } }),
  createCashPayment: (b: T.CashPaymentRequest) =>
    request<T.CashPaymentResult>(E.cashPayment, { method: 'POST', body: b, headers: { 'Idempotency-Key': b.idempotency_key } }),

  getOverdue: () => request<T.OverdueResponse>(E.overdue),
  remind: (b: T.RemindRequest) => request<T.RemindResult>(E.remind, { method: 'POST', body: b }),

  getNotifications: () => request<T.AppNotification[]>(E.notifications),
  markAllNotificationsRead: () => request<{ ok: boolean }>(E.notificationsReadAll, { method: 'POST' }),
};
