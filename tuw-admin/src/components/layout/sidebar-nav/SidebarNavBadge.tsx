import React from 'react';
import { cn } from '@/lib/cn';

/** Live count pill; 99+ keeps it narrow. */
export default function SidebarNavBadge({ count, tone }: { count: number; tone: 'brand' | 'danger' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'ml-auto inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-[3px] text-center text-[11px] font-bold leading-none tabular-nums',
        tone === 'danger' ? 'bg-error-bg text-error-text' : 'bg-nav-badge-purple-bg text-action-primary',
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}
