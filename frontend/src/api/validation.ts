import { ApiError, type ImportResult, type Subscriber } from './types.ts'
import { isValidPhone } from '../shared/csv.ts'

const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)
const count = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0

function isSubscriber(s: unknown): s is Subscriber {
  return object(s) && count(s.id) && s.id > 0 && typeof s.name === 'string' && !!s.name.trim() && typeof s.phone === 'string' &&
    isValidPhone(s.phone) && count(s.amps) && s.amps > 0 && (s.line === 'golden' || s.line === 'normal') &&
    (s.current_bill_status === null || s.current_bill_status === 'unpaid' ||
      s.current_bill_status === 'paid' || s.current_bill_status === 'paid_cash')
}

export function subscriberList(data: unknown): Subscriber[] {
  if (!Array.isArray(data) || !data.every(isSubscriber)) {
    throw new ApiError('SERVER_ERROR', 'تعذّر التحقق من بيانات المشتركين. حاول مرة أخرى.', 200)
  }
  return data
}

export function importResult(data: unknown): ImportResult {
  if (!object(data) || !count(data.imported) || !count(data.skipped) ||
    !Array.isArray(data.errors) || !data.errors.every((e) =>
      object(e) && count(e.row) && e.row > 0 && typeof e.message === 'string' && !!e.message.trim())) {
    throw new ApiError('SERVER_ERROR', 'تعذّر تأكيد نتيجة الاستيراد.', 200)
  }
  return { imported: data.imported, skipped: data.skipped, errors: data.errors }
}
