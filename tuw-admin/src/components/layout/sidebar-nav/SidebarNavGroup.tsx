'use client';

import React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { LucideIcon } from 'lucide-react';

interface SidebarNavGroupProps {
  groupKey: string;
  label: string;
  icon: LucideIcon;
  isCollapsed: boolean;
  open: boolean;
  chevronOpen: boolean;
  groupActive: boolean;
  stemIdx: number;
  onToggle: (key: string) => void;
  /** Live counts inside this group, shown on the header while it is folded. */
  pending?: { count: number; tone: 'brand' | 'danger' };
  children: React.ReactNode;
}





export default function SidebarNavGroup({
  groupKey,
  label,
  icon: GroupIcon,
  isCollapsed,
  open,
  chevronOpen,
  groupActive,
  stemIdx: _stemIdx,
  onToggle,
  pending,
  children,
}: SidebarNavGroupProps) {
  return (
    <div className="flex flex-col">
      {isCollapsed ? (
        <div aria-hidden="true" className="mx-auto my-1.5 h-px w-6 bg-subtle first:hidden" />
      ) : (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`nav-group-${groupKey}`}
          className={cn(
            'mt-1 flex w-full items-center justify-between rounded-nav border-0 px-2.5 py-2 cursor-pointer select-none text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-action-primary focus-visible:outline-offset-2',
            groupActive ? 'bg-selected' : 'bg-transparent hover:bg-nav-hover-wash',
          )}
          onClick={() => onToggle(groupKey)}
        >
          <span className="flex items-center gap-2.5">
            <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-control', groupActive ? 'bg-action-primary text-white' : 'bg-canvas text-primary')}>
              <GroupIcon size={15} aria-hidden="true" />
            </span>
            <span className={cn('text-[14px] font-semibold', groupActive ? 'text-action-primary' : 'text-primary')}>{label}</span>
          </span>
          <span className="flex items-center gap-2">
            {!open && pending && pending.count > 0 ? (
              <span
                aria-label={`${pending.count} waiting`}
                className={cn('inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 py-[2px] text-[10.5px] font-bold leading-none tabular-nums', pending.tone === 'danger' ? 'bg-error-bg text-error-text' : 'bg-nav-badge-purple-bg text-action-primary')}
              >
                {pending.count > 99 ? '99+' : pending.count}
              </span>
            ) : null}
            <ChevronDown size={13} className={cn('transition-transform duration-200 text-secondary', !chevronOpen && '-rotate-90')} />
          </span>
        </button>
      )}

      {isCollapsed ? (
        <>{children}</>
      ) : (
      <div id={`nav-group-${groupKey}`} className={cn('grid transition-[grid-template-rows] duration-[250ms] ease-[cubic-bezier(0.4,0,0.2,1)]', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
        <div className="min-h-0 overflow-hidden">
          <div className="relative mb-1 ml-[23px] mt-1 flex flex-col gap-0.5 border-l border-subtle pl-2.5">
            {children}
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
