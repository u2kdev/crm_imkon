'use client';

import { cn } from '@/lib/utils';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const LoadingSpinner = ({ size = 'md', className }: LoadingSpinnerProps) => {
  const sizes = { sm: 'h-4 w-4', md: 'h-8 w-8', lg: 'h-12 w-12' };

  return (
    <div className={cn('flex items-center justify-center', className)}>
      <div
        className={cn(
          'animate-spin rounded-full border-2 border-[var(--accent-primary)]/40/[0.1] border-t-blue-500',
          sizes[size],
        )}
      />
    </div>
  );
};

interface PageLoaderProps {
  message?: string;
}

const PageLoader = ({ message = 'Yuklanmoqda...' }: PageLoaderProps) => {
  return (
    <div className="min-h-[400px] flex flex-col items-center justify-center gap-4">
      <LoadingSpinner size="lg" />
      <p className="text-[var(--text-dim)] text-sm">{message}</p>
    </div>
  );
};

export { LoadingSpinner, PageLoader };
