'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/providers/ToastProvider';
import { useRouter } from 'next/navigation';
import { Bell } from 'lucide-react';
import { useNotifications, useStaffAlerts, NotificationPanel } from '@/components/notifications';
import { usePopoverAnimation } from '@/hooks/usePopoverAnimation';
import { cn } from '@/lib/cn';

/** Bell in the sidebar header: red unread count, panel opens beside the sidebar. */
export default function SidebarBell({ railed }: { railed: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const anim = usePopoverAnimation(open, () => setOpen(false), 150);
  const alerts = useStaffAlerts(open);
  const repo = useNotifications(alerts.items, alerts.remote);
  const unread = repo.unreadCount;
  const { showToast } = useToast();

  // Pop a toast for alerts that just arrived (not on first load).
  useEffect(() => {
    if (!alerts.fresh.length) return;
    const list = alerts.fresh;
    if (list.length > 2) {
      showToast({ type: 'info', title: `${list.length} new notifications`, description: list.slice(0, 2).map((n) => n.title).join(' · ') });
    } else {
      for (const n of list) showToast({ type: n.tone === 'error' ? 'error' : n.tone === 'warning' ? 'warning' : 'info', title: n.title, description: n.body ?? undefined });
    }
  }, [alerts.fresh, showToast]);

  // Unread count in the browser tab, e.g. "(3) The Unplugged Wear — Admin".
  const baseTitle = useRef<string | null>(null);
  useEffect(() => {
    const strip = (t: string) => t.replace(/^\(\d+\+?\)\s*/, '');
    baseTitle.current = strip(document.title);
    const apply = () => { document.title = unread > 0 ? `(${unread > 99 ? '99+' : unread}) ${strip(document.title)}` : strip(document.title); };
    apply();
    // Page changes reset the title; put the count back.
    const obs = new MutationObserver(() => { if (unread > 0 && !/^\(\d/.test(document.title)) apply(); });
    const el = document.querySelector('title');
    if (el) obs.observe(el, { childList: true });
    return () => obs.disconnect();
  }, [unread]);

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-haspopup="dialog"
        aria-expanded={anim.visible}
        title="Notifications"
        onClick={() => setOpen((v) => !v)}
        className="relative flex size-9 items-center justify-center rounded-control text-secondary transition-colors hover:bg-nav-hover-wash hover:text-primary focus-visible:outline-2 focus-visible:outline-action-primary"
      >
        <Bell size={20} aria-hidden="true" />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute -right-1 -top-1 inline-flex min-w-[20px] items-center justify-center rounded-full border-2 border-surface bg-[#E5484D] px-1 py-[1px] text-[10.5px] font-bold leading-[14px] text-white tabular-nums">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {anim.visible && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-[110]" onClick={() => setOpen(false)} />
          <div
            className={cn('sidebarNotificationPopover', railed && 'sidebarNotificationPopoverRail', anim.phase === 'closing' ? 'popoverClosing' : 'popoverOpening')}
          >
            <NotificationPanel
              repo={repo}
              onNavigate={(href) => {
                setOpen(false);
                router.push(href);
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}
