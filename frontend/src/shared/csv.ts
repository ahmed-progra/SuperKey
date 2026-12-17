// Subscriber CSV (README Section 9: header `name,phone,amps,line`). No library.
// Used by the import preview and by the mock, so both judge every row the same way.
import type { Line } from '../api/types.ts'

export interface CsvRow { row: number; name: string; phone: string; amps: number; line: Line; problems: string[] }
export type ParsedCsv = { ok: true; rows: CsvRow[] } | { ok: false; error: string }

// README names first; Arabic headers are accepted too (teammate 2's template used them).
const HEADERS = {
  name: ['name', 'الاسم', 'اسم المشترك', 'الاسم الكامل'],
  phone: ['phone', 'الهاتف', 'رقم الهاتف'],
  amps: ['amps', 'الأمبيرات', 'الامبيرات', 'عدد الأمبيرات'],
  line: ['line', 'الخط', 'نوع الخط'],
}

/** BOM first so Excel opens the Arabic names correctly. */
export const CSV_TEMPLATE = '﻿name,phone,amps,line\r\nحسين علي كريم,07701234560,10,golden\r\nسارة محمود,07809876543,5,normal\r\n'

const westernDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))

// Zero is an invalid sentinel. Do not coerce exponents, fractions or unsafe integers.
export function positiveInteger(text: string) {
  const digits = westernDigits(text.trim())
  const value = Number(digits)
  return /^\d+$/.test(digits) && Number.isSafeInteger(value) && value > 0 ? value : 0
}

/** 07xx…, +9647xx…, 7xx… (Excel drops the 0) and Arabic-Indic digits all become 07xxxxxxxxx. */
export function normalizePhone(input: string) {
  const raw = westernDigits(input.trim())
  if (!/^(?:\+964|\d)[\d ()-]*$/.test(raw)) return ''
  const d = raw.replace(/[+ ()-]/g, '')
  if (d.startsWith('964')) return '0' + d.slice(3)
  return /^7\d{9}$/.test(d) ? '0' + d : d
}
export const isValidPhone = (phone: string) => /^07\d{9}$/.test(phone)

/** Rows of cells. Handles quotes, "" escapes, CRLF, a BOM and `;` separators (Excel in some locales). */
export function splitCsv(text: string): string[][] {
  text = text.replace(/^﻿/, '')
  const head = text.slice(0, text.search(/\r?\n|$/))
  const sep = head.split(';').length > head.split(',').length ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (text[i + 1] === '"') { cell += '"'; i++ }
      else quoted = false
    } else if (c === '"') quoted = true
    else if (c === sep) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += c
  }
  if (quoted) throw new SyntaxError('Unclosed CSV field')
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows
}

export function parseSubscribersCsv(text: string): ParsedCsv {
  // Preserve spreadsheet record numbers even when blank records are skipped.
  let records
  try {
    records = splitCsv(text)
  } catch {
    return { ok: false, error: 'تحقّق من علامات الاقتباس في ملف CSV.' }
  }
  const [header, ...body] = records
    .map((cells, i) => ({ cells, row: i + 1 }))
    .filter(({ cells }) => cells.some((c) => c.trim()))
  const head = header?.cells
  if (!head) return { ok: false, error: 'الملف فارغ.' }
  const keys = head.map((h) => h.trim().toLowerCase())
  const col = (k: keyof typeof HEADERS) => keys.findIndex((h) => HEADERS[k].includes(h))
  if (col('name') < 0 || col('phone') < 0 || col('amps') < 0) {
    return { ok: false, error: 'يجب أن يبدأ الملف بسطر العناوين: name,phone,amps,line' }
  }
  if (!body.length) return { ok: false, error: 'لا توجد صفوف بيانات بعد سطر العناوين.' }
  return {
    ok: true,
    rows: body.map(({ cells, row }) => {
      const get = (k: keyof typeof HEADERS) => (col(k) < 0 ? '' : (cells[col(k)] ?? '').trim())
      const name = get('name')
      const phone = normalizePhone(get('phone'))
      const amps = positiveInteger(get('amps'))
      const lineRaw = get('line')
      const golden = /^(golden|ذهبي)$/i.test(lineRaw)
      const problems: string[] = []
      if (!name) problems.push('الاسم مفقود')
      if (!isValidPhone(phone)) problems.push('رقم الهاتف غير صحيح')
      if (!Number.isInteger(amps) || amps <= 0) problems.push('عدد الأمبيرات غير صحيح')
      if (lineRaw && !golden && !/^(normal|regular|عادي)$/i.test(lineRaw)) problems.push('نوع الخط غير معروف')
      return { row, name, phone, amps, line: golden ? 'golden' : 'normal', problems }
    }),
  }
}
