import { useState, useMemo, useRef, type ReactNode } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowUpDown, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: 'left' | 'right' | 'center';
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
}

interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  keyField: (row: T) => string | number;
  onRowClick?: (row: T) => void;
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  toolbar?: ReactNode;
  selectable?: boolean;
  selectedKeys?: Array<string | number>;
  onSelectionChange?: (keys: Array<string | number>) => void;
  pageSize?: number;
  virtualize?: boolean;
}

export function DataTable<T>({
  data,
  columns,
  keyField,
  onRowClick,
  searchPlaceholder = 'Search...',
  searchFilter,
  loading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or filters.',
  toolbar,
  selectable = false,
  selectedKeys = [],
  onSelectionChange,
  pageSize = 25,
  virtualize = false,
}: DataTableProps<T>) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const scrollParentRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    let rows = data;
    if (query.trim() && searchFilter) {
      const q = query.toLowerCase();
      rows = rows.filter((r) => searchFilter(r, q));
    }
    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      if (col?.sortValue) {
        const getter = col.sortValue;
        rows = [...rows].sort((a, b) => {
          const av = getter(a);
          const bv = getter(b);
          if (av < bv) return sortDir === 'asc' ? -1 : 1;
          if (av > bv) return sortDir === 'asc' ? 1 : -1;
          return 0;
        });
      }
    }
    return rows;
  }, [data, query, searchFilter, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleRows = useMemo(() => {
    if (virtualize) return filtered;
    const start = (safePage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, safePage, pageSize, virtualize]);

  const rowVirtualizer = useVirtualizer({
    count: virtualize ? visibleRows.length : 0,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: () => 48,
    overscan: 8,
  });

  const toggleSort = (key: string) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const toggleSelectAll = () => {
    if (!onSelectionChange) return;
    const allKeys = visibleRows.map(keyField);
    const allSelected = allKeys.length > 0 && allKeys.every((k) => selectedKeys.includes(k));
    onSelectionChange(allSelected ? [] : allKeys);
  };

  const toggleRow = (k: string | number) => {
    if (!onSelectionChange) return;
    if (selectedKeys.includes(k)) onSelectionChange(selectedKeys.filter((x) => x !== k));
    else onSelectionChange([...selectedKeys, k]);
  };

  return (
    <div className="cv-card overflow-hidden">
      {(searchFilter || toolbar) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-cv-border">
          {searchFilter && (
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-cv-text-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={searchPlaceholder}
                className="w-full pl-9 pr-3 py-1.5 text-sm rounded-xl border border-cv-border bg-cv-surface-subtle text-cv-text-primary placeholder:text-cv-text-muted focus:outline-none focus:border-cv-primary"
              />
            </div>
          )}
          {toolbar && <div className="flex flex-wrap items-center gap-2">{toolbar}</div>}
        </div>
      )}

      <div
        ref={scrollParentRef}
        className={cn('overflow-x-auto', virtualize && 'max-h-[520px] overflow-y-auto')}
      >
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 z-10 bg-cv-surface-solid/95 backdrop-blur-xs">
            <tr className="border-b border-cv-border text-[11px] font-semibold uppercase tracking-wider text-cv-text-muted">
              {selectable && (
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all rows"
                    checked={
                      visibleRows.length > 0 &&
                      visibleRows.every((r) => selectedKeys.includes(keyField(r)))
                    }
                    onChange={toggleSelectAll}
                    className="accent-[var(--cv-accent)]"
                  />
                </th>
              )}
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    'px-4 py-3 select-none',
                    col.align === 'right' && 'text-right',
                    col.align === 'center' && 'text-center'
                  )}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className="inline-flex items-center gap-1 hover:text-cv-text-primary transition-colors cursor-pointer"
                    >
                      {col.header}
                      <ArrowUpDown size={12} />
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-cv-border text-sm">
            {loading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx}>
                  {selectable && <td className="px-4 py-3.5" />}
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3.5">
                      <div className="h-4 w-full max-w-[140px] cv-skeleton" />
                    </td>
                  ))}
                </tr>
              ))
            ) : visibleRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (selectable ? 1 : 0)} className="px-4 py-12 text-center">
                  <p className="text-sm font-medium text-cv-text-primary">{emptyTitle}</p>
                  <p className="text-xs text-cv-text-muted mt-1">{emptyDescription}</p>
                </td>
              </tr>
            ) : virtualize ? (
              rowVirtualizer.getVirtualItems().map((vRow) => {
                const row = visibleRows[vRow.index];
                const k = keyField(row);
                return (
                  <tr
                    key={k}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn(
                      'transition-colors duration-150',
                      onRowClick && 'cursor-pointer hover:bg-cv-surface-hover'
                    )}
                  >
                    {selectable && (
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedKeys.includes(k)}
                          onChange={() => toggleRow(k)}
                          className="accent-[var(--cv-accent)]"
                        />
                      </td>
                    )}
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          'px-4 py-3 text-cv-text-primary',
                          col.align === 'right' && 'text-right',
                          col.align === 'center' && 'text-center'
                        )}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            ) : (
              visibleRows.map((row) => {
                const k = keyField(row);
                return (
                  <tr
                    key={k}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn(
                      'transition-colors duration-150',
                      onRowClick && 'cursor-pointer hover:bg-cv-surface-hover'
                    )}
                  >
                    {selectable && (
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedKeys.includes(k)}
                          onChange={() => toggleRow(k)}
                          className="accent-[var(--cv-accent)]"
                        />
                      </td>
                    )}
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          'px-4 py-3 text-cv-text-primary',
                          col.align === 'right' && 'text-right',
                          col.align === 'center' && 'text-center'
                        )}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {!virtualize && totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-cv-border text-xs text-cv-text-muted">
          <span>
            Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of{' '}
            {filtered.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg hover:bg-cv-surface-hover disabled:opacity-40 cursor-pointer"
              aria-label="Previous page"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="font-mono px-2">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg hover:bg-cv-surface-hover disabled:opacity-40 cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
