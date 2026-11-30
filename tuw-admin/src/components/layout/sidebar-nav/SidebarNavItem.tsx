'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { logoutAction } from '@/server/auth-actions';
import { cn } from '@/lib/cn';
import type { LucideIcon } from 'lucide-react';
import SidebarNavBadge from './SidebarNavBadge';

export interface SidebarNavItemDef {
  href: string;
  label: string;
  icon: LucideIcon;
  match: string[];
}

/** A live count beside a nav item. */
export interface SidebarBadge {
  count: number;
  tone: 'brand' | 'danger';
  /** Spoken with the count, e.g. "3 paid orders waiting to be confirmed". */
  hint: string;
}

interface SidebarNavItemProps {
  item: SidebarNavItemDef;
  active: boolean;
  isCollapsed: boolean;
  variant?: 'branch' | 'footer' | 'danger';
  badge?: SidebarBadge;
}








export default function SidebarNavItem({ item, active, isCollapsed, variant = 'branch', badge }: SidebarNavItemProps) {
  const ItemIcon = item.icon;
  const iconSize = variant === 'branch' ? 17 : 18;
  const router = useRouter();

  if (variant === 'danger') {
    return (
      <Link
        href={item.href}
        onClick={(event) => {
          
          event.preventDefault();
          void logoutAction({}).finally(() => {
            router.push(item.href);
          });
        }}
        className={cn('group relative flex w-full cursor-pointer select-none rounded-nav border-0 bg-transparent text-left text-[14px] font-medium transition-all duration-150 mt-0.5 focus-visible:outline-2 focus-visible:outline-error-text focus-visible:outline-offset-2', isCollapsed ? 'justify-center p-2' : 'items-center gap-3 px-3 py-2', 'text-secondary hover:bg-error-bg hover:text-error-text')}
        title={isCollapsed ? item.label : undefined}
      >
        {isCollapsed && (<span className="flex size-4.5 shrink-0 items-center justify-center text-secondary"><ItemIcon size={iconSize} /></span>)}
        {!isCollapsed && (
          <>
              <span className="flex size-4.5 shrink-0 items-center justify-center text-secondary group-hover:text-error-text group-focus-visible:text-error-text">
              <ItemIcon size={iconSize} />
            </span>
            <span className="flex-1 truncate text-[14px]">{item.label}</span>
          </>
        )}
      </Link>
    );
  }

  if (variant === 'footer') {
    return (
      <Link
        href={item.href}
        className={cn('group relative flex w-full cursor-pointer select-none rounded-nav border-0 bg-transparent text-left text-[14px] transition-all duration-150 focus-visible:outline-2 focus-visible:outline-action-primary focus-visible:outline-offset-2', isCollapsed ? 'justify-center p-2' : 'items-center gap-3 px-3 py-2', active ? 'tuw-3d-active font-semibold text-nav-active-text z-1 hover:text-nav-active-text' : 'font-medium text-primary hover:bg-nav-hover-wash hover:text-action-primary')}
        title={isCollapsed ? item.label : undefined}
      >
        {isCollapsed && (<span className={cn('flex size-4.5 shrink-0 items-center justify-center', active ? 'text-nav-active-text' : 'text-secondary')}><ItemIcon size={iconSize} /></span>)}
        {!isCollapsed && (
          <>
            <span className={cn('flex size-4.5 shrink-0 items-center justify-center', active ? 'text-nav-active-text' : 'text-secondary group-hover:text-action-primary')}>
              <ItemIcon size={iconSize} />
            </span>
            <span className="flex-1 truncate text-[14px]">{item.label}</span>
          </>
        )}
      </Link>
    );
  }

  return (
    <div className="relative flex w-full items-center">
      <Link
        href={item.href}
        className={cn(
          'relative flex w-full rounded-nav text-nav-child no-underline transition-all duration-150 focus-visible:outline-2 focus-visible:outline-action-primary focus-visible:outline-offset-2',
          isCollapsed ? 'h-9.5 justify-center p-2' : 'h-9.5 items-center gap-2.5 px-3',
          active ? 'tuw-3d-active font-semibold text-nav-active-text z-1 isolate hover:text-nav-active-text' : 'font-medium text-secondary hover:bg-nav-branch-hover hover:text-nav-active-text'
        )}
        title={isCollapsed ? (badge ? `${item.label} · ${badge.count} ${badge.hint}` : item.label) : undefined}
        aria-label={badge ? `${item.label}, ${badge.count} ${badge.hint}` : isCollapsed ? item.label : undefined}
        aria-current={active ? 'page' : undefined}
      >
        {isCollapsed && (<span className={cn('relative flex size-4.5 shrink-0 items-center justify-center', active ? 'text-action-primary' : 'text-secondary')}><ItemIcon size={iconSize} />{badge && <span aria-hidden="true" className={cn('absolute -right-0.5 -top-0.5 size-2 rounded-full', badge.tone === 'danger' ? 'bg-error-text' : 'bg-action-primary')} />}</span>)}
        {!isCollapsed && (<><span className={cn('flex size-4.5 shrink-0 items-center justify-center', active ? 'text-action-primary' : 'text-secondary')}><ItemIcon size={iconSize} /></span><span className="min-w-0 flex-1 truncate text-nav-child">{item.label}</span>{badge && <SidebarNavBadge count={badge.count} tone={badge.tone} />}</>)}
      </Link>
    </div>
  );
}
