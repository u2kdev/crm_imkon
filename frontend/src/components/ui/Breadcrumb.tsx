'use client';

import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
}

export function Breadcrumb({ items }: BreadcrumbProps) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex items-center gap-1.5 text-xs mb-4"
    >
      <Link
        href="/"
        className="flex items-center gap-1 transition-colors hover:opacity-80"
        style={{ color: 'var(--text-dim)' }}
        aria-label="Bosh sahifa"
      >
        <Home className="w-3.5 h-3.5" />
      </Link>
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <span key={index} className="flex items-center gap-1.5">
            <ChevronRight
              className="w-3 h-3"
              style={{ color: 'var(--text-dim)' }}
            />
            {isLast || !item.href ? (
              <span
                className="font-medium"
                style={{
                  color: isLast ? 'var(--text-primary)' : 'var(--text-dim)',
                }}
              >
                {item.label}
              </span>
            ) : (
              <Link
                href={item.href}
                className="transition-colors hover:opacity-80"
                style={{ color: 'var(--text-dim)' }}
              >
                {item.label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
