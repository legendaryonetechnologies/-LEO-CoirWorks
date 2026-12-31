import React, { useMemo, useState } from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight, Columns3 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from './Primitives';

export interface ColumnDef<T> {
  key: string;
  label: string;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  align?: 'left' | 'right' | 'center';
  className?: string;
  defaultHidden?: boolean;
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T extends { id: string }> {
  rows: T[];
  columns: ColumnDef<T>[];
  pageSize?: number;
  onRowClick?: (row: T) => void;
  emptyState?: React.ReactNode;
  enableColumnToggle?: boolean;
}

export function DataTable<T extends { id: string }>({
  rows,
  columns,
  pageSize = 10,
  onRowClick,
  emptyState,
  enableColumnToggle = true,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [hiddenCols, setHiddenCols] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    columns.forEach((c) => {
      if (c.defaultHidden) map[c.key] = true;
    });
    return map;
  });
  const [colMenuOpen, setColMenuOpen] = useState(false);

  const visibleColumns = useMemo(
    () => columns.filter((c) => !hiddenCols[c.key]),
    [columns, hiddenCols]
  );

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    const col = columns.find((c) => c.key === sortKey);
    if (!col || !col.sortValue) return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      const va = col.sortValue!(a);
      const vb = col.sortValue!(b);
      if (typeof va === 'number' && typeof vb === 'number') {
        return sortDir === 'asc' ? va - vb : vb - va;
      }
      return sortDir === 'asc'
        ? String(va).localeCompare(String(vb))
        : String(vb).localeCompare(String(va));
    });
    return copy;
  }, [rows, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(
    () => sortedRows.slice((safePage - 1) * pageSize, safePage * pageSize),
    [sortedRows, safePage, pageSize]
  );

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  if (rows.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <div className="space-y-2">
      {enableColumnToggle && (
        <div className="flex items-center justify-between text-xs text-coconut-500 dark:text-coconut-300">
          <span>
            Showing <strong className="text-coconut-800 dark:text-cream-100">{pagedRows.length}</strong> of{' '}
            <strong className="text-coconut-800 dark:text-cream-100">{rows.length}</strong> records
          </span>
          <div className="relative">
            <Button variant="ghost" size="sm" onClick={() => setColMenuOpen((o) => !o)}>
              <Columns3 className="h-3.5 w-3.5" /> Columns
            </Button>
            {colMenuOpen && (
              <div className="absolute right-0 z-20 mt-1 w-48 rounded-lg border border-coconut-200 bg-white p-2 shadow-elevated dark:border-coconut-700 dark:bg-[#1e1813]">
                {columns.map((c) => (
                  <label
                    key={c.key}
                    className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs text-coconut-800 hover:bg-cream-100 dark:text-cream-200 dark:hover:bg-coconut-900"
                  >
                    <input
                      type="checkbox"
                      checked={!hiddenCols[c.key]}
                      onChange={() =>
                        setHiddenCols((prev) => ({ ...prev, [c.key]: !prev[c.key] }))
                      }
                      className="rounded border-coconut-300 text-moss-600 focus:ring-moss-500"
                    />
                    <span className="truncate">{c.label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-coconut-200/80 bg-white shadow-card dark:border-coconut-800 dark:bg-[#1e1813]">
        <table className="w-full min-w-[680px] border-collapse text-left text-xs">
          <thead className="border-b border-coconut-200 bg-cream-100/80 text-[11px] font-semibold uppercase tracking-wide text-coconut-700 dark:border-coconut-800 dark:bg-[#251d17] dark:text-cream-200">
            <tr>
              {visibleColumns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    'px-3 py-2.5 whitespace-nowrap',
                    col.align === 'right' && 'text-right',
                    col.align === 'center' && 'text-center',
                    col.className
                  )}
                >
                  {col.sortable && col.sortValue ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className="inline-flex items-center gap-1 hover:text-coconut-950 dark:hover:text-white"
                    >
                      {col.label}
                      <ArrowUpDown className="h-3 w-3 opacity-60" />
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-coconut-100 dark:divide-coconut-800/70">
            {pagedRows.map((row) => (
              <tr
                key={row.id}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  'transition-colors hover:bg-cream-50 dark:hover:bg-coconut-900/40',
                  onRowClick && 'cursor-pointer'
                )}
              >
                {visibleColumns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      'px-3 py-2.5 text-coconut-900 dark:text-cream-100 align-middle',
                      col.align === 'right' && 'text-right tabular-nums',
                      col.align === 'center' && 'text-center',
                      col.className
                    )}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 pt-1 text-xs">
          <span className="text-coconut-500 dark:text-coconut-300">
            Page {safePage} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}
