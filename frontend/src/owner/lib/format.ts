const nf = new Intl.NumberFormat('en-US');
export const fmtMoney = (n: number) => `${nf.format(Math.round(n))} د.ع`;
export const fmtNum = (n: number) => nf.format(n);
export const MONTHS_AR = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
export const MONTHS_SHORT = ['ك٢', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'ت١', 'ت٢', 'ك١'];
export function fmtMonth(m: string): string {
  const [y, mo] = m.split('-').map(Number);
  return `${MONTHS_AR[mo - 1]} ${y}`;
}
export const fmtMonthShort = (m: string) => MONTHS_SHORT[Number(m.split('-')[1]) - 1];
export const fmtDate = (d: string) => d.slice(0, 10).replace(/-/g, '/');
export function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
export function addMonths(m: string, delta: number): string {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
/** Convert Arabic-Indic digits to Latin so validation works whatever keyboard is used. */
export const normDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
