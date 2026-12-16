/**
 * Centralized TypeScript interfaces for the Amperi owner API.
 * ALL field names live here so they can be aligned with Role 3 (FastAPI) in one place.
 * Money is integer Iraqi Dinar (IQD). Dates are ISO strings (YYYY-MM-DD, or full ISO for timestamps).
 */

export type LineType = 'golden' | 'regular';
export type SubscriberStatus = 'active' | 'suspended';
export type BillStatus = 'paid' | 'pending' | 'overdue' | 'partial';
export type PaymentMethod = 'cash' | 'zaincash' | 'card';
export type PaymentStatus = 'confirmed' | 'pending' | 'failed';

export interface Generator {
  id: number;
  name: string;
  code: string;
  governorate: string;
  area: string;
  capacity_kva: number;
  max_amps: number | null;
  billing_day: number;
  golden_line_enabled: boolean;
  electronic_payments_enabled: boolean;
  owner_name: string;
  owner_phone: string;
}
export type GeneratorCreate = Omit<Generator, 'id'>;

export interface MonthlyCollectionPoint {
  month: string; // YYYY-MM
  electronic: number;
  cash: number;
}
export interface PaymentChannelShare {
  method: PaymentMethod;
  amount: number;
}
export interface DashboardData {
  billing_month: string; // YYYY-MM
  total_collected: number;
  collection_rate_percent: number;
  active_subscribers: number;
  total_amps: number;
  pending_amount: number;
  pending_bills_count: number;
  overdue_amount: number;
  overdue_subscribers_count: number;
  monthly_collection: MonthlyCollectionPoint[];
  channel_breakdown: PaymentChannelShare[];
  recent_payments: Payment[];
}

export interface Subscriber {
  id: number;
  full_name: string;
  phone: string;
  meter_code: string; // "رقم الجوزة"
  amps: number;
  line_type: LineType;
  status: SubscriberStatus;
}
export type SubscriberCreate = Omit<Subscriber, 'id' | 'status'> & { status?: SubscriberStatus };
export type SubscriberUpdate = Partial<Omit<Subscriber, 'id'>>;
export interface SubscriberFilters {
  search?: string;
  line_type?: LineType | '';
  status?: SubscriberStatus | '';
}
export interface SubscribersResponse {
  items: Subscriber[];
  total: number;
  golden_count: number;
  total_amps: number;
}

export interface ImportRowInput {
  full_name: string;
  phone: string;
  meter_code: string;
  amps: number;
  line_type: LineType;
}
export interface ImportRowError {
  row: number;
  message: string;
}
export interface ImportResult {
  imported_count: number;
  skipped_count: number;
  errors: ImportRowError[];
}

export interface PricingEntry {
  month: string; // YYYY-MM
  golden_price_per_amp: number;
  regular_price_per_amp: number;
  notes: string;
  approved: boolean;
}
export interface PricingResponse {
  current: PricingEntry | null;
  history: PricingEntry[];
}
export type PricingCreate = Omit<PricingEntry, 'approved'>;

export interface GenerateBillsRequest {
  month: string; // YYYY-MM
  due_date: string;
  notify_subscribers: boolean;
}
export interface GenerateBillsResult {
  month: string;
  generated_count: number;
  total_amount: number;
}

export interface Bill {
  id: number;
  invoice_no: string;
  subscriber_id: number;
  subscriber_name: string;
  meter_code: string;
  line_type: LineType;
  amps: number;
  price_per_amp: number;
  month: string;
  amount: number;
  paid_amount: number;
  due_date: string;
  status: BillStatus;
}
export interface BillFilters {
  search?: string;
  status?: BillStatus | '';
  month?: string;
}
export interface BillsResponse {
  items: Bill[];
  total: number;
}

export interface Payment {
  id: number;
  payment_no: string;
  subscriber_id: number;
  subscriber_name: string;
  bill_id: number;
  invoice_no: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  paid_at: string;
  // Audit fields (append-only history; never edited or deleted)
  recorded_by: string | null;
  notes: string | null;
  created_at: string;
  reference: string | null;
}
export interface PaymentFilters {
  search?: string;
  method?: PaymentMethod | '';
}
export interface PaymentsResponse {
  items: Payment[];
  electronic_total: number;
  cash_total: number;
  confirmed_count: number;
}

export interface CashPaymentRequest {
  bill_id: number;
  amount: number;
  received_at: string;
  collector_name: string;
  notes: string;
  /** Client-generated UUID so the backend can reject duplicate submissions. Sent as the `Idempotency-Key` header and in the body. */
  idempotency_key: string;
}
export interface CashPaymentResult {
  payment: Payment;
  bill: Bill;
}

export interface OverdueSubscriber {
  subscriber_id: number;
  full_name: string;
  phone: string;
  meter_code: string;
  overdue_amount: number;
  overdue_days: number;
  bill_ids: number[];
}
export interface OverdueResponse {
  items: OverdueSubscriber[];
  total_overdue_amount: number;
  total_count: number;
}

export interface RemindRequest {
  subscriber_ids: number[];
  channel?: 'app' | 'sms' | 'both';
}
export interface RemindResult {
  sent_count: number;
}

export type NotificationType = 'payment' | 'overdue' | 'import' | 'system';
/** NOT in the preliminary contract – see docs/BACKEND_INTEGRATION.md (missing endpoints). */
export interface AppNotification {
  id: number;
  type: NotificationType;
  title: string;
  body: string;
  created_at: string;
  read: boolean;
}
export interface ApiErrorBody {
  detail?: string | { msg: string }[];
}
