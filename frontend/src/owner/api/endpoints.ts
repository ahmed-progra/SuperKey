/** Centralized API paths – exactly as in the shared API contract. */
export const ENDPOINTS = {
  generators: '/api/generators',
  generatorMe: '/api/generators/me',
  dashboard: '/api/generators/me/dashboard',
  subscribers: '/api/generators/me/subscribers',
  subscriberById: (id: number) => `/api/subscribers/${id}`,
  subscribersImport: '/api/generators/me/subscribers/import',
  pricing: '/api/generators/me/pricing',
  billsGenerate: '/api/generators/me/bills/generate',
  bills: '/api/generators/me/bills',
  payments: '/api/generators/me/payments',
  cashPayment: '/api/payments/cash',
  overdue: '/api/generators/me/overdue',
  remind: '/api/notifications/remind',
  // Proposed (NOT in the contract yet – documented in docs/BACKEND_INTEGRATION.md)
  notifications: '/api/generators/me/notifications',
  notificationsReadAll: '/api/generators/me/notifications/read-all',
} as const;
