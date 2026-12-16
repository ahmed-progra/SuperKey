/**
 * MOCK API SERVER — preview/demo only (VITE_USE_MOCK=true).
 * Lives entirely in the browser (localStorage). It imitates the preliminary API contract
 * so every page can be exercised without Role 3's backend. NOT used when VITE_USE_MOCK=false.
 * All dashboard figures are COMPUTED from the mock records – nothing is hardcoded.
 */
import { ApiError } from '../api/client';
import { ENDPOINTS as E } from '../api/endpoints';
import type * as T from '../api/types';

interface DB {
  generator: T.Generator | null;
  subscribers: T.Subscriber[];
  pricing: T.PricingEntry[];
  bills: T.Bill[];
  payments: T.Payment[];
  notifications: T.AppNotification[];
  idempotency: string[];
  seq: number;
}
const KEY = 'amperi_mock_db_v1';
const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const pad = (n: number) => String(n).padStart(2, '0');
const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const shiftMonth = (m: string, delta: number) => {
  const [y, mo] = m.split('-').map(Number);
  return monthKey(new Date(y, mo - 1 + delta, 1));
};
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const nowMonth = () => monthKey(new Date());

let db: DB = load();
function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DB;
  } catch { /* ignore */ }
  return { generator: null, subscribers: [], pricing: [], bills: [], payments: [], notifications: [], idempotency: [], seq: 1000 };
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* ignore */ }
}
export function resetMockDb() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  db = load();
}
const nextId = () => ++db.seq;

function statusOf(b: T.Bill): T.BillStatus {
  if (b.paid_amount >= b.amount) return 'paid';
  if (b.due_date < iso(new Date())) return 'overdue';
  return b.paid_amount > 0 ? 'partial' : 'pending';
}
const withStatus = (b: T.Bill): T.Bill => ({ ...b, status: statusOf(b) });
const need = <X,>(x: X | null | undefined, msg = 'لم يتم العثور على المولدة'): X => {
  if (!x) throw new ApiError(404, msg);
  return x;
};

const NAMES = ['حسين علي كريم', 'سارة محمود عبد الله', 'مصطفى جاسم محمد', 'كرار فاضل حسن', 'زيد طارق مجيد', 'نور الهدى صباح', 'عمر خالد سلمان', 'حسنين عبد الأمير', 'فاطمة زهير كاظم', 'ياسر عادل نجم', 'مريم حيدر جبار', 'علي رزاق ناصر', 'زينب كاظم عباس', 'أحمد سعد الله', 'رنا ماجد حسون', 'محمد باقر هادي', 'ليث عماد صالح', 'هدى فلاح مهدي', 'جعفر صادق نعمة', 'إيمان وليد شاكر', 'بلال ثامر حمد', 'دعاء منير علوان', 'قاسم جبار عطية', 'شهد أسعد رحيم'];

function seed(g: T.Generator) {
  const cur = nowMonth();
  db.subscribers = NAMES.map((n, i) => ({
    id: nextId(),
    full_name: n,
    phone: `07${[7, 8, 5, 7][i % 4]}${String(10000000 + ((i * 7391821) % 89999999)).slice(0, 8)}`,
    meter_code: `${i % 2 ? 'B' : 'A'}-${100 + i}`,
    amps: [5, 8, 10, 4, 6, 12][i % 6],
    line_type: g.golden_line_enabled && i % 3 !== 0 ? 'golden' : 'regular',
    status: i === 3 ? 'suspended' : 'active',
  }));
  const prices = [
    { m: shiftMonth(cur, -3), g: 15000, r: 10000 },
    { m: shiftMonth(cur, -2), g: 15000, r: 10000 },
    { m: shiftMonth(cur, -1), g: 14500, r: 9500 },
  ];
  db.pricing = prices.map((p) => ({ month: p.m, golden_price_per_amp: p.g, regular_price_per_amp: p.r, notes: 'تسعيرة معتمدة', approved: true }));
  prices.forEach((p, mi) => {
    db.subscribers.filter((s) => s.status === 'active').forEach((s, si) => {
      const price = s.line_type === 'golden' ? p.g : p.r;
      const [y, mo] = p.m.split('-').map(Number);
      const due = iso(new Date(y, mo - 1, g.billing_day + 5));
      const amount = price * s.amps;
      const id = nextId();
      const paidFull = (si + mi) % 5 !== 0 && !(mi === 2 && si % 6 === 1);
      const bill: T.Bill = {
        id, invoice_no: `INV-${y}-${String(id).padStart(4, '0')}`, subscriber_id: s.id, subscriber_name: s.full_name,
        meter_code: s.meter_code, line_type: s.line_type, amps: s.amps, price_per_amp: price, month: p.m, amount,
        paid_amount: paidFull ? amount : 0, due_date: due, status: 'pending',
      };
      db.bills.push(bill);
      if (paidFull) {
        const method: T.PaymentMethod = si % 3 === 0 ? 'cash' : si % 3 === 1 ? 'zaincash' : 'card';
        const pid = nextId();
        db.payments.push({
          id: pid, payment_no: `PAY-${pid}`, subscriber_id: s.id, subscriber_name: s.full_name, bill_id: id, invoice_no: bill.invoice_no,
          amount, method, status: 'confirmed', paid_at: iso(new Date(y, mo - 1, 3 + (si % 12), 10, 0)),
          recorded_by: method === 'cash' ? g.owner_name : null, notes: null,
          created_at: new Date(y, mo - 1, 3 + (si % 12), 10, 0).toISOString(), reference: method === 'cash' ? null : `TX-${pid}${si}`,
        });
      }
    });
  });
  db.notifications = [
    { id: nextId(), type: 'system', title: 'مرحباً بك في أمبيري', body: 'تم تسجيل مولدتك بنجاح. هذه بيانات معاينة تجريبية.', created_at: new Date().toISOString(), read: false },
  ];
}

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

export async function mockHandle<R>(method: string, path: string, query: Record<string, unknown>, body: unknown, _fd?: FormData): Promise<R> {
  await delay();
  const out = route(method, path, query, body);
  save();
  return JSON.parse(JSON.stringify(out)) as R;
}

function route(method: string, path: string, q: Record<string, unknown>, body: unknown): unknown {
  const str = (k: string) => String(q[k] ?? '').trim();

  if (path === E.generators && method === 'POST') {
    if (db.generator) throw new ApiError(409, 'لديك مولدة مسجلة مسبقاً');
    const b = body as T.GeneratorCreate;
    db.generator = { ...b, id: nextId() };
    seed(db.generator);
    return db.generator;
  }
  if (path === E.generatorMe) return need(db.generator, 'لا توجد مولدة مسجلة لهذا الحساب');
  const g = db.generator;

  if (path === E.dashboard) {
    need(g);
    const cur = nowMonth();
    const confirmed = db.payments.filter((p) => p.status === 'confirmed');
    const inMonth = (p: T.Payment, m: string) => p.paid_at.startsWith(m);
    const bills = db.bills.map(withStatus);
    const curBills = bills.filter((b) => b.month === cur);
    const billed = sum(curBills.map((b) => b.amount));
    const paidAmt = sum(curBills.map((b) => b.paid_amount));
    const unpaid = bills.filter((b) => b.status !== 'paid');
    const overdue = bills.filter((b) => b.status === 'overdue');
    const active = db.subscribers.filter((s) => s.status === 'active');
    const months = [-5, -4, -3, -2, -1, 0].map((d) => shiftMonth(cur, d));
    const res: T.DashboardData = {
      billing_month: cur,
      total_collected: sum(confirmed.filter((p) => inMonth(p, cur)).map((p) => p.amount)),
      collection_rate_percent: billed ? Math.round((paidAmt / billed) * 1000) / 10 : 0,
      active_subscribers: active.length,
      total_amps: sum(active.map((s) => s.amps)),
      pending_amount: sum(unpaid.filter((b) => b.status !== 'overdue').map((b) => b.amount - b.paid_amount)),
      pending_bills_count: unpaid.filter((b) => b.status !== 'overdue').length,
      overdue_amount: sum(overdue.map((b) => b.amount - b.paid_amount)),
      overdue_subscribers_count: new Set(overdue.map((b) => b.subscriber_id)).size,
      monthly_collection: months.map((m) => ({
        month: m,
        electronic: sum(confirmed.filter((p) => p.method !== 'cash' && inMonth(p, m)).map((p) => p.amount)),
        cash: sum(confirmed.filter((p) => p.method === 'cash' && inMonth(p, m)).map((p) => p.amount)),
      })),
      channel_breakdown: (['zaincash', 'card', 'cash'] as T.PaymentMethod[]).map((method) => ({
        method, amount: sum(confirmed.filter((p) => p.method === method).map((p) => p.amount)),
      })),
      recent_payments: [...db.payments].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6),
    };
    return res;
  }

  if (path === E.subscribers && method === 'GET') {
    need(g);
    const s = str('search').toLowerCase();
    let items = db.subscribers.filter((x) =>
      (!s || x.full_name.toLowerCase().includes(s) || x.phone.includes(s) || x.meter_code.toLowerCase().includes(s)) &&
      (!str('line_type') || x.line_type === str('line_type')) && (!str('status') || x.status === str('status')));
    const all = db.subscribers;
    const res: T.SubscribersResponse = {
      items, total: all.length, golden_count: all.filter((x) => x.line_type === 'golden').length, total_amps: sum(all.map((x) => x.amps)),
    };
    items = [...items];
    return res;
  }
  if (path === E.subscribers && method === 'POST') {
    need(g);
    const b = body as T.SubscriberCreate;
    if (db.subscribers.some((x) => x.meter_code.toLowerCase() === b.meter_code.toLowerCase())) throw new ApiError(409, 'رقم الجوزة مستخدم مسبقاً');
    const sub: T.Subscriber = { ...b, id: nextId(), status: b.status ?? 'active' };
    db.subscribers.unshift(sub);
    return sub;
  }
  const upd = path.match(/^\/api\/subscribers\/(\d+)$/);
  if (upd && method === 'PUT') {
    const sub = need(db.subscribers.find((x) => x.id === Number(upd[1])), 'المشترك غير موجود');
    const b = body as T.SubscriberUpdate;
    if (b.meter_code && db.subscribers.some((x) => x.id !== sub.id && x.meter_code.toLowerCase() === b.meter_code!.toLowerCase())) throw new ApiError(409, 'رقم الجوزة مستخدم مسبقاً');
    Object.assign(sub, b);
    return sub;
  }
  if (path === E.subscribersImport && method === 'POST') {
    need(g);
    const rows = (body as { rows: T.ImportRowInput[] }).rows;
    const result: T.ImportResult = { imported_count: 0, skipped_count: 0, errors: [] };
    rows.forEach((r, i) => {
      if (db.subscribers.some((x) => x.meter_code.toLowerCase() === r.meter_code.toLowerCase())) {
        result.skipped_count++;
        result.errors.push({ row: i + 2, message: 'رقم الجوزة موجود مسبقاً' });
        return;
      }
      db.subscribers.push({ ...r, id: nextId(), status: 'active' });
      result.imported_count++;
    });
    db.notifications.unshift({ id: nextId(), type: 'import', title: 'اكتمل استيراد المشتركين', body: `تم استيراد ${result.imported_count} مشتركاً وتخطي ${result.skipped_count}.`, created_at: new Date().toISOString(), read: false });
    return result;
  }

  if (path === E.pricing && method === 'GET') {
    need(g);
    const sorted = [...db.pricing].sort((a, b) => b.month.localeCompare(a.month));
    return { current: sorted.find((p) => p.month === nowMonth()) ?? null, history: sorted.filter((p) => p.month !== nowMonth()) } as T.PricingResponse;
  }
  if (path === E.pricing && method === 'POST') {
    need(g);
    const b = body as T.PricingCreate;
    if (db.bills.some((x) => x.month === b.month)) throw new ApiError(409, 'لا يمكن تعديل التسعيرة بعد إصدار فواتير هذا الشهر');
    db.pricing = db.pricing.filter((p) => p.month !== b.month);
    const e: T.PricingEntry = { ...b, approved: true };
    db.pricing.push(e);
    return e;
  }

  if (path === E.billsGenerate && method === 'POST') {
    need(g);
    const b = body as T.GenerateBillsRequest;
    const price = db.pricing.find((p) => p.month === b.month);
    if (!price) throw new ApiError(400, 'يجب اعتماد تسعيرة هذا الشهر قبل إصدار الفواتير');
    if (db.bills.some((x) => x.month === b.month)) throw new ApiError(409, 'تم إصدار فواتير هذا الشهر مسبقاً ولا يمكن تكرارها');
    const [y, m] = b.month.split('-');
    const active = db.subscribers.filter((s) => s.status === 'active');
    let total = 0;
    active.forEach((s) => {
      const p = s.line_type === 'golden' ? price.golden_price_per_amp : price.regular_price_per_amp;
      const id = nextId();
      const amount = p * s.amps;
      total += amount;
      db.bills.push({ id, invoice_no: `INV-${y}-${String(id).padStart(4, '0')}`, subscriber_id: s.id, subscriber_name: s.full_name, meter_code: s.meter_code, line_type: s.line_type, amps: s.amps, price_per_amp: p, month: `${y}-${m}`, amount, paid_amount: 0, due_date: b.due_date, status: 'pending' });
    });
    db.notifications.unshift({ id: nextId(), type: 'system', title: 'تم إصدار الفواتير الشهرية', body: `صدرت ${active.length} فاتورة لشهر ${b.month}.`, created_at: new Date().toISOString(), read: false });
    return { month: b.month, generated_count: active.length, total_amount: total } as T.GenerateBillsResult;
  }
  if (path === E.bills) {
    need(g);
    const s = str('search').toLowerCase();
    const items = db.bills.map(withStatus)
      .filter((x) => (!s || x.subscriber_name.toLowerCase().includes(s) || x.invoice_no.toLowerCase().includes(s) || x.meter_code.toLowerCase().includes(s)) &&
        (!str('status') || x.status === str('status')) && (!str('month') || x.month === str('month')))
      .sort((a, b) => b.month.localeCompare(a.month) || b.id - a.id);
    return { items, total: items.length } as T.BillsResponse;
  }

  if (path === E.payments) {
    need(g);
    const s = str('search').toLowerCase();
    const all = db.payments.filter((p) => p.status === 'confirmed');
    const items = db.payments
      .filter((p) => (!s || p.subscriber_name.toLowerCase().includes(s) || p.invoice_no.toLowerCase().includes(s) || p.payment_no.toLowerCase().includes(s)) && (!str('method') || p.method === str('method')))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return {
      items,
      electronic_total: sum(all.filter((p) => p.method !== 'cash').map((p) => p.amount)),
      cash_total: sum(all.filter((p) => p.method === 'cash').map((p) => p.amount)),
      confirmed_count: all.length,
    } as T.PaymentsResponse;
  }
  if (path === E.cashPayment && method === 'POST') {
    need(g);
    const b = body as T.CashPaymentRequest;
    if (db.idempotency.includes(b.idempotency_key)) throw new ApiError(409, 'تم استلام هذا الطلب مسبقاً — لن يتم تسجيل الدفعة مرتين');
    const bill = need(db.bills.find((x) => x.id === b.bill_id), 'الفاتورة غير موجودة');
    const remaining = bill.amount - bill.paid_amount;
    if (remaining <= 0) throw new ApiError(409, 'هذه الفاتورة مدفوعة بالكامل');
    if (!(b.amount > 0)) throw new ApiError(422, 'المبلغ يجب أن يكون أكبر من صفر');
    if (b.amount > remaining) throw new ApiError(422, `المبلغ يتجاوز المتبقي على الفاتورة (${remaining})`);
    bill.paid_amount += b.amount;
    db.idempotency.push(b.idempotency_key);
    const id = nextId();
    const payment: T.Payment = {
      id, payment_no: `RCP-${new Date().getFullYear()}-${id}`, subscriber_id: bill.subscriber_id, subscriber_name: bill.subscriber_name,
      bill_id: bill.id, invoice_no: bill.invoice_no, amount: b.amount, method: 'cash', status: 'confirmed', paid_at: b.received_at,
      recorded_by: b.collector_name || g!.owner_name, notes: b.notes || null, created_at: new Date().toISOString(), reference: null,
    };
    db.payments.push(payment);
    db.notifications.unshift({ id: nextId(), type: 'payment', title: 'تم تسجيل دفعة نقدية', body: `استلام ${b.amount} د.ع من ${bill.subscriber_name} عن الفاتورة ${bill.invoice_no}.`, created_at: new Date().toISOString(), read: false });
    return { payment, bill: withStatus(bill) } as T.CashPaymentResult;
  }

  if (path === E.overdue) {
    need(g);
    const today = new Date();
    const map = new Map<number, T.OverdueSubscriber>();
    db.bills.map(withStatus).filter((b) => b.status === 'overdue').forEach((b) => {
      const sub = db.subscribers.find((s) => s.id === b.subscriber_id);
      const days = Math.floor((today.getTime() - new Date(b.due_date).getTime()) / 86400000);
      const cur = map.get(b.subscriber_id) ?? { subscriber_id: b.subscriber_id, full_name: b.subscriber_name, phone: sub?.phone ?? '', meter_code: b.meter_code, overdue_amount: 0, overdue_days: 0, bill_ids: [] };
      cur.overdue_amount += b.amount - b.paid_amount;
      cur.overdue_days = Math.max(cur.overdue_days, days);
      cur.bill_ids.push(b.id);
      map.set(b.subscriber_id, cur);
    });
    const items = [...map.values()].sort((a, b) => b.overdue_days - a.overdue_days);
    return { items, total_overdue_amount: sum(items.map((i) => i.overdue_amount)), total_count: items.length } as T.OverdueResponse;
  }
  if (path === E.remind && method === 'POST') {
    need(g);
    const b = body as T.RemindRequest;
    if (!b.subscriber_ids?.length) throw new ApiError(422, 'اختر مشتركاً واحداً على الأقل');
    db.notifications.unshift({ id: nextId(), type: 'overdue', title: 'تم إرسال تذكير بالسداد', body: `أُرسل تذكير إلى ${b.subscriber_ids.length} مشترك متأخر.`, created_at: new Date().toISOString(), read: false });
    return { sent_count: b.subscriber_ids.length } as T.RemindResult;
  }

  if (path === E.notifications) {
    need(g);
    return [...db.notifications].sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  if (path === E.notificationsReadAll && method === 'POST') {
    db.notifications.forEach((n) => (n.read = true));
    return { ok: true };
  }
  throw new ApiError(404, `المسار غير موجود: ${path}`);
}
