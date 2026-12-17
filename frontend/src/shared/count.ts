// Used in subject position only. Compound numbers use standalone labels.
export const SUBSCRIBERS = ['مشترك واحد', 'مشتركان', 'مشتركين', 'مشتركاً', 'عدد المشتركين'] as const
export const BILLS = ['فاتورة واحدة', 'فاتورتان', 'فواتير', 'فاتورة', 'عدد الفواتير'] as const
export const ROWS = ['صف واحد', 'صفان', 'صفوف', 'صفاً', 'عدد الصفوف'] as const
type Forms = readonly [string, string, string, string, string]

export function countAr(n: number, [one, two, few, many, label]: Forms) {
  if (n === 0 || n >= 100) return label + ': ' + n.toLocaleString('en-US')
  if (n === 1) return one
  if (n === 2) return two
  return n + ' ' + (n <= 10 ? few : many)
}

export function issueMessage(n: number) {
  if (!n) return 'لم تصدر أي فاتورة جديدة'
  return n >= 100 ? 'عدد الفواتير الصادرة: ' + n.toLocaleString('en-US') : 'صدرت ' + countAr(n, BILLS)
}

export function importMessage(imported: number, skipped: number) {
  const added = !imported ? 'لم يُضف أي مشترك' : imported >= 100
    ? 'عدد المشتركين المستوردين: ' + imported.toLocaleString('en-US')
    : 'أُضيف ' + countAr(imported, SUBSCRIBERS)
  return skipped ? added + ' · عدد الصفوف المتخطاة: ' + skipped.toLocaleString('en-US') : added
}
