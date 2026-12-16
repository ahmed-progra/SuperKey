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

console.log('mock checks passed')
