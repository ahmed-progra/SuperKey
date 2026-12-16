// Fake backend: same functions as client.ts, enforcing the README Section 8 rules.
// Data lives in memory and in localStorage, so a page reload keeps demo payments.
import {
  ApiError,
  type AppNotification,
  type Bill,
  type BillStatus,
  type CustomerApi,
  type Line,
  type Payment,
  type PaymentMethod,
  type Receipt,
} from './types.ts'

interface Sub { id: number; name: string; phone: string; amps: number; line: Line }
interface BillRow { id: number; code: string; subscriber_id: number; month: string; amps: number; line: Line; price_per_amp: number; total: number; issued_at: string; due_date: string; status: BillStatus }
interface PaymentRow { id: number; bill_id: number; method: PaymentMethod; amount: number; paid_at: string; transaction_no: string; paid_by_subscriber_id: number | null }
interface ReceiptRow { id: number; payment_id: number; receipt_no: string; created_at: string }
interface NotifRow extends AppNotification { subscriber_id: number }
interface Db { bills: BillRow[]; payments: PaymentRow[]; receipts: ReceiptRow[]; notifications: NotifRow[]; dueSoonSent: number[] }

const GENERATOR = { generator_name: 'مولدة الحي - حي الجامعة', owner_name: 'أبو مصطفى' }
const PRICE: Record<Line, number> = { golden: 12000, normal: 8000 }
const ME = 1
const SUBS: Sub[] = [
  { id: 1, name: 'علي حسين كاظم', phone: '07701234567', amps: 5, line: 'golden' },
  { id: 2, name: 'زينب عبد الله جاسم', phone: '07712345678', amps: 4, line: 'normal' },
  { id: 3, name: 'حيدر كريم عباس', phone: '07723456789', amps: 10, line: 'golden' },
  { id: 4, name: 'مريم سعد محمود', phone: '07734567890', amps: 3, line: 'normal' },
  { id: 5, name: 'مصطفى جبار علي', phone: '07745678901', amps: 6, line: 'golden' },
  { id: 6, name: 'نور الهدى فاضل', phone: '07756789012', amps: 2, line: 'normal' },
  { id: 7, name: 'عباس ناصر حسن', phone: '07767890123', amps: 8, line: 'normal' },
  { id: 8, name: 'سارة محمد رضا', phone: '07778901234', amps: 5, line: 'golden' },
]
const STORE_KEY = 'amperi-mock-v1'
const DAY = 86_400_000

// Local wall-clock time, no zone suffix (README: "2026-12-15T18:30:00").
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString()
const iso = (d: Date) => local(d).slice(0, 19)
const isoDate = (d: Date) => local(d).slice(0, 10)
const pad = (n: number, w = 6) => String(n).padStart(w, '0')

function seed(today: Date): Db {
  const db: Db = { bills: [], payments: [], receipts: [], notifications: [], dueSoonSent: [] }
  // Current month issued 14 days ago → due 4 days ago, so customer 1 is overdue (README Section 10).
  const issueFor = (monthsAgo: number) => {
    const d = new Date(today.getTime() - 14 * DAY)
    if (monthsAgo) {
      // Day ≤ 28 so stepping back never overflows (Mar 31 − 1 month ≠ Mar 3); local time, as isoDate prints.
      d.setDate(Math.min(d.getDate(), 28))
      d.setMonth(d.getMonth() - monthsAgo)
    }
    return d
  }
  let olderCode = 2000
  const addBill = (s: Sub, monthsAgo: number, status: BillStatus) => {
    const issued = issueFor(monthsAgo)
    const bill: BillRow = {
      id: db.bills.length + 1,
      code: monthsAgo === 0 ? `AMP-${1000 + s.id}` : `AMP-${++olderCode}`,
      subscriber_id: s.id,
      month: isoDate(issued).slice(0, 7),
      amps: s.amps,
      line: s.line,
      price_per_amp: PRICE[s.line],
      total: s.amps * PRICE[s.line],
      issued_at: iso(issued),
      due_date: isoDate(new Date(issued.getTime() + 10 * DAY)),
      status,
    }
    db.bills.push(bill)
    if (status !== 'unpaid') {
      recordPayment(db, bill, status === 'paid_cash' ? 'cash' : 'superqi', null, new Date(issued.getTime() + 3 * DAY))
    }
    return bill
  }
  // Customer 1 gets 5 paid months of history so the home chart has data.
  for (let m = 5; m >= 2; m--) addBill(SUBS[0], m, 'paid')
  // Previous month: everyone paid.
  for (const s of SUBS) addBill(s, 1, 'paid')
  // Current month: customer 1 unpaid & overdue, 3 paid, 1 paid_cash, rest unpaid.
  const current: BillStatus[] = ['unpaid', 'unpaid', 'paid', 'paid', 'paid', 'paid_cash', 'unpaid', 'unpaid']
  SUBS.forEach((s, i) => {
    const bill = addBill(s, 0, current[i])
    notify(db, s.id, 'bill_issued', `صدرت فاتورة شهر ${Number(bill.month.slice(5))}`,
      `مبلغ ${bill.total.toLocaleString('en-US')} د.ع، تاريخ الاستحقاق ${bill.due_date.replaceAll('-', '/')}`, bill.id, bill.issued_at)
  })
  // `!`: the seed above always gives customer 1 an unpaid current bill.
  const mine = db.bills.find((b) => b.subscriber_id === ME && b.status === 'unpaid')!
  notify(db, ME, 'reminder', 'تذكير بدفع الاشتراك', `يرجى دفع فاتورة ${mine.code} قبل انقطاع الخدمة`, mine.id,
    iso(new Date(today.getTime() - DAY)))
  return db
}

function notify(db: Db, subscriber_id: number, type: AppNotification['type'], title: string, body: string, bill_id: number | null, created_at: string) {
  db.notifications.push({ id: db.notifications.length + 1, subscriber_id, type, title, body, bill_id, is_read: false, created_at })
}

function recordPayment(db: Db, bill: BillRow, method: PaymentMethod, paidBy: number | null, at: Date) {
  const id = db.payments.length + 1
  const payment: PaymentRow = {
    id, bill_id: bill.id, method, amount: bill.total, paid_at: iso(at),
    transaction_no: `TXN-${isoDate(at).replaceAll('-', '')}-${pad(id)}`, paid_by_subscriber_id: paidBy,
  }
  db.payments.push(payment)
  db.receipts.push({ id, payment_id: id, receipt_no: `RCP-${pad(id)}`, created_at: payment.paid_at })
  bill.status = method === 'cash' ? 'paid_cash' : 'paid'
  return payment
}

export function createMock(now: () => Date = () => new Date(), persist = typeof localStorage !== 'undefined'): CustomerApi {
  let db: Db
  try {
    db = (persist && JSON.parse(localStorage.getItem(STORE_KEY) ?? 'null')) || seed(now())
  } catch {
    db = seed(now())
  }
  // Storage disabled or full must not crash the app: the demo keeps working in memory.
  const save = () => {
    try { if (persist) localStorage.setItem(STORE_KEY, JSON.stringify(db)) } catch { /* memory only */ }
  }
  save()

  // `!` lookups below follow ids this mock wrote itself (subscriber_id, bill_id,
  // payment_id), so they always resolve. Ids from callers go through findBill / 404.
  const sub = (id: number) => SUBS.find((s) => s.id === id)!
  const today = () => isoDate(now())
  const toBill = (b: BillRow): Bill => ({
    ...b,
    subscriber_name: sub(b.subscriber_id).name,
    ...GENERATOR,
    is_overdue: b.status === 'unpaid' && b.due_date < today(),
  })
  const toPayment = (p: PaymentRow): Payment => ({
    ...p,
    bill_code: db.bills.find((b) => b.id === p.bill_id)!.code,
    receipt_id: db.receipts.find((r) => r.payment_id === p.id)!.id,
  })
  const findBill = (pred: (b: BillRow) => boolean) => {
    const b = db.bills.find(pred)
    if (!b) throw new ApiError('NOT_FOUND', 'الفاتورة غير موجودة', 404)
    return b
  }
  // Simulated network latency so loading states are visible; returns a deep copy.
  const reply = <T,>(fn: () => T, ms = 350): Promise<T> =>
    new Promise((resolve, reject) =>
      setTimeout(() => {
        try {
          resolve(structuredClone(fn()))
        } catch (e) {
          reject(e)
        }
      }, ms),
    )

  return {
    getProfile: () => reply(() => ({ ...sub(ME), ...GENERATOR })),

    getBills: () =>
      reply(() =>
        db.bills.filter((b) => b.subscriber_id === ME).map(toBill)
          .sort((a, b) => b.month.localeCompare(a.month)),
      ),

    getBill: (id) => reply(() => toBill(findBill((b) => b.id === id))),

    getBillByCode: (code) =>
      reply(() => toBill(findBill((b) => b.code.toUpperCase() === code.trim().toUpperCase()))),

    pay: (billId) =>
      reply(() => {
        const bill = findBill((b) => b.id === billId)
        if (bill.status !== 'unpaid') throw new ApiError('BILL_ALREADY_PAID', 'هذه الفاتورة مدفوعة مسبقاً', 409)
        const paidBy = bill.subscriber_id === ME ? null : ME
        const payment = recordPayment(db, bill, 'superqi', paidBy, now())
        const amount = `${bill.total.toLocaleString('en-US')} د.ع`
        notify(db, bill.subscriber_id, 'payment_success', 'تم الدفع بنجاح',
          paidBy ? `دفع ${sub(ME).name} فاتورتك ${bill.code} بمبلغ ${amount}` : `تم دفع فاتورة ${bill.code} بمبلغ ${amount}`,
          bill.id, payment.paid_at)
        save()
        return toPayment(payment)
      }, 900),

    getPayments: () =>
      reply(() =>
        db.payments
          .filter((p) => {
            const bill = db.bills.find((b) => b.id === p.bill_id)!
            return p.paid_by_subscriber_id === ME || (bill.subscriber_id === ME && p.paid_by_subscriber_id === null)
          })
          .map(toPayment)
          .sort((a, b) => b.paid_at.localeCompare(a.paid_at)),
      ),

    getReceipt: (id) =>
      reply((): Receipt => {
        const r = db.receipts.find((x) => x.id === id)
        if (!r) throw new ApiError('NOT_FOUND', 'الوصل غير موجود', 404)
        const p = db.payments.find((x) => x.id === r.payment_id)!
        const bill = db.bills.find((b) => b.id === p.bill_id)!
        if (p.paid_by_subscriber_id !== ME && bill.subscriber_id !== ME) {
          throw new ApiError('FORBIDDEN', 'لا تملك صلاحية عرض هذا الوصل', 403)
        }
        return {
          id: r.id, receipt_no: r.receipt_no, transaction_no: p.transaction_no, bill_code: bill.code,
          month: bill.month, subscriber_name: sub(bill.subscriber_id).name, generator_name: GENERATOR.generator_name,
          amps: bill.amps, line: bill.line, price_per_amp: bill.price_per_amp, amount: p.amount,
          method: p.method, paid_at: p.paid_at, status: 'success',
          paid_by_name: p.paid_by_subscriber_id ? sub(p.paid_by_subscriber_id).name : null,
        }
      }),

    getNotifications: () =>
      reply(() => {
        // due_soon: unpaid bill due within 3 days, created once per bill on load.
        const t = today()
        const limit = isoDate(new Date(now().getTime() + 3 * DAY))
        for (const b of db.bills) {
          if (b.subscriber_id === ME && b.status === 'unpaid' && b.due_date >= t && b.due_date <= limit && !db.dueSoonSent.includes(b.id)) {
            db.dueSoonSent.push(b.id)
            notify(db, ME, 'due_soon', 'اقترب موعد الاستحقاق', `فاتورة ${b.code} تستحق في ${b.due_date.replaceAll('-', '/')}`, b.id, iso(now()))
          }
        }
        save()
        return db.notifications
          .filter((n) => n.subscriber_id === ME)
          .map(({ id, type, title, body, bill_id, is_read, created_at }) => ({ id, type, title, body, bill_id, is_read, created_at }))
          .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)
      }),

    markNotificationRead: (id) =>
      reply(() => {
        const n = db.notifications.find((x) => x.id === id && x.subscriber_id === ME)
        if (!n) throw new ApiError('NOT_FOUND', 'الإشعار غير موجود', 404)
        n.is_read = true
        save()
        return { ok: true as const }
      }, 100),
  }
}

export const mock = createMock()

/** Wipes stored demo data; the next page load re-seeds it. */
export function resetMockData() {
  localStorage.removeItem(STORE_KEY)
}
