'use client';

import { cn } from '@/lib/utils';

const gradients = [
  'from-blue-500 to-indigo-600',
  'from-emerald-500 to-teal-600',
  'from-violet-500 to-purple-600',
  'from-amber-500 to-orange-600',
  'from-rose-500 to-pink-600',
  'from-cyan-500 to-sky-600',
];

interface AvatarProps {
  name?: string;
  src?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  showStatus?: boolean;
  isOnline?: boolean;
}

const sizes = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
};

const statusSizes = {
  xs: 'w-1.5 h-1.5',
  sm: 'w-2 h-2',
  md: 'w-2.5 h-2.5',
  lg: 'w-3 h-3',
};

function getGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return gradients[Math.abs(hash) % gradients.length];
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function Avatar({
  name = '',
  src,
  size = 'md',
  className,
  showStatus,
  isOnline,
}: AvatarProps) {
  const gradient = getGradient(name);
  const initials = getInitials(name);

  return (
    <div className={cn('relative inline-flex flex-shrink-0', className)}>
      {src ? (
        <img
          src={src}
          alt={name}
          className={cn('rounded-xl object-cover', sizes[size])}
        />
      ) : (
        <img
          src="/default-avatar.svg"
          alt={name || 'avatar'}
          className={cn('rounded-xl object-cover', sizes[size])}
        />
      )}
      {showStatus && (
        <div
          className={cn(
            'absolute -bottom-0.5 -right-0.5 rounded-full shadow-sm',
            statusSizes[size],
            isOnline ? 'bg-emerald-400 shadow-emerald-400/40' : 'bg-gray-400',
          )}
          style={{
            borderWidth: '1.5px',
            borderStyle: 'solid',
            borderColor: 'var(--bg-card)',
          }}
        />
      )}
    </div>
  );
}
