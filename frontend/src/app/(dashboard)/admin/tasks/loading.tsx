import { Skeleton } from '@/components/ui/Skeleton';

export default function TasksLoading() {
  return (
    <div className="space-y-5 p-5 lg:p-7 animate-fade-in">
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-14" />
        <Skeleton className="h-4 w-2" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-6 w-28 mb-2" />
          <Skeleton className="h-3.5 w-40" />
        </div>
        <Skeleton className="h-9 w-32 rounded-xl" />
      </div>
      <div className="flex items-center gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-24 rounded-lg" />
        ))}
      </div>
      <div
        className="rounded-xl overflow-hidden"
        style={{ border: '1px solid var(--border-card)' }}
      >
        <table className="w-full">
          <thead>
            <tr
              style={{
                background: 'var(--bg-surface)',
                borderBottom: '1px solid var(--border-primary)',
              }}
            >
              {Array.from({ length: 6 }).map((_, i) => (
                <th key={i} className="px-4 py-3">
                  <Skeleton className="h-3 w-16" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 6 }).map((_, row) => (
              <tr
                key={row}
                style={{ borderBottom: '1px solid var(--border-secondary)' }}
              >
                {Array.from({ length: 6 }).map((_, col) => (
                  <td key={col} className="px-4 py-4">
                    <Skeleton
                      className={`h-4 ${col === 0 ? 'w-32' : col === 5 ? 'w-16' : 'w-24'}`}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
