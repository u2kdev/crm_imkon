import { Skeleton } from '@/components/ui/Skeleton';

export default function UserPanelsLoading() {
  return (
    <div className="space-y-5 p-5 lg:p-7 animate-fade-in">
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-14" />
        <Skeleton className="h-4 w-2" />
        <Skeleton className="h-4 w-24" />
      </div>
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-6 w-28 mb-2" />
          <Skeleton className="h-3.5 w-40" />
        </div>
        <Skeleton className="h-9 w-32 rounded-xl" />
      </div>
      <div className="flex items-center gap-3">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <Skeleton className="h-10 w-32 rounded-xl" />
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
                <td className="px-4 py-4">
                  <div className="flex items-center gap-3">
                    <Skeleton className="w-9 h-9 rounded-full flex-shrink-0" />
                    <Skeleton className="h-4 w-28" />
                  </div>
                </td>
                {Array.from({ length: 5 }).map((_, col) => (
                  <td key={col} className="px-4 py-4">
                    <Skeleton
                      className={`h-4 ${col === 4 ? 'w-16' : 'w-24'}`}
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
