'use client';

import { ReactNode, forwardRef, ImgHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { User } from 'lucide-react';

export interface AvatarProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  alt?: string;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  shape?: 'circle' | 'square';
  status?: 'online' | 'offline' | 'busy' | 'away';
  className?: string;
}

const sizeClasses = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-10 w-10 text-[13px]',
  lg: 'h-12 w-12 text-[15px]',
  xl: 'h-16 w-16 text-[18px]',
  '2xl': 'h-24 w-24 text-[24px]',
};

const statusSizeClasses = {
  xs: 'h-1.5 w-1.5',
  sm: 'h-2 w-2',
  md: 'h-2.5 w-2.5',
  lg: 'h-3 w-3',
  xl: 'h-3.5 w-3.5',
  '2xl': 'h-4 w-4',
};

const statusColors = {
  online: 'bg-[var(--success)]',
  offline: 'bg-[var(--text-tertiary)]',
  busy: 'bg-[var(--error)]',
  away: 'bg-[var(--warning)]',
};

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function getColorFromName(name: string): string {
  // Apple-style accent tints only — no rainbow.
  const colors = [
    'bg-[var(--accent-primary)]',
    'bg-[var(--accent-solid)]',
    'bg-[var(--text-secondary)]',
    'bg-[var(--text-tertiary)]',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

const Avatar = forwardRef<HTMLImageElement, AvatarProps>(
  (
    {
      src,
      alt,
      name,
      size = 'md',
      shape = 'circle',
      status,
      className,
      ...props
    },
    ref,
  ) => {
    const showFallback = !src || src === '';
    const initials = name ? getInitials(name) : '?';
    const bgColor = name ? getColorFromName(name) : 'bg-[var(--bg-surface)]';

    return (
      <span
        className={cn(
          'inline-flex items-center justify-center overflow-hidden',
          'flex-shrink-0',
          sizeClasses[size],
          shape === 'circle' ? 'rounded-full' : 'rounded-xl',
          className,
        )}
        style={{ position: 'relative' }}
      >
        {showFallback ? (
          <>
            <span
              className={cn(
                'w-full h-full flex items-center justify-center font-medium text-white',
                bgColor,
              )}
              aria-hidden="true"
            >
              {initials}
            </span>
            {src && (
              <img
                ref={ref}
                src={src}
                alt={alt || name || 'Avatar'}
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                {...props}
              />
            )}
          </>
        ) : (
          <img
            ref={ref}
            src={src}
            alt={alt || name || 'Avatar'}
            className="w-full h-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
            {...props}
          />
        )}
        {status && (
          <span
            className={cn(
              'absolute bottom-0 right-0 border-2 border-[var(--bg-primary)]',
              'rounded-full',
              statusColors[status],
              statusSizeClasses[size],
            )}
            aria-label={status}
          />
        )}
      </span>
    );
  },
);

Avatar.displayName = 'Avatar';
export { Avatar };

// AvatarGroup for stacked avatars
export interface AvatarGroupProps {
  avatars: Array<{ src?: string; name?: string; alt?: string }>;
  max?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
}

export function AvatarGroup({ avatars, max = 5, size = 'md', className }: AvatarGroupProps) {
  const visible = avatars.slice(0, max);
  const remaining = avatars.length - max;

  return (
    <div className={cn('flex -space-x-2', className)} aria-label={`${avatars.length} users`}>
      {visible.map((avatar, index) => (
        <Avatar
          key={index}
          src={avatar.src}
          name={avatar.name}
          alt={avatar.alt}
          size={size}
          className="border-2 border-[var(--bg-primary)] shadow-sm"
        />
      ))}
      {remaining > 0 && (
        <span
          className={cn(
            'inline-flex items-center justify-center',
            'border-2 border-[var(--bg-primary)]',
            sizeClasses[size],
            'rounded-full',
            'bg-[var(--bg-surface)] text-[var(--text-secondary)] font-medium',
            'shadow-sm',
          )}
        >
          +{remaining}
        </span>
      )}
    </div>
  );
}