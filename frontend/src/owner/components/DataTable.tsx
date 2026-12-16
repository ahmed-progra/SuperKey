import type { ReactNode } from 'react';
import { EmptyState, ErrorState, LoadingBlock, cx } from './ui';

export interface Column<R> {
  key: string;
  header: string;
  cell: (row: R) => ReactNode;
  className?: string;
  /** Show as the card title on mobile */
  primary?: boolean;
}
interface Props<R> {
  columns: Column<R>[];
  rows: R[] | null;
  rowKey: (r: R) => string | number;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyHint?: string;
}

/** Reusable table: real table on ≥768px, stacked cards on mobile. Handles loading/error/empty. */
export function DataTable<R>({ columns, rows, rowKey, loading, error, onRetry, emptyTitle = 'لا توجد بيانات', emptyHint }: Props<R>) {
  if (loading && !rows) return <LoadingBlock />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (!rows || rows.length === 0) return <EmptyState title={emptyTitle} hint={emptyHint} />;
  return (
    <div className={cx(loading && 'opacity-60 transition')}>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-line bg-sunken/60 text-xs text-ink-muted">
              {columns.map((c) => <th key={c.key} className={cx('px-4 py-3 text-start font-semibold whitespace-nowrap', c.className)}>{c.header}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={rowKey(r)} className="border-b border-line/70 last:border-0 hover:bg-canvas/70">
                {columns.map((c) => <td key={c.key} className={cx('px-4 py-3.5 align-middle', c.className)}>{c.cell(r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-line md:hidden">
        {rows.map((r) => (
          <li key={rowKey(r)} className="space-y-2 p-4">
            {columns.filter((c) => c.primary).map((c) => <div key={c.key} className="font-semibold text-navy">{c.cell(r)}</div>)}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {columns.filter((c) => !c.primary).map((c) => (
                <div key={c.key} className="min-w-0">
                  <dt className="text-[11px] text-ink-faint">{c.header}</dt>
                  <dd className="truncate">{c.cell(r)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
