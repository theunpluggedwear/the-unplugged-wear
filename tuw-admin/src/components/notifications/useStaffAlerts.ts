'use client';

import React from 'react';
import { listNotificationsAction, markAllNotificationsReadAction, markNotificationReadAction } from '@/server/notification-actions';
import type { Notification, RemoteReadState } from './types';
import { categoryForKind, timeAgo, toneForKind } from '@/lib/notifications';
import { announceNotificationsChanged, onNotificationsChanged } from '@/lib/notification-sync';

const PREFIX = 'db:';


const POLL_MS = 15_000;

/**
 * Staff alerts, kept live: fetched on load, every 15 seconds while the tab is
 * visible, straight away when the tab comes back, and whenever the panel opens.
 * `fresh` lists alerts that arrived since the previous fetch (for toasts).
 */
export function useStaffAlerts(open: boolean): { items: Notification[]; remote: RemoteReadState; fresh: Notification[]; refresh: () => void } {
  const [items, setItems] = React.useState<Notification[]>([]);
  const [readIds, setReadIds] = React.useState<ReadonlySet<string>>(new Set());
  const [fresh, setFresh] = React.useState<Notification[]>([]);
  const seen = React.useRef<Set<string> | null>(null);
  const inFlight = React.useRef(false);

  const load = React.useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const result = await listNotificationsAction({});
      if (!result.ok) return;
      const next = result.data.map((n) => ({
        id: `${PREFIX}${n.id}`,
        category: categoryForKind(n.kind),
        tone: toneForKind(n.kind, n.dedupeKey),
        title: n.title,
        body: n.body,
        time: timeAgo(n.createdAt),
        ...(n.link ? { href: n.link } : {}),
      })) as Notification[];
      const read = new Set(result.data.filter((n) => n.read).map((n) => `${PREFIX}${n.id}`));
      // First load only records what exists; later loads report genuinely new unread alerts.
      if (seen.current) {
        const arrived = next.filter((n) => !seen.current!.has(n.id) && !read.has(n.id));
        if (arrived.length) setFresh(arrived);
      }
      seen.current = new Set(next.map((n) => n.id));
      setItems(next);
      setReadIds(read);
    } finally {
      inFlight.current = false;
    }
  }, []);

  React.useEffect(() => {
    void load();
    const tick = () => { if (document.visibilityState === 'visible') void load(); };
    const id = window.setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    // The Notifications page or another admin tab changed something: refresh now.
    const offSync = onNotificationsChanged(() => void load());
    return () => {
      offSync();
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [load]);

  React.useEffect(() => { if (open) void load(); }, [open, load]);

  const remote: RemoteReadState = {
    readIds,
    markRead: async (id) => {
      if (!id.startsWith(PREFIX)) return;
      const result = await markNotificationReadAction({ id: id.slice(PREFIX.length) });
      if (!result.ok) throw new Error(result.error.message);
      setReadIds((cur) => new Set(cur).add(id));
      announceNotificationsChanged();
    },
    markAllRead: async () => {
      const result = await markAllNotificationsReadAction({});
      if (!result.ok) throw new Error(result.error.message);
      setReadIds(new Set(items.map((n) => n.id)));
      announceNotificationsChanged();
    },
  };
  return { items, remote, fresh, refresh: () => void load() };
}
