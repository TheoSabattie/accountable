import { useMemo, useState, type ReactNode } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingFn,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, Pencil, Search, Trash2, X } from 'lucide-react';
import { t } from '../i18n';

export type { ColumnDef };

/** Sorts numbers as numbers and ISO dates as dates; empty values go last. */
export const emptyLast: SortingFn<unknown> = (a, b, columnId) => {
  const x = a.getValue(columnId) as string | number | null | undefined;
  const y = b.getValue(columnId) as string | number | null | undefined;
  const xEmpty = x === null || x === undefined || x === '';
  const yEmpty = y === null || y === undefined || y === '';
  if (xEmpty || yEmpty) return xEmpty === yEmpty ? 0 : xEmpty ? 1 : -1;
  if (typeof x === 'number' && typeof y === 'number') return x - y;
  return String(x).localeCompare(String(y), undefined, { sensitivity: 'base', numeric: true });
};

type Props<T> = {
  data: T[];
  columns: ColumnDef<T, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** The text searched for each row: the columns listed in the spec. */
  searchText: (row: T) => string;
  /** Plural noun for the count: "24 contacts". */
  noun: (count: number) => string;
  rowName: (row: T) => string;
  onOpen: (row: T) => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  emptyMessage: string;
  emptyAction?: ReactNode;
  toolbar?: ReactNode;
  /** The total before any filter outside the table (such as a status filter). */
  total?: number;
};

export function DataTable<T extends { id: number }>({
  data,
  columns,
  searchText,
  noun,
  rowName,
  onOpen,
  onEdit,
  onDelete,
  emptyMessage,
  emptyAction,
  toolbar,
  total,
}: Props<T>) {
  const [query, setQuery] = useState('');
  const [sorting, setSorting] = useState<SortingState>([]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data;
    return data.filter((row) => searchText(row).toLowerCase().includes(q));
  }, [data, query, searchText]);

  // TanStack Table returns functions the React Compiler cannot memoize; this project does not use the compiler.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    enableSortingRemoval: true,
    sortDescFirst: false,
    defaultColumn: { sortingFn: emptyLast as SortingFn<T>, sortUndefined: 'last' },
  });

  const all = total ?? data.length;
  const shown = filtered.length;
  const countText =
    shown === all
      ? t('table.count', { count: all, noun: noun(all) })
      : t('table.countOf', { shown, total: all, noun: noun(all) });
  const label = t('table.searchLabel', { noun: noun(2) });

  return (
    <div className="data-table panel">
      <div className="table-toolbar">
        <label className="search-box">
          <Search aria-hidden="true" />
          <span className="visually-hidden">{label}</span>
          <input
            type="search"
            placeholder={t('common.search')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {toolbar}
      </div>
      <p className="table-count" aria-live="polite">
        {countText}
      </p>

      {data.length === 0 && !query ? (
        <div className="empty">
          <p>{emptyMessage}</p>
          {emptyAction}
        </div>
      ) : shown === 0 ? (
        <div className="empty">
          <p>{t('table.noResults', { query })}</p>
          <button type="button" className="btn btn-secondary" onClick={() => setQuery('')}>
            <X aria-hidden="true" />
            {t('table.clearSearch')}
          </button>
        </div>
      ) : (
        <table>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const align = (header.column.columnDef.meta as { align?: string } | undefined)
                    ?.align;
                  return (
                    <th
                      key={header.id}
                      aria-sort={
                        sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'
                      }
                      className={align === 'right' ? 'right' : undefined}
                    >
                      <button
                        type="button"
                        className="sort-button"
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {sorted === 'asc' && <ArrowUp aria-label={t('table.sortAscending')} />}
                        {sorted === 'desc' && <ArrowDown aria-label={t('table.sortDescending')} />}
                      </button>
                    </th>
                  );
                })}
                <th className="row-actions-head">
                  <span className="visually-hidden">{t('common.actions')}</span>
                </th>
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                onClick={(event) => {
                  const target = event.target as HTMLElement;
                  if (!target.closest('a, button')) onOpen(row.original);
                }}
              >
                {row.getVisibleCells().map((cell) => {
                  const align = (cell.column.columnDef.meta as { align?: string } | undefined)
                    ?.align;
                  return (
                    <td key={cell.id} className={align === 'right' ? 'right' : undefined}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  );
                })}
                <td className="row-actions">
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={t('common.editRecord', { name: rowName(row.original) })}
                    onClick={() => onEdit(row.original)}
                  >
                    <Pencil aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-button danger"
                    aria-label={t('common.deleteRecord', { name: rowName(row.original) })}
                    onClick={() => onDelete(row.original)}
                  >
                    <Trash2 aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
