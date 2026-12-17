// Fake backend: same functions as client.ts, enforcing the README Section 8 rules.
// Data lives in memory and in localStorage, so a page reload keeps demo payments.
import {
  ApiError,
  type AppNotification,
  type Bill,
  type BillStatus,
  type CustomerApi,
  type Line,
  type OwnerApi,
  type OwnerNotification,
  type Payment,
  type PaymentMethod,
  type Receipt,
  type Subscriber,
  type SubscriberInput,
} from './types.ts'
import { isValidPhone, normalizePhone, parseSubscribersCsv } from '../shared/csv.ts'
import { importMessage, issueMessage } from '../shared/count.ts'

interface Sub { id: number; name: string; phone: string; amps: number; line: Line }
interface BillRow { id: number; code: string; subscriber_id: number; month: string; amps: number; line: Line; price_per_amp: number; total: number; issued_at: string; due_date: string; status: BillStatus }
interface PaymentRow { id: number; bill_id: number; method: PaymentMethod; amount: number; paid_at: string; transaction_no: string; paid_by_subscriber_id: number | null }
interface ReceiptRow { id: number; payment_id: number; receipt_no: string; created_at: string }
interface NotifRow extends AppNotification { subscriber_id: number }
// One store for both roles: what the owner does, the customer sees, and the other way round.
interface Db {
  subscribers: Sub[]; bills: BillRow[]; payments: PaymentRow[]; receipts: ReceiptRow[]; notifications: NotifRow[]
  dueSoonSent: number[]; ownerNotifications: OwnerNotification[]
}

const GENERATOR = { generator_name: 'مولدة الحي - حي الجامعة', owner_name: 'أبو مصطفى' }
const PRICE: Record<Line, number> = { golden: 12000, normal: 8000 }
const ME = 1
const SEED_SUBS: Sub[] = [
  { id: 1, name: 'علي حسين كاظم', phone: '07701234567', amps: 5, line: 'golden' },
  { id: 2, name: 'زينب عبد الله جاسم', phone: '07712345678', amps: 4, line: 'normal' },
  { id: 3, name: 'حيدر كريم عباس', phone: '07723456789', amps: 10, line: 'golden' },
  { id: 4, name: 'مريم سعد محمود', phone: '07734567890', amps: 3, line: 'normal' },
  { id: 5, name: 'مصطفى جبار علي', phone: '07745678901', amps: 6, line: 'golden' },
  { id: 6, name: 'نور الهدى فاضل', phone: '07756789012', amps: 2, line: 'normal' },
  { id: 7, name: 'عباس ناصر حسن', phone: '07767890123', amps: 8, line: 'normal' },
  { id: 8, name: 'سارة محمد رضا', phone: '07778901234', amps: 5, line: 'golden' },
]
const STORE_KEY = 'amperi-mock-v2' // v2: subscribers and owner notifications live in the store
const DAY = 86_400_000

// Local wall-clock time, no zone suffix (README: "2026-12-15T18:30:00").
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString()
const iso = (d: Date) => local(d).slice(0, 19)
const isoDate = (d: Date) => local(d).slice(0, 10)
const pad = (n: number, w = 6) => String(n).padStart(w, '0')
const money = (n: number) => `${n.toLocaleString('en-US')} د.ع`
const nextId = (rows: { id: number }[]) => rows.reduce((m, r) => Math.max(m, r.id), 0) + 1

function seed(today: Date): Db {
  const db: Db = { subscribers: structuredClone(SEED_SUBS), bills: [], payments: [], receipts: [], notifications: [], dueSoonSent: [], ownerNotifications: [] }
  // Seed cycle issued 14 days ago → due 4 days ago, so customer 1 is overdue (README Section 10).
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
  for (let m = 5; m >= 2; m--) addBill(db.subscribers[0], m, 'paid')
  // Previous month: everyone paid.
  for (const s of db.subscribers) addBill(s, 1, 'paid')
  // Latest seeded cycle: customer 1 unpaid & overdue, 3 paid, 1 paid_cash, rest unpaid.
  const current: BillStatus[] = ['unpaid', 'unpaid', 'paid', 'paid', 'paid', 'paid_cash', 'unpaid', 'unpaid']
  db.subscribers.forEach((s, i) => {
    const bill = addBill(s, 0, current[i])
    notify(db, s.id, 'bill_issued', `صدرت فاتورة شهر ${Number(bill.month.slice(5))}`,
      `مبلغ ${money(bill.total)}، تاريخ الاستحقاق ${bill.due_date.replaceAll('-', '/')}`, bill.id, bill.issued_at)
  })
  const issued = db.bills.filter((b) => b.month === db.bills.at(-1)!.month)
  db.ownerNotifications.push({ id: 1, type: 'system', title: 'تم إصدار الفواتير',
    body: `${issueMessage(issued.length)} لشهر ${issued[0].month.replace('-', '/')} بمبلغ ${money(issued.reduce((a, b) => a + b.total, 0))}`,
    is_read: false, created_at: issued[0].issued_at })
  // `!`: the seed above always gives customer 1 an unpaid current bill.
  const mine = db.bills.find((b) => b.subscriber_id === ME && b.status === 'unpaid')!
  notify(db, ME, 'reminder', 'تذكير بدفع الاشتراك', `يرجى دفع فاتورة ${mine.code} قبل انقطاع الخدمة`, mine.id,
    iso(new Date(today.getTime() - DAY)))
  return db
}

function notify(db: Db, subscriber_id: number, type: AppNotification['type'], title: string, body: string, bill_id: number | null, created_at: string) {
  db.notifications.push({ id: nextId(db.notifications), subscriber_id, type, title, body, bill_id, is_read: false, created_at })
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

// Serialize each read/modify/write across tabs, never the simulated network delay.
function withStoreLock<T>(action: () => T): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) {
    return navigator.locks.request(STORE_KEY, action)
  }
  return Promise.resolve().then(action)
}

export function createMock(now: () => Date = () => new Date(), persist = typeof window !== 'undefined'): CustomerApi & { owner: OwnerApi } {
  let db = seed(now())
  let snapshot: string | null = null
  function refresh() {
    let raw
    try { raw = localStorage.getItem(STORE_KEY) } catch {
      persist = false // Storage disabled: keep the isolated in-memory demo usable.
      return
    }
    if (raw !== null) {
      db = JSON.parse(raw)
    } else {
      db = seed(now())
      try { localStorage.setItem(STORE_KEY, JSON.stringify(db)) } catch {
        persist = false
        return
      }
    }
    snapshot = raw ?? JSON.stringify(db)
  }
  const save = () => {
    if (!persist) return
    // On older browsers without Web Locks, reject detected conflicts.
    if (localStorage.getItem(STORE_KEY) !== snapshot) {
      throw new ApiError('VALIDATION_ERROR', 'تغيّرت بيانات العرض. أعد تحميل الصفحة.', 409)
    }
    localStorage.setItem(STORE_KEY, JSON.stringify(db))
  }

  // `!` lookups below follow ids this mock wrote itself (subscriber_id, bill_id,
  // payment_id), so they always resolve. Ids from callers go through findBill / 404.
  const sub = (id: number) => db.subscribers.find((s) => s.id === id)!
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
  async function reply<T>(fn: () => T, ms = 350): Promise<T> {
    await new Promise<void>((resolve) => setTimeout(resolve, ms))
    if (!persist) return structuredClone(fn())
    return withStoreLock(() => {
      refresh()
      return structuredClone(fn())
    })
  }

  // ---- owner helpers ----
  const thisMonth = () => today().slice(0, 7)
  const toSubscriber = (s: Sub): Subscriber => ({
    ...s,
    current_bill_status: db.bills.find((b) => b.subscriber_id === s.id && b.month === thisMonth())?.status ?? null,
  })
  const findSub = (id: number) => {
    const s = db.subscribers.find((x) => x.id === id)
    if (!s) throw new ApiError('NOT_FOUND', 'المشترك غير موجود', 404)
    return s
  }
  const checkSub = (b: SubscriberInput, editing?: number): SubscriberInput => {
    const name = String(b.name ?? '').trim()
    const phone = normalizePhone(String(b.phone ?? ''))
    if (!name || !isValidPhone(phone) || !Number.isSafeInteger(b.amps) || b.amps <= 0 || (b.line !== 'normal' && b.line !== 'golden')) {
      throw new ApiError('VALIDATION_ERROR', 'تحقّق من الاسم ورقم الهاتف (07XXXXXXXXX) وعدد الأمبيرات ونوع الخط', 400)
    }
    if (db.subscribers.some((s) => s.id !== editing && s.phone === phone)) {
      throw new ApiError('VALIDATION_ERROR', 'رقم الهاتف مسجّل مسبقاً', 400)
    }
    return { name, phone, amps: b.amps, line: b.line }
  }
  function ownerNote(type: OwnerNotification['type'], title: string, body: string) {
    db.ownerNotifications.push({ id: nextId(db.ownerNotifications), type, title, body, is_read: false, created_at: iso(now()) })
  }
  const nextCode = () => `AMP-${db.bills.reduce((m, b) => Math.max(m, Number(b.code.slice(4)) || 0), 1000) + 1}`

  const owner: OwnerApi = {
    getSummary: (month) =>
      reply(() => {
        const bills = db.bills.filter((b) => b.month === month).map(toBill)
        const paid = bills.filter((b) => b.status !== 'unpaid')
        const unpaid = bills.filter((b) => b.status === 'unpaid')
        const sum = (xs: Bill[]) => xs.reduce((a, b) => a + b.total, 0)
        return {
          month, generator_name: GENERATOR.generator_name, bills_count: bills.length,
          paid_count: paid.length, unpaid_count: unpaid.length, overdue_count: unpaid.filter((b) => b.is_overdue).length,
          collected_amount: sum(paid), outstanding_amount: sum(unpaid),
        }
      }),

    getSubscribers: (q = '') =>
      reply(() => {
        const t = q.trim()
        return db.subscribers
          .filter((s) => !t || s.name.includes(t) || s.phone.includes(normalizePhone(t) || t))
          .map(toSubscriber)
          .sort((a, b) => a.name.localeCompare(b.name, 'ar'))
      }),

    createSubscriber: (body) =>
      reply(() => {
        const s: Sub = { id: nextId(db.subscribers), ...checkSub(body) }
        db.subscribers.push(s)
        save()
        return toSubscriber(s)
      }),

    // Old bills keep their copied amps/line/price (README Section 8).
    updateSubscriber: (id, body) =>
      reply(() => {
        const s = Object.assign(findSub(id), checkSub(body, id))
        save()
        return toSubscriber(s)
      }),

    deleteSubscriber: (id) =>
      reply(() => {
        findSub(id)
        if (db.bills.some((b) => b.subscriber_id === id && b.status !== 'unpaid') || db.payments.some((p) => p.paid_by_subscriber_id === id)) {
          throw new ApiError('SUBSCRIBER_HAS_PAYMENTS', 'لا يمكن حذف مشترك لديه فواتير مدفوعة', 409)
        }
        db.bills = db.bills.filter((b) => b.subscriber_id !== id)
        db.notifications = db.notifications.filter((n) => n.subscriber_id !== id)
        db.subscribers = db.subscribers.filter((s) => s.id !== id)
        save()
        return { ok: true as const }
      }),

    importSubscribers: (file) =>
      file.text().then((text) =>
        reply(() => {
          const parsed = parseSubscribersCsv(text)
          if (!parsed.ok) throw new ApiError('VALIDATION_ERROR', parsed.error, 400)
          const phones = new Set(db.subscribers.map((s) => s.phone))
          const errors: { row: number; message: string }[] = []
          let imported = 0
          let id = nextId(db.subscribers)
          for (const r of parsed.rows) {
            if (r.problems.length) { errors.push({ row: r.row, message: r.problems.join('، ') }); continue }
            if (phones.has(r.phone)) { errors.push({ row: r.row, message: 'مكرر: رقم الهاتف مسجّل مسبقاً' }); continue }
            phones.add(r.phone)
            db.subscribers.push({ id: id++, name: r.name, phone: r.phone, amps: r.amps, line: r.line })
            imported++
          }
          if (imported) ownerNote('import', 'اكتمل استيراد المشتركين', importMessage(imported, errors.length))
          save()
          return { imported, skipped: errors.length, errors }
        }, 600),
      ),

    issueBills: ({ month, price_per_amp_normal: normal, price_per_amp_golden: golden }) =>
      reply(() => {
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || ![normal, golden].every((p) => Number.isSafeInteger(p) && p > 0)) {
          throw new ApiError('VALIDATION_ERROR', 'أدخل الشهر وسعر الأمبير للخطين', 400)
        }
        const existing = db.bills.filter((b) => b.month === month)
        const billed = new Set(existing.map((b) => b.subscriber_id))
        const pending = db.subscribers.filter((s) => !billed.has(s.id))
        const estimate = pending.reduce((sum, s) => sum + s.amps * (s.line === 'golden' ? golden : normal),
          existing.reduce((sum, b) => sum + b.total, 0))
        if (!Number.isSafeInteger(estimate)) throw new ApiError('VALIDATION_ERROR', 'إجمالي الفواتير يتجاوز النطاق الآمن', 400)
        const at = now()
        let issued = 0
        const skipped = db.subscribers.length - pending.length
        let total = 0
        for (const s of pending) {
          const price = s.line === 'golden' ? golden : normal
          const bill: BillRow = {
            id: nextId(db.bills), code: nextCode(), subscriber_id: s.id, month, amps: s.amps, line: s.line,
            price_per_amp: price, total: s.amps * price, issued_at: iso(at),
            due_date: isoDate(new Date(at.getTime() + 10 * DAY)), status: 'unpaid',
          }
          db.bills.push(bill)
          issued++
          total += bill.total
          notify(db, s.id, 'bill_issued', `صدرت فاتورة شهر ${Number(month.slice(5))}`,
            `مبلغ ${money(bill.total)}، تاريخ الاستحقاق ${bill.due_date.replaceAll('-', '/')}`, bill.id, bill.issued_at)
        }
        if (issued) ownerNote('system', 'تم إصدار الفواتير', `${issueMessage(issued)} لشهر ${month.replace('-', '/')} بمبلغ ${money(total)}`)
        save()
        return { issued, skipped, total_amount: total }
      }, 700),

    getBills: (month, status) =>
      reply(() =>
        db.bills.filter((b) => b.month === month).map(toBill)
          .filter((b) => !status || (status === 'overdue' ? b.is_overdue : b.status === status))
          .sort((a, b) => a.subscriber_name.localeCompare(b.subscriber_name, 'ar')),
      ),

    getLate: () =>
      reply(() => db.bills.map(toBill).filter((b) => b.is_overdue).sort((a, b) => a.due_date.localeCompare(b.due_date))),

    remind: (billId) =>
      reply(() => {
        const b = findBill((x) => x.id === billId)
        if (b.status !== 'unpaid') throw new ApiError('VALIDATION_ERROR', 'هذه الفاتورة مدفوعة، لا حاجة للتذكير', 400)
        notify(db, b.subscriber_id, 'reminder', 'تذكير بدفع الاشتراك', `يرجى دفع فاتورة ${b.code} قبل انقطاع الخدمة`, b.id, iso(now()))
        save()
        return { ok: true as const }
      }),

    payCash: (billId) =>
      reply(() => {
        const bill = findBill((b) => b.id === billId)
        if (bill.status !== 'unpaid') throw new ApiError('BILL_ALREADY_PAID', 'هذه الفاتورة مدفوعة مسبقاً', 409)
        const payment = recordPayment(db, bill, 'cash', null, now())
        notify(db, bill.subscriber_id, 'payment_success', 'تم الدفع بنجاح',
          `تم تسجيل دفع نقدي لفاتورة ${bill.code} بمبلغ ${money(bill.total)}`, bill.id, payment.paid_at)
        save()
        return toPayment(payment)
      }, 700),

    getNotifications: () => reply(() => [...db.ownerNotifications].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)),

    markNotificationsRead: () =>
      reply(() => {
        for (const n of db.ownerNotifications) n.is_read = true
        save()
        return { ok: true as const }
      }, 100),
  }

  return {
    owner,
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
        const amount = money(bill.total)
        notify(db, bill.subscriber_id, 'payment_success', 'تم الدفع بنجاح',
          paidBy ? `دفع ${sub(ME).name} فاتورتك ${bill.code} بمبلغ ${amount}` : `تم دفع فاتورة ${bill.code} بمبلغ ${amount}`,
          bill.id, payment.paid_at)
        ownerNote('payment', 'دفعة جديدة عبر سوبر كي', `دفع ${sub(ME).name} فاتورة ${bill.code} (${sub(bill.subscriber_id).name}) بمبلغ ${amount}`)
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
  return withStoreLock(() => {
    for (const key of [STORE_KEY, 'amperi-mock-v1', 'amperi_mock_db_v1']) localStorage.removeItem(key)
  })
}
