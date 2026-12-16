import { fmtMoney, fmtMonthShort } from '../lib/format';
import type { MonthlyCollectionPoint, PaymentChannelShare } from '../api/types';
import { METHOD_LABEL } from './ui';

/** Grouped bar chart (electronic vs cash) drawn from backend data. */
export function CollectionBarChart({ data }: { data: MonthlyCollectionPoint[] }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.electronic, d.cash]));
  const empty = data.every((d) => d.electronic === 0 && d.cash === 0);
  return (
    <div>
      <div className="mb-3 flex gap-4 text-xs text-ink-muted">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-navy" />إلكتروني</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-accent" />نقدي يدوي</span>
      </div>
      {empty ? (
        <p className="py-16 text-center text-sm text-ink-muted">لا توجد دفعات مسجلة بعد لعرضها في الرسم البياني.</p>
      ) : (
        <div className="flex h-56 items-end gap-2 sm:gap-4" role="img" aria-label="رسم بياني للتحصيل الإلكتروني والنقدي حسب الشهر">
          {data.map((d) => (
            <div key={d.month} className="flex h-full flex-1 flex-col justify-end gap-2">
              <div className="flex flex-1 items-end justify-center gap-1">
                <div title={`إلكتروني: ${fmtMoney(d.electronic)}`} className="w-1/2 max-w-[28px] rounded-t bg-navy" style={{ height: `${(d.electronic / max) * 100}%`, minHeight: d.electronic ? 3 : 0 }} />
                <div title={`نقدي: ${fmtMoney(d.cash)}`} className="w-1/2 max-w-[28px] rounded-t bg-accent" style={{ height: `${(d.cash / max) * 100}%`, minHeight: d.cash ? 3 : 0 }} />
              </div>
              <span className="text-center text-[11px] text-ink-muted">{fmtMonthShort(d.month)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const CH_COLOR: Record<string, string> = { zaincash: 'bg-navy', card: 'bg-navy-container/60', cash: 'bg-accent' };
export function ChannelBreakdown({ data }: { data: PaymentChannelShare[] }) {
  const total = data.reduce((a, b) => a + b.amount, 0);
  if (!total) return <p className="py-10 text-center text-sm text-ink-muted">لا توجد دفعات بعد.</p>;
  return (
    <ul className="space-y-4">
      {data.map((d) => {
        const pct = Math.round((d.amount / total) * 100);
        return (
          <li key={d.method}>
            <div className="mb-1.5 flex justify-between text-sm">
              <span className="font-semibold">{METHOD_LABEL[d.method]}</span>
              <span className="num text-ink-muted">{pct}% · {fmtMoney(d.amount)}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-sunken"><div className={`h-full rounded-full ${CH_COLOR[d.method]}`} style={{ width: `${pct}%` }} /></div>
          </li>
        );
      })}
    </ul>
  );
}
