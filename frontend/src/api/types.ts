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
