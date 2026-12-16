// Mirrors README Section 9 exactly. Do not rename fields.

export type Line = 'normal' | 'golden'
export type BillStatus = 'unpaid' | 'paid' | 'paid_cash'
export type PaymentMethod = 'superqi' | 'cash'
export type NotificationType = 'bill_issued' | 'due_soon' | 'reminder' | 'payment_success'

export interface Profile {
  id: number
  name: string
  phone: string
  amps: number
  line: Line
  generator_name: string
  owner_name: string
}

export interface Bill {
  id: number
  code: string
  month: string
  subscriber_id: number
  subscriber_name: string
  generator_name: string
  owner_name: string
  amps: number
  line: Line
  price_per_amp: number
  total: number
  issued_at: string
  due_date: string
  status: BillStatus
  is_overdue: boolean
}

export interface Payment {
  id: number
  bill_id: number
  bill_code: string
  method: PaymentMethod
  amount: number
  paid_at: string
  transaction_no: string
  receipt_id: number
  paid_by_subscriber_id: number | null
}

export interface Receipt {
  id: number
  receipt_no: string
  transaction_no: string
  bill_code: string
  month: string
  subscriber_name: string
  generator_name: string
  amps: number
  line: Line
  price_per_amp: number
  amount: number
  method: PaymentMethod
  paid_at: string
  status: 'success'
  paid_by_name: string | null
}

export interface AppNotification {
  id: number
  type: NotificationType
  title: string
  body: string
  bill_id: number | null
  is_read: boolean
  created_at: string
}

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'BILL_ALREADY_PAID'
  | 'SUBSCRIBER_HAS_PAYMENTS'
  | 'SERVER_ERROR'

export class ApiError extends Error {
  code: ErrorCode
  status: number
  constructor(code: ErrorCode, message: string, status: number) {
    super(message)
    this.code = code
    this.status = status
  }
}

export interface CustomerApi {
  getProfile(): Promise<Profile>
  getBills(): Promise<Bill[]>
  getBill(id: number): Promise<Bill>
  getBillByCode(code: string): Promise<Bill>
  pay(billId: number): Promise<Payment>
  getPayments(): Promise<Payment[]>
  getReceipt(id: number): Promise<Receipt>
  getNotifications(): Promise<AppNotification[]>
  markNotificationRead(id: number): Promise<{ ok: true }>
}

// ---- Owner (README Section 9, "Owner endpoints") ----

export interface Subscriber {
  id: number
  name: string
  phone: string
  amps: number
  line: Line
  /** Status of this calendar month's bill, or null if not issued yet. */
  current_bill_status: BillStatus | null
}
export type SubscriberInput = Pick<Subscriber, 'name' | 'phone' | 'amps' | 'line'>

export interface OwnerSummary {
  month: string
  generator_name: string
  bills_count: number
  paid_count: number
  unpaid_count: number
  overdue_count: number
  collected_amount: number
  outstanding_amount: number
}

export interface ImportResult {
  imported: number
  skipped: number
  errors: { row: number; message: string }[]
}

export interface IssueRequest { month: string; price_per_amp_normal: number; price_per_amp_golden: number }
export interface IssueResult { issued: number; skipped: number; total_amount: number }

/** `status` filter of GET /api/owner/bills: a stored status, or `overdue` (is_overdue). */
export type OwnerBillFilter = BillStatus | 'overdue'

/**
 * PROPOSED endpoint, not in README Section 9: GET /api/owner/notifications.
 * Only the mock answers it; in real mode the owner sees an empty list.
 */
export interface OwnerNotification {
  id: number
  type: 'payment' | 'overdue' | 'import' | 'system'
  title: string
  body: string
  is_read: boolean
  created_at: string
}

export interface OwnerApi {
  getSummary(month: string): Promise<OwnerSummary>
  getSubscribers(q?: string): Promise<Subscriber[]>
  createSubscriber(body: SubscriberInput): Promise<Subscriber>
  updateSubscriber(id: number, body: SubscriberInput): Promise<Subscriber>
  deleteSubscriber(id: number): Promise<{ ok: true }>
  /** CSV with header `name,phone,amps,line`, sent as multipart field `file`. */
  importSubscribers(file: File): Promise<ImportResult>
  issueBills(body: IssueRequest): Promise<IssueResult>
  getBills(month: string, status?: OwnerBillFilter): Promise<Bill[]>
  getLate(): Promise<Bill[]>
  remind(billId: number): Promise<{ ok: true }>
  payCash(billId: number): Promise<Payment>
  getNotifications(): Promise<OwnerNotification[]>
  markNotificationsRead(): Promise<{ ok: true }>
}
