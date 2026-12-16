// Self-check for the mock backend rules. Run: node src/api/mock.check.ts
import { createMock } from './mock.ts'

function ok(cond: unknown, msg: string) {
  if (!cond) throw new Error('FAIL: ' + msg)
}

let now = new Date('2026-12-15T12:00:00Z')
const api = createMock(() => now, false)

const bills = await api.getBills()
ok(bills[0].month >= bills[1].month, 'bills newest first')
const current = bills[0]
ok(current.subscriber_name === 'علي حسين كاظم' && current.total === 60000, 'customer 1: 5 amps × 12,000')
ok(current.status === 'unpaid' && current.is_overdue, 'current bill unpaid + overdue')
ok(current.generator_name && current.owner_name, 'bill has generator_name + owner_name')
ok((await api.getProfile()).generator_name, 'profile has generator_name')

const family = await api.getBillByCode(' amp-1002 ')
ok(family.subscriber_id === 2 && family.status === 'unpaid', 'family bill by code')

// due_soon: move the clock to 2 days before the due date; created once only.
now = new Date(new Date(current.due_date).getTime() - 2 * 86_400_000)
const n1 = await api.getNotifications()
const n2 = await api.getNotifications()
ok(n1.filter((n) => n.type === 'due_soon').length === 1, 'due_soon created')
ok(n2.filter((n) => n.type === 'due_soon').length === 1, 'due_soon once per bill')
now = new Date('2026-12-15T12:00:00Z')

const own = await api.pay(current.id)
ok(own.receipt_id && own.paid_by_subscriber_id === null, 'own payment has receipt, no paid_by')
ok((await api.getBill(current.id)).status === 'paid', 'bill becomes paid')
await api.pay(current.id).then(
  () => ok(false, 'double pay must fail'),
  (e) => ok(e.code === 'BILL_ALREADY_PAID', 'double pay → BILL_ALREADY_PAID'),
)

const fam = await api.pay(family.id)
ok(fam.paid_by_subscriber_id === 1, 'family payment sets paid_by_subscriber_id')
const receipt = await api.getReceipt(fam.receipt_id)
ok(receipt.paid_by_name === 'علي حسين كاظم' && receipt.subscriber_name !== receipt.paid_by_name, 'receipt paid_by_name')

const payments = await api.getPayments()
ok(payments[0].paid_at >= payments[1].paid_at, 'payments newest first')
ok(payments.some((p) => p.id === fam.id) && payments.some((p) => p.id === own.id), 'payments include own + family')

const notes = await api.getNotifications()
ok(notes.some((n) => n.type === 'payment_success' && n.bill_id === current.id), 'payment_success for own bill')
ok(!notes.some((n) => n.type === 'payment_success' && n.bill_id === family.id), 'family payment notifies the bill owner, not the payer')

// Seed months: one bill per month for customer 1 on every day of the year (day 29–31 used to overflow).
for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 86_400_000) {
  const months = (await createMock(() => new Date(t), false).getBills()).map((b) => b.month)
  ok(new Set(months).size === 6 && months[0] === months.toSorted().at(-1), `seed months on ${new Date(t).toISOString().slice(0, 10)}: ${months}`)
}

// ---- Owner (README Section 9) and cross-role effects: one shared store ----
const fails = (p: Promise<unknown>, code: string, msg: string) =>
  p.then(() => ok(false, msg + ' must fail'), (e) => ok(e.code === code, `${msg} → ${code} (got ${e.code})`))
now = new Date('2026-12-15T12:00:00Z')
const m = createMock(() => now, false)
const o = m.owner
const month = '2026-12'

const s0 = await o.getSummary(month)
ok(s0.generator_name === 'مولدة الحي - حي الجامعة' && s0.bills_count === 8, 'summary: 8 bills this month')
ok(s0.paid_count === 4 && s0.unpaid_count === 4 && s0.overdue_count === 4, 'summary: 3 paid + 1 cash, 4 unpaid (all past due)')
ok((await o.getBills(month, 'paid_cash')).length === 1 && (await o.getLate()).length === 4, 'bills filter + late list')
ok((await o.getSubscribers()).find((x) => x.id === 1)?.current_bill_status === 'unpaid', 'subscriber current_bill_status')

// Owner records cash for AMP-1002 → the customer sees it paid (family lookup).
const b1002 = (await o.getBills(month)).find((b) => b.code === 'AMP-1002')!
const cash = await o.payCash(b1002.id)
ok(cash.method === 'cash' && cash.receipt_id, 'cash payment has a receipt')
ok((await m.getBillByCode('AMP-1002')).status === 'paid_cash', 'owner cash → customer sees AMP-1002 paid_cash')
await fails(o.payCash(b1002.id), 'BILL_ALREADY_PAID', 'cash twice')
await fails(m.pay(b1002.id), 'BILL_ALREADY_PAID', 'customer paying a cash-paid bill')

// Customer pays → the owner's collected amount rises by that bill.
const before = (await o.getSummary(month)).collected_amount
const mine = (await m.getBills())[0]
await m.pay(mine.id)
const s1 = await o.getSummary(month)
ok(s1.collected_amount === before + mine.total && s1.overdue_count === 2, 'customer pays → owner summary collected')
ok((await o.getNotifications()).some((n) => n.type === 'payment'), 'customer payment → owner notification')

// Remind reaches the customer; paid bills are refused.
const late = (await o.getLate())[0]
await o.remind(late.id)
await fails(o.remind(mine.id), 'VALIDATION_ERROR', 'remind a paid bill')

// Subscribers: validation, create, delete rules.
await fails(o.createSubscriber({ name: 'x', phone: '123', amps: 2, line: 'normal' }), 'VALIDATION_ERROR', 'bad phone')
const added = await o.createSubscriber({ name: 'جديد', phone: '+9647790000000', amps: 3, line: 'normal' })
ok(added.phone === '07790000000' && added.current_bill_status === null, 'create normalizes phone, no bill yet')
await fails(o.deleteSubscriber(1), 'SUBSCRIBER_HAS_PAYMENTS', 'delete a subscriber with payments')

// Issue: only the new subscriber gets a bill; reissue skips everyone.
const issued = await o.issueBills({ month, price_per_amp_normal: 8000, price_per_amp_golden: 12000 })
ok(issued.issued === 1 && issued.skipped === 8 && issued.total_amount === 24000, `issue skips existing (${JSON.stringify(issued)})`)
const again = await o.issueBills({ month, price_per_amp_normal: 8000, price_per_amp_golden: 12000 })
ok(again.issued === 0 && again.skipped === 9, 'reissue issues nothing')
const nb = (await o.getBills(month)).find((b) => b.subscriber_id === added.id)!
ok(nb.due_date === '2026-12-25' && /^AMP-\d+$/.test(nb.code), 'due = issue + 10 days, AMP code')
await o.deleteSubscriber(added.id)
ok(!(await o.getSubscribers()).some((x) => x.id === added.id), 'delete without payments')

// CSV import: header aliases, errors per row, duplicates skipped.
const csv = '\uFEFFname,phone,amps,line\nأحمد,07791111111,4,golden\nبلا هاتف,,3,normal\nمكرر,07701234567,2,normal\n'
const imp = await o.importSubscribers(new File([csv], 's.csv', { type: 'text/csv' }))
ok(imp.imported === 1 && imp.skipped === 2 && imp.errors.map((e) => e.row).join() === '3,4', `import (${JSON.stringify(imp)})`)
await fails(o.importSubscribers(new File(['foo,bar\n1,2'], 'x.csv')), 'VALIDATION_ERROR', 'csv without required columns')

console.log('mock checks passed')
