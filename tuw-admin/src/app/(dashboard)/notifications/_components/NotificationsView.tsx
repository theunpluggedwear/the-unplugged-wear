'use client';

import React from 'react';
import Link from 'next/link';
import type { NotificationDto } from '@tuw/heart/modules/notifications';
import { AlertTriangle, BellOff, Boxes, Check, CheckCheck, CreditCard, Megaphone, RotateCcw, ShoppingBag, Settings2 } from 'lucide-react';
import { Button, PageHeader, Switch } from '@/components/ui';
import { listNotificationsAction, markAllNotificationsReadAction, markNotificationReadAction } from '@/server/notification-actions';
import { categoryForKind, timeAgo, toneForKind } from '@/lib/notifications';
import { cn } from '@/lib/cn';
import { announceNotificationsChanged, onNotificationsChanged } from '@/lib/notification-sync';

const CATEGORIES = [
  { value: 'all', label: 'All' },
  { value: 'orders', label: 'Orders & sales' },
  { value: 'inventory', label: 'Inventory' },
  { value: 'payment', label: 'Payments' },
  { value: 'system', label: 'System' },
  { value: 'marketing', label: 'Marketing' },
] as const;

/** Icon and colour per kind of alert. */
const KIND_STYLE: Record<string, { icon: React.ElementType; bg: string; fg: string }> = {
  order: { icon: ShoppingBag, bg: 'var(--tuw-bg-selected, #F8F5FF)', fg: 'var(--tuw-action-primary, #7539FF)' },
  cart: { icon: ShoppingBag, bg: 'var(--tuw-bg-selected, #F8F5FF)', fg: 'var(--tuw-action-primary, #7539FF)' },
  refund: { icon: RotateCcw, bg: 'var(--tuw-bg-warning, #FEFBF5)', fg: 'var(--tuw-text-warning, #856300)' },
  payment: { icon: CreditCard, bg: 'var(--tuw-bg-success, #F4FBF7)', fg: 'var(--tuw-text-success, #187343)' },
  inventory: { icon: Boxes, bg: 'var(--tuw-bg-warning, #FEFBF5)', fg: 'var(--tuw-text-warning, #856300)' },
  marketing: { icon: Megaphone, bg: 'var(--tuw-bg-info, #F4F9FE)', fg: 'var(--tuw-text-info, #175CD3)' },
  system: { icon: Settings2, bg: 'var(--tuw-bg-surface-subtle, #F1F3F5)', fg: 'var(--tuw-text-secondary, #5D6772)' },
};

const POLL_MS = 15_000;

function dayGroup(iso: string): 'Today' | 'Yesterday' | 'Earlier' {
  const d = new Date(iso);
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (d.getTime() >= start) return 'Today';
  if (d.getTime() >= start - 86_400_000) return 'Yesterday';
  return 'Earlier';
}
const fullTime = (iso: string) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

/** Tells the bell and other tabs; they re-fetch straight away. */
const announce = () => announceNotificationsChanged();

export default function NotificationsView({ items, retentionDays }: { items: NotificationDto[]; retentionDays: number }) {
  const [rows, setRows] = React.useState(items);
  const [category, setCategory] = React.useState<string>('all');
  const [unreadOnly, setUnreadOnly] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = React.useState<number>(() => Date.now());
  const [, tick] = React.useState(0);

  // Live: pull new alerts every 15s while visible (and when the tab comes back).
  React.useEffect(() => {
    let live = true;
    const load = async (force = false) => {
      if (!force && document.visibilityState !== 'visible') return;
      const result = await listNotificationsAction({});
      if (!live || !result.ok) return;
      setRows((current) => {
        const known = new Map(current.map((r) => [r.id, r]));
        // The server is the source of truth for read state (the bell or another tab may have changed it).
        const merged = result.data.map((r) => ({ ...r, read: r.read }));
        void known;
        const ids = new Set(merged.map((r) => r.id));
        // Keep older rows the short live list doesn't include.
        return [...merged, ...current.filter((r) => !ids.has(r.id))];
      });
      setUpdatedAt(Date.now());
    };
    const id = window.setInterval(() => { void load(); tick((n) => n + 1); }, POLL_MS);
    const onVisible = () => void load();
    document.addEventListener('visibilitychange', onVisible);
    const offSync = onNotificationsChanged(() => void load(true));
    return () => { live = false; offSync(); window.clearInterval(id); document.removeEventListener('visibilitychange', onVisible); };
  }, []);

  const counts = React.useMemo(() => {
    const c: Record<string, number> = { all: 0 };
    for (const r of rows) {
      if (r.read) continue;
      c.all = (c.all ?? 0) + 1;
      const k = categoryForKind(r.kind);
      c[k] = (c[k] ?? 0) + 1;
    }
    return c;
  }, [rows]);

  const visible = rows.filter((r) => (!unreadOnly || !r.read) && (category === 'all' || categoryForKind(r.kind) === category));
  const groups = (['Today', 'Yesterday', 'Earlier'] as const)
    .map((label) => ({ label, items: visible.filter((r) => dayGroup(r.createdAt) === label) }))
    .filter((g) => g.items.length);

  async function markRead(id: string) {
    setRows((current) => current.map((r) => (r.id === id ? { ...r, read: true } : r)));
    const result = await markNotificationReadAction({ id });
    if (!result.ok) {
      setError(result.error.message);
      setRows((current) => current.map((r) => (r.id === id ? { ...r, read: false } : r)));
      return;
    }
    announce();
  }

  async function markAll() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await markAllNotificationsReadAction({});
      if (!result.ok) { setError(result.error.message); return; }
      setRows((current) => current.map((r) => ({ ...r, read: true })));
      announce();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle={`New orders, returns, stock and support alerts. Kept for ${retentionDays} days.`}
        actions={
          <Button variant="secondary" size="md" icon={<CheckCheck size={16} />} onClick={() => void markAll()} disabled={busy || !counts.all}>
            Mark all as read
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Notification type" className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => {
            const on = category === c.value;
            const n = counts[c.value] ?? 0;
            return (
              <button
                key={c.value}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setCategory(c.value)}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-action-primary',
                  on ? 'border-action-primary bg-selected text-action-primary' : 'border-subtle bg-surface text-secondary hover:text-primary',
                )}
              >
                {c.label}
                {n > 0 && <span className={cn('min-w-[18px] rounded-full px-1.5 text-center text-[11px] font-bold tabular-nums', on ? 'bg-action-primary text-white' : 'bg-canvas text-primary')}>{n}</span>}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[12px] text-secondary" aria-live="polite">
            <span className="size-2 rounded-full bg-[var(--tuw-status-success,#10B981)]" aria-hidden="true" />
            Live · updated {timeAgo(new Date(updatedAt).toISOString()) === 'now' ? 'just now' : `${timeAgo(new Date(updatedAt).toISOString())} ago`}
          </span>
          <Switch checked={unreadOnly} onChange={setUnreadOnly} label="Unread only" />
        </div>
      </div>

      {error && <p role="alert" className="m-0 rounded-control bg-error-bg px-3 py-2 text-[13px] text-error-text">{error}</p>}

      {groups.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-card border border-subtle bg-surface px-4 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-canvas text-secondary"><BellOff size={22} aria-hidden="true" /></span>
          <h2 className="m-0 text-[16px] font-semibold text-primary">{unreadOnly ? 'You’re all caught up' : 'No notifications yet'}</h2>
          <p className="m-0 max-w-[380px] text-[13px] text-secondary">
            {unreadOnly ? 'Nothing unread here.' : 'New orders, returns, low stock and support messages will show up here as they happen.'}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {groups.map((g) => (
            <section key={g.label} aria-label={g.label}>
              <h2 className="m-0 mb-2 text-[12px] font-semibold uppercase tracking-[0.05em] text-secondary">{g.label}</h2>
              <ul className="m-0 list-none overflow-hidden rounded-card border border-subtle bg-surface p-0">
                {g.items.map((n, i) => {
                  const style = KIND_STYLE[n.kind] ?? KIND_STYLE.system!;
                  const tone = toneForKind(n.kind, n.dedupeKey);
                  const Icon = tone === 'error' ? AlertTriangle : style.icon;
                  const body = (
                    <>
                      <span
                        className="flex size-10 shrink-0 items-center justify-center rounded-full"
                        style={{ background: tone === 'error' ? 'var(--tuw-bg-error, #FEF4F4)' : style.bg, color: tone === 'error' ? 'var(--tuw-text-error, #C91818)' : style.fg }}
                        aria-hidden="true"
                      >
                        <Icon size={18} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cn('block text-[14px] text-primary', n.read ? 'font-normal' : 'font-semibold')}>{n.title}</span>
                        {n.body && <span className="mt-0.5 block truncate text-[13px] text-secondary">{n.body}</span>}
                        <span className="mt-1 block text-[12px] text-secondary" title={fullTime(n.createdAt)}>
                          {timeAgo(n.createdAt) === 'now' ? 'Just now' : `${timeAgo(n.createdAt)} ago`} · {CATEGORIES.find((c) => c.value === categoryForKind(n.kind))?.label ?? 'System'}
                        </span>
                      </span>
                    </>
                  );
                  return (
                    <li key={n.id} className={cn('group relative flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-canvas', i && 'border-t border-subtle', !n.read && 'bg-[var(--tuw-bg-selected,#F8F5FF)]/40')}>
                      {!n.read && <span className="absolute left-1.5 top-1/2 size-2 -translate-y-1/2 rounded-full bg-action-primary" aria-label="Unread" />}
                      {n.link ? (
                        <Link href={n.link} onClick={() => { if (!n.read) void markRead(n.id); }} className="flex min-w-0 flex-1 items-center gap-3 no-underline">
                          {body}
                        </Link>
                      ) : (
                        <div className="flex min-w-0 flex-1 items-center gap-3">{body}</div>
                      )}
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => void markRead(n.id)}
                          aria-label={`Mark “${n.title}” as read`}
                          title="Mark as read"
                          className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-control border border-subtle bg-surface text-secondary opacity-70 transition hover:border-action-primary hover:text-action-primary group-hover:opacity-100 focus-visible:opacity-100"
                        >
                          <Check size={15} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
