'use client';

import React from 'react';
import Link from 'next/link';
import { Check, Copy, Home, Mail, MapPin, MessageSquare, Package, Phone, Plus, ShoppingBag, Users } from 'lucide-react';
import type { CustomerSummary, CustomerNote, Address, Household } from '@tuw/heart/modules/customers';
import type { AdminCustomerOrder } from '@tuw/heart/modules/orders';
import { Badge, Button, Input } from '@/components/ui';
import { formatINR, formatPhone } from '@/lib/format';
import { STATUS_LABEL, STATUS_TONE, PAYMENT_LABEL, PAYMENT_TONE } from '../../orders/_components/OrderDetailBody';

export interface CustomerHistory {
  profileId: string;
  orders: AdminCustomerOrder[];
  total: number;
  lastShipping: { name: string | null; phone: string | null; city: string | null; address: string } | null;
}

const TIER_TONE: Record<string, 'success' | 'info' | 'warning' | 'neutral'> = { 'VIP Customer': 'warning', Active: 'success', New: 'info' };
const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const daysAgo = (iso: string) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
};

const card: React.CSSProperties = { border: '1px solid var(--tuw-border-subtle)', borderRadius: 12, background: 'var(--tuw-bg-surface)' };

function Card({ icon, title, action, children }: { icon: React.ReactNode; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section style={card} aria-label={title}>
      <header className="flex items-center justify-between gap-2 border-b border-subtle px-4 py-3">
        <h3 className="m-0 flex items-center gap-2 text-[14px] font-semibold text-primary">
          <span aria-hidden="true" className="inline-flex text-secondary">{icon}</span>
          {title}
        </h3>
        {action}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

function CopyButton({ value, what }: { value: string; what: string }) {
  const [done, setDone] = React.useState(false);
  return (
    <button
      type="button"
      aria-label={done ? `${what} copied` : `Copy ${what}`}
      onClick={() => void navigator.clipboard?.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}
      className={`inline-flex cursor-pointer border-0 bg-transparent p-0.5 ${done ? 'text-success-text' : 'text-secondary hover:text-primary'}`}
    >
      {done ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-[10px] bg-canvas p-3.5">
      <div className="text-[12px] text-secondary">{label}</div>
      <div className="tuw-tabular-nums mt-0.5 text-[18px] font-semibold text-primary">{value}</div>
      {hint && <div className="mt-0.5 text-[11px] text-secondary">{hint}</div>}
    </div>
  );
}

export default function CustomerProfileBody({
  customer, ready, addresses, household, notes, history, storefrontOrigin,
  newNote, setNewNote, noteError, pending, onAddNote,
}: {
  customer: CustomerSummary;
  ready: boolean;
  addresses: Address[];
  household: Household | null;
  notes: CustomerNote[];
  history: CustomerHistory | null;
  storefrontOrigin?: string;
  newNote: string;
  setNewNote: (v: string) => void;
  noteError: string | null;
  pending: boolean;
  onAddNote: (e: React.FormEvent) => void;
}) {
  const orders = history?.orders ?? [];
  const lastOrder = orders[0] ?? null;
  const avg = customer.orderCount > 0 ? Math.round(customer.totalSpentPaise / customer.orderCount) : 0;
  const phone = customer.phone ?? history?.lastShipping?.phone ?? null;
  const phoneFromOrder = !customer.phone && Boolean(history?.lastShipping?.phone);
  const sortedAddresses = [...addresses].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  const img = (src: string | null) => (src && src.startsWith('/') && storefrontOrigin ? `${storefrontOrigin}${src}` : src);

  return (
    <div className="flex flex-col gap-4">
      {/* Identity */}
      <div style={card} className="flex items-center gap-3.5 p-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-selected text-[18px] font-semibold text-action-primary" aria-hidden="true">
          {customer.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-[16px] font-semibold text-primary">{customer.name}</span>
            <Badge variant={TIER_TONE[customer.tier] ?? 'neutral'}>{customer.tier}</Badge>
          </div>
          <div className="mt-0.5 text-[12px] text-secondary">
            Member since {day(customer.joinedAt)}{lastOrder ? ` · last order ${daysAgo(lastOrder.createdAt)}` : ''}
          </div>
        </div>
        <div className="flex shrink-0 gap-1.5">
          {customer.email && (
            <a href={`mailto:${customer.email}`} aria-label={`Email ${customer.name}`} title="Send email" className="flex size-9 items-center justify-center rounded-control border border-subtle text-secondary hover:border-action-primary hover:text-action-primary">
              <Mail size={16} />
            </a>
          )}
          {phone && (
            <a href={`tel:${phone.replace(/\s/g, '')}`} aria-label={`Call ${customer.name}`} title="Call" className="flex size-9 items-center justify-center rounded-control border border-subtle text-secondary hover:border-action-primary hover:text-action-primary">
              <Phone size={16} />
            </a>
          )}
        </div>
      </div>

      {/* Numbers */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Stat label="Total spent" value={formatINR(customer.totalSpentPaise)} hint="Paid orders" />
        <Stat label="Orders" value={String(customer.orderCount)} />
        <Stat label="Average order" value={avg ? formatINR(avg) : '—'} />
        <Stat label="Last order" value={lastOrder ? day(lastOrder.createdAt).replace(/ \d{4}$/, '') : '—'} hint={lastOrder ? daysAgo(lastOrder.createdAt) : undefined} />
      </div>

      {/* Contact */}
      <Card icon={<Mail size={16} />} title="Contact">
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 text-[13px]">
          <dt className="text-secondary">Email</dt>
          <dd className="m-0 flex min-w-0 items-center gap-1.5">
            {customer.email ? <><a href={`mailto:${customer.email}`} className="truncate text-primary hover:text-action-primary">{customer.email}</a><CopyButton value={customer.email} what="email" /></> : <span className="text-secondary">Not saved</span>}
          </dd>
          <dt className="text-secondary">Phone</dt>
          <dd className="m-0 flex items-center gap-1.5">
            {phone ? <><a href={`tel:${phone.replace(/\s/g, '')}`} className="text-primary hover:text-action-primary">{formatPhone(phone)}</a><CopyButton value={phone} what="phone number" />{phoneFromOrder && <span className="text-[11px] text-secondary">from last order</span>}</> : <span className="text-secondary">Not saved</span>}
          </dd>
          <dt className="text-secondary">City</dt>
          <dd className="m-0 flex items-center gap-1.5 text-primary">
            {customer.city ?? sortedAddresses[0]?.city ?? history?.lastShipping?.city ?? <span className="text-secondary">Not saved</span>}
            {!customer.city && !sortedAddresses[0]?.city && history?.lastShipping?.city && <span className="text-[11px] text-secondary">from last order</span>}
          </dd>
        </dl>
      </Card>

      {/* Addresses */}
      <Card icon={<MapPin size={16} />} title={`Addresses${sortedAddresses.length ? ` (${sortedAddresses.length})` : ''}`}>
        {!ready ? (
          <p className="m-0 text-[13px] text-secondary">Loading…</p>
        ) : sortedAddresses.length ? (
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {sortedAddresses.map((a) => (
              <li key={a.id} className="rounded-[10px] border border-subtle p-3 text-[13px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-primary">{a.label || a.recipientName}</span>
                  {a.isDefault && <Badge variant="info">Default</Badge>}
                  {a.type === 'billing' && <Badge variant="neutral">Billing</Badge>}
                </div>
                <div className="mt-1 leading-[1.5] text-secondary">
                  {a.label ? `${a.recipientName} · ` : ''}{[a.line1, a.line2, a.city, a.state, a.postalCode].filter(Boolean).join(', ')}
                  {a.phone ? <><br />{formatPhone(a.phone)}</> : null}
                </div>
              </li>
            ))}
          </ul>
        ) : history?.lastShipping ? (
          <div className="rounded-[10px] border border-dashed border-subtle p-3 text-[13px]">
            <div className="flex items-center gap-2 font-semibold text-primary"><Home size={14} aria-hidden="true" /> Shipped to last time</div>
            <div className="mt-1 leading-[1.5] text-secondary">{history.lastShipping.address}</div>
            <div className="mt-1.5 text-[11px] text-secondary">Not saved to their address book.</div>
          </div>
        ) : (
          <p className="m-0 text-[13px] text-secondary">No saved address yet.</p>
        )}
      </Card>

      {/* Orders */}
      {history && (
        <Card
          icon={<ShoppingBag size={16} />}
          title={`Orders (${history.total})`}
          action={history.total > 0 ? <Link href={`/orders?q=${encodeURIComponent(customer.email ?? customer.name)}`} className="text-[12px] font-semibold text-action-primary">See all →</Link> : undefined}
        >
          {orders.length === 0 ? (
            <p className="m-0 text-[13px] text-secondary">No orders yet.</p>
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {orders.map((o, i) => (
                <li key={o.orderNumber} className={i ? 'border-t border-subtle' : undefined}>
                  <Link
                    href={`/orders?open=${encodeURIComponent(o.orderNumber)}`}
                    className="-mx-2 flex items-center gap-3 rounded-[8px] px-2 py-2.5 no-underline hover:bg-canvas"
                  >
                    <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-[8px] bg-canvas">
                      {o.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img(o.image) ?? ''} alt="" width={44} height={44} className="size-full object-cover" />
                      ) : <Package size={16} className="text-secondary" aria-hidden="true" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold text-action-primary">{o.orderNumber}</span>
                      <span className="block text-[12px] text-secondary">{day(o.createdAt)} · {o.itemCount} {o.itemCount === 1 ? 'item' : 'items'}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className="tuw-tabular-nums text-[13px] font-semibold text-primary">{formatINR(o.totalPaise)}</span>
                      <span className="flex gap-1">
                        <Badge variant={PAYMENT_TONE[o.paymentStatus]}>{PAYMENT_LABEL[o.paymentStatus]}</Badge>
                        <Badge variant={STATUS_TONE[o.status]}>{STATUS_LABEL[o.status].split(' · ')[0]}</Badge>
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {/* Household */}
      {ready && household && household.members.length > 1 && (
        <Card icon={<Users size={16} />} title={`Household${household.name ? ` · ${household.name}` : ''}`}>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {household.members.map((m, i) => (
              <li key={i} className="flex items-center gap-1.5 rounded-full border border-subtle py-1 pl-1 pr-3 text-[13px] text-primary">
                <span className="flex size-6 items-center justify-center rounded-full bg-canvas text-[11px] font-semibold">{m.firstName.slice(0, 1)}</span>
                {m.firstName}{m.role === 'manager' && <span className="text-[11px] text-secondary">· manager</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Notes */}
      <Card icon={<MessageSquare size={16} />} title="Internal notes">
        <p className="m-0 mb-3 text-[12px] text-secondary">Only staff see these.</p>
        <div className="mb-3 flex flex-col gap-2">
          {notes.length === 0 && <div className="text-[13px] text-secondary">{ready ? 'No notes yet.' : 'Loading…'}</div>}
          {notes.map((note) => (
            <div key={note.id} className="rounded-[8px] border-l-[3px] border-action-primary bg-selected px-3 py-2.5 text-[13px] text-primary">
              {note.note}
              <div className="mt-1 text-[11px] text-secondary">{note.authorName} · {day(note.createdAt)}</div>
            </div>
          ))}
        </div>
        {noteError && <p role="alert" className="m-0 mb-2 text-[13px] text-error-text">{noteError}</p>}
        <form onSubmit={onAddNote} className="flex gap-2">
          <Input placeholder="Add a note for the team…" aria-label="New internal note" value={newNote} onChange={(e) => setNewNote(e.target.value)} />
          <Button variant="secondary" size="md" icon={<Plus size={14} />} type="submit" disabled={pending || !newNote.trim()}>Add</Button>
        </form>
      </Card>
    </div>
  );
}
