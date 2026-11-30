'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronsUpDown, LogOut, Settings } from 'lucide-react';
import { getCurrentStaffAction } from '@/server/session-actions';
import { logoutAction } from '@/server/auth-actions';
import { usePopoverAnimation } from '@/hooks/usePopoverAnimation';
import { cn } from '@/lib/cn';

/** Signed-in staff member at the foot of the sidebar; opens Settings and Log out. */
export default function SidebarProfile({ railed }: { railed: boolean }) {
  const router = useRouter();
  const [staff, setStaff] = useState<{ name: string; email: string; roles: string[] } | null>(null);
  const [open, setOpen] = useState(false);
  const anim = usePopoverAnimation(open, () => setOpen(false));
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    void getCurrentStaffAction({}).then((r) => { if (live && r.ok) setStaff(r.data); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!rootRef.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away);
    window.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); window.removeEventListener('keydown', esc); };
  }, [open]);

  const name = staff?.name ?? 'Staff';
  const role = staff?.roles.find((r) => r !== 'customer') ?? 'Staff';
  const roleLabel = role.replace(/[_-]/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={anim.visible}
        aria-label={`${name}, ${roleLabel}. Account menu`}
        title={railed ? `${name} · ${roleLabel}` : undefined}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex w-full items-center gap-3 rounded-nav text-left transition-colors hover:bg-nav-hover-wash focus-visible:outline-2 focus-visible:outline-action-primary',
          railed ? 'justify-center p-1.5' : 'px-2 py-2',
        )}
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-selected text-[15px] font-semibold text-action-primary">
          {name.slice(0, 1).toUpperCase()}
        </span>
        {!railed && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-semibold text-primary">{name}</span>
              <span className="block truncate text-[12px] text-secondary">{roleLabel}</span>
            </span>
            <ChevronsUpDown size={15} className="shrink-0 text-secondary" aria-hidden="true" />
          </>
        )}
      </button>
      {anim.visible && (
        <div
          role="menu"
          aria-label="Account menu"
          className={cn(
            'absolute bottom-full z-[120] mb-2 min-w-[220px] rounded-card border border-subtle bg-surface p-1.5 shadow-lg',
            railed ? 'left-0' : 'left-0 right-0',
            anim.phase === 'closing' ? 'popoverClosing' : 'popoverOpening',
          )}
        >
          {staff?.email && <div className="truncate px-3 pb-2 pt-1.5 text-[12px] text-secondary">{staff.email}</div>}
          <Link href="/settings" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-control px-3 py-2 text-[14px] text-primary hover:bg-nav-hover-wash">
            <Settings size={16} aria-hidden="true" /> Settings
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => { setOpen(false); void logoutAction({}).finally(() => router.push('/login')); }}
            className="flex w-full items-center gap-2.5 rounded-control px-3 py-2 text-left text-[14px] text-error-text hover:bg-error-bg"
          >
            <LogOut size={16} aria-hidden="true" /> Log out
          </button>
        </div>
      )}
    </div>
  );
}
