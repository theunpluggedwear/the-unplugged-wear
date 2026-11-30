'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import SidebarBell from './SidebarBell';
import SidebarProfile from './SidebarProfile';
import { cn } from '@/lib/cn';
import { SidebarNavGroup, SidebarNavItem } from './sidebar-nav';
import { activeNavItem, getActiveGroupForPath, visibleFooterItems, visibleNavGroups, type AdminNavCounts, type AdminNavItem } from '@/lib/admin-nav';

interface SidebarProps {
  mobileMenuOpen: boolean;
  onCloseMobileMenu: () => void;
  permissions: string[];
  counts: AdminNavCounts;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

/**
 * Main admin navigation. Desktop: a sticky column that can shrink to an icon
 * rail. Phones: the same menu slides in as a drawer. Groups work as an
 * accordion: the current page's group opens, the rest stay folded.
 */
export default function Sidebar({ mobileMenuOpen, onCloseMobileMenu, permissions, counts, collapsed, onToggleCollapsed }: SidebarProps) {
  const pathname = usePathname();
  const groups = visibleNavGroups(permissions);
  const footer = visibleFooterItems(permissions);
  const activeHref = activeNavItem(pathname, permissions)?.href ?? null;
  const activeGroup = getActiveGroupForPath(pathname);
  // Accordion: one group open at a time. It follows the current page, and a
  // click on another group header opens that one (or closes the open one).
  const [openGroup, setOpenGroup] = useState<string | null>(activeGroup);
  useEffect(() => { setOpenGroup(activeGroup); }, [activeGroup]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onCloseMobileMenu(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen, onCloseMobileMenu]);

  const toggleGroup = (key: string) => setOpenGroup((current) => (current === key ? null : key));

  const badgeFor = (item: AdminNavItem) => {
    if (!item.badge) return undefined;
    const count = counts?.[item.badge.count] ?? 0;
    return count > 0 ? { count, tone: item.badge.tone, hint: item.badge.hint } : undefined;
  };

  const groupPending = (items: AdminNavItem[]) => {
    const badges = items.map(badgeFor).filter((b): b is NonNullable<typeof b> => Boolean(b));
    if (!badges.length) return undefined;
    return { count: badges.reduce((n, b) => n + b.count, 0), tone: badges.some((b) => b.tone === 'danger') ? 'danger' as const : 'brand' as const };
  };

  // On phones the drawer always shows labels.
  const rail = collapsed && !mobileMenuOpen;

  return (
    <aside
      aria-label="Main navigation"
      className={cn(
        'z-[100] flex h-dvh shrink-0 flex-col overflow-visible border-r border-subtle bg-surface transition-[width,transform] duration-200',
        // Phones: off-canvas drawer.
        'fixed left-0 top-0 w-[280px] max-w-[86vw] max-md:shadow-xl',
        mobileMenuOpen ? 'translate-x-0' : 'max-md:-translate-x-full',
        // Desktop: sticky column.
        'md:translate-x-0',
        rail ? 'md:w-[72px]' : 'md:w-[248px]',
      )}
      onClick={(event) => { if ((event.target as HTMLElement).closest('a')) onCloseMobileMenu(); }}
    >
      <div className={cn('relative flex h-16 shrink-0 items-center border-b border-subtle', rail ? 'justify-center px-2' : 'justify-between gap-2 pl-4 pr-5')}>
        <Link href="/dashboard" className="flex min-w-0 items-center gap-2.5 text-primary no-underline" aria-label="TUW Admin home">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-primary">
            <Image src="/logos/tuw-stag-white.png" alt="" width={20} height={20} className="object-contain" style={{ width: 20, height: 'auto' }} priority />
          </span>
          {!rail && <span className="truncate text-[17px] font-bold">TUW Admin</span>}
        </Link>
        {!rail && <SidebarBell railed={false} />}
        <button type="button" className="flex size-8 items-center justify-center rounded-control border border-subtle text-primary md:hidden" onClick={onCloseMobileMenu} aria-label="Close menu">
          <X size={18} />
        </button>
        {/* Collapse / expand: a round handle on the sidebar's edge (desktop). */}
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute -right-3.5 top-1/2 z-[2] hidden size-7 -translate-y-1/2 items-center justify-center rounded-full border border-subtle bg-surface text-primary shadow-md transition-colors hover:text-action-primary focus-visible:outline-2 focus-visible:outline-action-primary md:flex"
        >
          {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
        </button>
      </div>
      {rail && (
        <div className="flex justify-center border-b border-subtle py-2">
          <SidebarBell railed />
        </div>
      )}

      <nav className={cn('flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden overscroll-contain py-2', rail ? 'px-2' : 'px-3')}>
        {groups.map((group) => (
          <SidebarNavGroup
            key={group.key}
            groupKey={group.key}
            label={group.label}
            icon={group.icon}
            isCollapsed={rail}
            open={openGroup === group.key}
            chevronOpen={openGroup === group.key}
            groupActive={group.key === activeGroup}
            stemIdx={-1}
            onToggle={toggleGroup}
            pending={groupPending(group.items)}
          >
            {group.items.map((item) => (
              <SidebarNavItem key={item.href} item={item} active={item.href === activeHref} isCollapsed={rail} variant="branch" badge={badgeFor(item)} />
            ))}
          </SidebarNavGroup>
        ))}
      </nav>

      <div className={cn('flex shrink-0 flex-col gap-1 border-t border-subtle py-2', rail ? 'px-2' : 'px-3')}>
        {footer.filter((item) => item.variant !== 'danger').map((item) => (
          <SidebarNavItem key={item.href} item={item} active={item.href === activeHref} isCollapsed={rail} variant={item.variant} />
        ))}
        <SidebarProfile railed={rail} />
      </div>
    </aside>
  );
}
