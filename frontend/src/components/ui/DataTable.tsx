'use client';

import { cn } from '@/lib/utils';
import { ReactNode } from 'react';

export interface Column<T> {
  key: string;
  header?: string;
  title?: string;
  render?: (item: T) => ReactNode;
  className?: string;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor?: (item: T) => string | number;
  isLoading?: boolean;
  emptyMessage?: string;
  onRowClick?: (item: T) => void;
  className?: string;
}

function DataTable<T extends { id?: string | number }>({
  columns,
  data,
  keyExtractor,
  isLoading = false,
  emptyMessage = "Ma'lumot topilmadi",
  onRowClick,
  className,
}: DataTableProps<T>) {
  const getKey = (item: T, index: number) => {
    if (keyExtractor) return keyExtractor(item);
    if (item.id !== undefined) return item.id;
    return index;
  };
  if (isLoading) {
    return (
      <div className="animate-pulse">
        <div className="h-12 rounded-t-lg" style={{ background: 'var(--bg-surface)' }} />
        {[...Array(5)].map((_, i) => (
          <div
            key={i}
            className="h-16"
            style={{ background: 'var(--bg-card)', borderBottom: '1px solid var(--border-secondary)' }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className={cn('overflow-x-auto', className)}>
      <table className="w-full">
        <thead>
          <tr style={{ background: 'var(--bg-surface)', borderBottom: '1px solid var(--border-primary)' }}>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  'px-4 py-3 text-left text-xs font-semibold text-text-muted uppercase tracking-wider',
                  column.className,
                )}
              >
                {column.header || column.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y" style={{ borderColor: 'var(--border-secondary)' }}>
          {data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="px-4 py-12 text-center text-text-muted"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((item, index) => (
              <tr
                key={getKey(item, index)}
                onClick={() => onRowClick?.(item)}
                className={cn(
                    'hover:bg-[var(--bg-hover)] transition-colors',
                  onRowClick && 'cursor-pointer',
                )}
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      'px-4 py-4 text-sm text-text-primary',
                      column.className,
                    )}
                  >
                    {column.render
                      ? column.render(item)
                      : (item as Record<string, unknown>)[
                          column.key
                        ]?.toString() || '-'}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export { DataTable };
