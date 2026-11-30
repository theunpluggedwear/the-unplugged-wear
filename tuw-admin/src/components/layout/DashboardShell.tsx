'use client';

import React, { useEffect, useState } from 'react';
import Sidebar from '@/components/layout/Sidebar';
import Header from '@/components/layout/Header';
import type { AdminNavCounts } from '@/lib/admin-nav';

interface DashboardShellProps {
  children: React.ReactNode;
  permissions: string[];
  counts: AdminNavCounts;
  /** True while payments run on a sandbox gateway; the top bar says so. */
  sandbox: boolean;
}

const COLLAPSED_KEY = 'tuw_admin_sidebar_collapsed';

export default function DashboardShell({ children, permissions, counts, sandbox }: DashboardShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try { setCollapsed(localStorage.getItem(COLLAPSED_KEY) === '1'); } catch { /* storage blocked: stay expanded */ }
  }, []);

  const toggleCollapsed = () => setCollapsed((prev) => {
    try { localStorage.setItem(COLLAPSED_KEY, prev ? '0' : '1'); } catch { /* ignore */ }
    return !prev;
  });

  return (
    <div className="relative flex min-h-screen w-full items-stretch bg-canvas font-sans text-primary">
      {mobileMenuOpen ? (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-[95] bg-black/45 md:hidden animate-[tuwFadeIn_0.2s_ease-out]"
        />
      ) : null}

      <Sidebar
        mobileMenuOpen={mobileMenuOpen}
        onCloseMobileMenu={() => setMobileMenuOpen(false)}
        permissions={permissions}
        counts={counts}
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
      />

      {/* The sidebar is fixed; this column leaves room for it (248px, or 72px as an icon rail). */}
      <div className={`flex min-w-0 flex-1 flex-col transition-[padding] duration-200 ${collapsed ? 'md:pl-[72px]' : 'md:pl-[248px]'}`}>
        <Header
          mobileMenuOpen={mobileMenuOpen}
          onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
          permissions={permissions}
          sandbox={sandbox}
        />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto flex w-full min-w-0 max-w-[1600px] flex-1 flex-col gap-5 px-7 pb-10 pt-6 max-md:px-4 max-md:pb-8 max-md:pt-4"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
