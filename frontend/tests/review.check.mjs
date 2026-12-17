// Run from frontend with Node 24. All data is in memory.
import assert from 'node:assert/strict'
import test from 'node:test'
import { createMock } from '../src/api/mock.ts'
import { importResult, subscriberList } from '../src/api/validation.ts'
import { BILLS, SUBSCRIBERS, ROWS, countAr, importMessage, issueMessage } from '../src/shared/count.ts'
import { CSV_TEMPLATE, normalizePhone, parseSubscribersCsv, positiveInteger } from '../src/shared/csv.ts'

test('Arabic subject forms and neutral labels', () => {
  for (const [forms, one, two, few, many, label] of [
    [BILLS, 'فاتورة واحدة', 'فاتورتان', 'فواتير', 'فاتورة', 'عدد الفواتير'],
    [SUBSCRIBERS, 'مشترك واحد', 'مشتركان', 'مشتركين', 'مشتركاً', 'عدد المشتركين'],
    [ROWS, 'صف واحد', 'صفان', 'صفوف', 'صفاً', 'عدد الصفوف'],
  ]) {
    assert.equal(countAr(1, forms), one)
    assert.equal(countAr(2, forms), two)
    for (const n of [3, 4, 10]) assert.equal(countAr(n, forms), n + ' ' + few)
    for (const n of [11, 12, 19, 20, 21, 99]) assert.equal(countAr(n, forms), n + ' ' + many)
    for (const n of [0, 100, 101, 102, 103, 110, 111, 200, 202, 1000, 1002, 10000]) {
      assert.equal(countAr(n, forms), label + ': ' + n.toLocaleString('en-US'))
    }
  }
  assert.equal(issueMessage(0), 'لم تصدر أي فاتورة جديدة')
  assert.equal(issueMessage(2), 'صدرت فاتورتان')
  assert.equal(issueMessage(102), 'عدد الفواتير الصادرة: 102')
  assert.equal(importMessage(0, 2), 'لم يُضف أي مشترك · عدد الصفوف المتخطاة: 2')
  assert.equal(importMessage(1002, 0), 'عدد المشتركين المستوردين: 1,002')
})

test('CSV template, BOM, row numbers, quoted fields and invalid files', () => {
  for (const text of [CSV_TEMPLATE, CSV_TEMPLATE.slice(1)]) {
    assert.deepEqual(parseSubscribersCsv(text).rows.map(r => r.problems), [[], []])
  }
  const header = 'name,phone,amps,line\n'
  const data = parseSubscribersCsv(header + '\n"Ali, ""A""",07712345678,5,golden\nB,bad,1e3,no')
  assert.equal(data.rows[0].name, 'Ali, "A"')
  assert.equal(data.rows[0].row, 3)
  assert.equal(data.rows[1].problems.length, 3)
  for (const text of ['', 'bad', header, header + '"Ali,07712345678,5,golden']) {
    assert.equal(parseSubscribersCsv(text).ok, false)
  }
  const arabic = parseSubscribersCsv('الاسم;الهاتف;الأمبيرات\nعلي;٧٧١٢٣٤٥٦٧٨;٥')
  assert.deepEqual(arabic.rows[0], { name: 'علي', row: 2, phone: '07712345678', amps: 5, line: 'normal', problems: [] })
  assert.equal(normalizePhone('+964 771-234-5678'), '07712345678')
  assert.equal(normalizePhone('07712345678x'), '')
  for (const text of ['-1', '0', '0x10', '5.0', '1e3', '9007199254740992']) assert.equal(positiveInteger(text), 0)
})

test('malformed successful API payloads are rejected', () => {
  const sub = { id: 1, name: 'Test', phone: '07712345678', amps: 5, line: 'normal', current_bill_status: null }
  const result = { imported: 1, skipped: 1, errors: [{ row: 4, message: 'مكرر' }] }
  assert.deepEqual(subscriberList([sub]), [sub])
  assert.deepEqual(importResult(result), result)
  for (const data of [null, {}, [null], [{}], [{ ...sub, phone: 'bad' }], [{ ...sub, name: '' }]]) {
    assert.throws(() => subscriberList(data), { code: 'SERVER_ERROR' })
  }
  for (const data of [null, {}, { ...result, imported: -1 }, { ...result, skipped: '0' },
    { ...result, errors: null }, { ...result, errors: [{ row: 4 }] }]) {
    assert.throws(() => importResult(data), { code: 'SERVER_ERROR' })
  }
})

test('fixture, duplicate phones, overflow, collection and duplicate settlement', async () => {
  const api = createMock(() => new Date(2026, 11, 16, 12), false)
  const { owner } = api
  const month = '2026-12'
  const [bills, subs, summary] = await Promise.all([owner.getBills(month), owner.getSubscribers(), owner.getSummary(month)])
  assert.equal(subs.reduce((sum, s) => sum + s.amps, 0), 43)
  assert.deepEqual(bills.sort((a, b) => a.id - b.id).map(b => b.total), [60000, 32000, 120000, 24000, 72000, 16000, 64000, 60000])
  assert.deepEqual(summary, { month, generator_name: 'مولدة الحي - حي الجامعة', bills_count: 8, paid_count: 4,
    unpaid_count: 4, overdue_count: 4, collected_amount: 232000, outstanding_amount: 216000 })
  const invalid = { code: 'VALIDATION_ERROR', status: 400 }
  await assert.rejects(owner.createSubscriber({ ...subs[0], phone: '+964' + subs[0].phone.slice(1) }), invalid)
  await assert.rejects(owner.updateSubscriber(subs[1].id, subs[0]), invalid)
  await assert.rejects(owner.deleteSubscriber(1), { code: 'SUBSCRIBER_HAS_PAYMENTS', status: 409 })
  await assert.rejects(owner.issueBills({ month: '2027-01', price_per_amp_normal: Number.MAX_SAFE_INTEGER, price_per_amp_golden: 1 }), invalid)
  assert.deepEqual(await owner.getBills('2027-01'), [])
  await owner.payCash(14)
  assert.equal((await owner.getSummary(month)).collected_amount, 264000)
  await api.pay(13)
  for (const pay of [owner.payCash, api.pay]) {
    for (const id of [13, 14]) await assert.rejects(pay(id), { code: 'BILL_ALREADY_PAID', status: 409 })
  }
  assert.deepEqual(await owner.getSummary(month), { ...summary, paid_count: 6, unpaid_count: 2, overdue_count: 2,
    collected_amount: 324000, outstanding_amount: 124000 })
})
