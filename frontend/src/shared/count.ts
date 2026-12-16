// No imports: the mock (plain Node in mock.check.ts) uses this too.
/** Arabic counted noun as a sentence subject: 1 one, 2 dual, 3–10 plural, else singular (11 مشتركاً). */
export const countAr = (n: number, [one, two, few, many]: readonly [string, string, string, string]) =>
  n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`
export const SUBSCRIBERS = ['مشترك واحد', 'مشتركان', 'مشتركين', 'مشتركاً'] as const
export const BILLS = ['فاتورة واحدة', 'فاتورتان', 'فواتير', 'فاتورة'] as const
export const ROWS = ['صف واحد', 'صفان', 'صفوف', 'صفاً'] as const
