'use client';

import React from 'react';
import Link from 'next/link';
import { Check, Copy, CreditCard, ExternalLink, MapPin, Package, RotateCcw, Truck, User, X } from 'lucide-react';
import type { AdminOrderDetail, OrderStatus } from '@tuw/heart/modules/orders';
import { Badge, Button } from '@/components/ui';
import { formatINR, formatPhone } from '@/lib/format';

type Tone = 'success' | 'warning' | 'info' | 'danger' | 'neutral';

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Placed · awaiting confirmation', confirmed: 'Confirmed · queued for print', processing: 'Printing', shipped: 'Shipped',
  delivered: 'Delivered', cancelled: 'Cancelled', failed: 'Partner sync failed', refunded: 'Refunded',
};
export const STATUS_TONE: Record<OrderStatus, Tone> = {
  pending: 'warning', confirmed: 'neutral', processing: 'warning', shipped: 'info', delivered: 'success', cancelled: 'neutral', failed: 'danger', refunded: 'neutral',
};
export const PAYMENT_TONE: Record<AdminOrderDetail['paymentStatus'], Tone> = { paid: 'success', pending: 'warning', failed: 'danger', refunded: 'neutral' };
export const PAYMENT_LABEL: Record<AdminOrderDetail['paymentStatus'], string> = { paid: 'Paid', pending: 'Payment pending', failed: 'Payment failed', refunded: 'Refunded' };
const METHOD_LABEL: Record<string, string> = { card: 'Card', upi: 'UPI', cod: 'Cash on delivery', netbanking: 'Netbanking', wallet: 'Wallet' };
const PROVIDER_LABEL: Record<string, string> = { mock: 'Sandbox', razorpay: 'Razorpay' };

/** The happy path an order walks; the timeline lights each step as it happens. */
const STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'pending', label: 'Order placed' },
  { status: 'confirmed', label: 'Confirmed' },
  { status: 'processing', label: 'Printing' },
  { status: 'shipped', label: 'Shipped' },
  { status: 'delivered', label: 'Delivered' },
];

const rupees = (paise: number) => formatINR(paise);
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
const shortDate = (ymd: string) => new Date(`${ymd}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const C = {
  text: 'var(--tuw-text-primary, #262626)',
  muted: 'var(--tuw-text-secondary, #5D6772)',
  faint: 'var(--tuw-text-tertiary, #9CA3AF)',
  border: 'var(--tuw-border-subtle, #E9E9E9)',
  subtle: 'var(--tuw-bg-surface-subtle, #F1F3F5)',
  brand: 'var(--tuw-action-primary, #7539FF)',
  brandBg: 'var(--tuw-bg-selected, #F8F5FF)',
  success: 'var(--tuw-text-success, #187343)',
  error: 'var(--tuw-text-error, #C91818)',
  errorBg: 'var(--tuw-bg-error, #FEF4F4)',
};

const card: React.CSSProperties = { border: `1px solid ${C.border}`, borderRadius: 12, background: 'var(--tuw-bg-surface, #FFFFFF)' };
const label: React.CSSProperties = { fontSize: 12, color: C.muted };

function Card({ icon, title, action, children }: { icon: React.ReactNode; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section style={card} aria-label={title}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '12px 16px', borderBottom: `1px solid ${C.border}` }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0, fontSize: 14, fontWeight: 600, color: C.text }}>
          <span aria-hidden="true" style={{ color: C.muted, display: 'inline-flex' }}>{icon}</span>
          {title}
        </h3>
        {action}
      </header>
      <div className="p-[16px]">{children}</div>
    </section>
  );
}

function Row({ k, v, strong }: { k: React.ReactNode; v: React.ReactNode; strong?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: strong ? 15 : 13, fontWeight: strong ? 600 : 400, color: strong ? C.text : undefined }}>
      <span style={strong ? undefined : { color: C.muted }}>{k}</span>
      <span className="tuw-tabular-nums" style={{ textAlign: 'right' }}>{v}</span>
    </div>
  );
}

function CopyButton({ value, what }: { value: string; what: string }) {
  const [done, setDone] = React.useState(false);
  return (
    <button
      type="button"
      aria-label={done ? `${what} copied` : `Copy ${what}`}
      onClick={() => void navigator.clipboard?.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); })}
      style={{ border: 0, background: 'transparent', cursor: 'pointer', color: done ? C.success : C.muted, padding: 2, display: 'inline-flex' }}
    >
      {done ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
}

function Thumb({ src, alt }: { src: string | null; alt: string }) {
  const [broken, setBroken] = React.useState(false);
  return (
    <div style={{ width: 56, height: 70, flexShrink: 0, borderRadius: 8, overflow: 'hidden', background: C.subtle, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} width={56} height={70} onError={() => setBroken(true)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <Package size={20} color={C.faint} aria-hidden="true" />
      )}
    </div>
  );
}

/** Live order timeline: every step with its time, the current one pulsing, what's left greyed out. */
function Timeline({ detail }: { detail: AdminOrderDetail }) {
  const reachedAt = new Map<OrderStatus, string>();
  reachedAt.set('pending', detail.createdAt);
  for (const h of detail.history) if (h.from !== h.to || !h.from) if (!reachedAt.has(h.to)) reachedAt.set(h.to, h.at);
  const by = new Map<OrderStatus, string>();
  for (const h of detail.history) if (h.from && h.from !== h.to && !by.has(h.to)) by.set(h.to, h.actor === 'guest' ? 'customer' : h.actor);

  const stopped = detail.status === 'cancelled' || detail.status === 'failed' || detail.status === 'refunded';
  const currentIdx = stopped
    ? Math.max(0, ...STEPS.map((s, i) => (reachedAt.has(s.status) ? i : 0)))
    : Math.max(0, STEPS.findIndex((s) => s.status === detail.status));
  // A step counts as done if the order passed it, even if the step was skipped (e.g. confirmed → shipped).
  const steps = STEPS.map((s, i) => ({ ...s, at: reachedAt.get(s.status) ?? null, state: i < currentIdx ? 'done' : i === currentIdx ? (stopped ? 'done' : detail.status === 'delivered' ? 'done' : 'current') : 'todo' }));
  if (stopped) steps.splice(currentIdx + 1, steps.length, { status: detail.status, label: STATUS_LABEL[detail.status], at: reachedAt.get(detail.status) ?? null, state: 'stopped' });

  const extra = (s: OrderStatus): React.ReactNode => {
    if (s === 'pending' && detail.status === 'pending' && detail.cancellableUntil) return `Customer can cancel until ${when(detail.cancellableUntil)}`;
    if (s === 'shipped' && detail.shipment?.trackingNumber) {
      return (
        <span className="inline-flex items-center gap-[4px]">
          {detail.shipment.carrier} · <span style={{ fontFamily: 'ui-monospace, monospace' }}>{detail.shipment.trackingNumber}</span>
          <CopyButton value={detail.shipment.trackingNumber} what="tracking number" />
        </span>
      );
    }
    if (s === 'delivered' && detail.status !== 'delivered' && !stopped && detail.deliveryEstimate) return `Expected ${shortDate(detail.deliveryEstimate.from)} – ${shortDate(detail.deliveryEstimate.to)}`;
    return null;
  };

  const notes = detail.history.filter((h) => h.note);

  return (
    <div>
      <style>{`@keyframes tuw-pulse{0%{box-shadow:0 0 0 0 rgba(117,57,255,.45)}70%{box-shadow:0 0 0 8px rgba(117,57,255,0)}100%{box-shadow:0 0 0 0 rgba(117,57,255,0)}}@media (prefers-reduced-motion:reduce){.tuw-live-dot{animation:none!important}}`}</style>
      <ol className="list-none m-0 p-0">
        {steps.map((s, i) => {
          const last = i === steps.length - 1;
          const done = s.state === 'done';
          const current = s.state === 'current';
          const bad = s.state === 'stopped';
          const dot: React.CSSProperties = {
            width: 22, height: 22, borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            background: bad ? C.error : done ? C.brand : current ? '#fff' : '#fff',
            border: `2px solid ${bad ? C.error : done || current ? C.brand : C.border}`,
            animation: current ? 'tuw-pulse 1.8s infinite' : undefined,
          };
          const next = steps[i + 1];
          const lineDone = done && next && next.state !== 'todo';
          return (
            <li key={s.status} className="flex gap-[12px]" aria-current={current ? 'step' : undefined}>
              <div className="flex flex-col items-center">
                <span className={current ? 'tuw-live-dot' : undefined} style={dot}>
                  {bad ? <X size={12} color="#fff" strokeWidth={3} /> : done ? <Check size={12} color="#fff" strokeWidth={3} /> : current ? <span style={{ width: 8, height: 8, borderRadius: 999, background: C.brand }} /> : null}
                </span>
                {!last && <span style={{ width: 2, flex: 1, minHeight: 22, background: lineDone ? C.brand : C.border, margin: '2px 0' }} />}
              </div>
              <div style={{ paddingBottom: last ? 0 : 16, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: done || current || bad ? 600 : 400, color: bad ? C.error : done || current ? C.text : C.faint, lineHeight: '22px' }}>
                  {s.label}
                  {current && <span style={{ marginLeft: 8, fontSize: 11, fontWeight: 600, color: C.brand, background: C.brandBg, borderRadius: 999, padding: '2px 8px' }}>Now</span>}
                </div>
                {s.at && (done || current || bad) && (
                  <div style={{ fontSize: 12, color: C.muted }}>
                    {when(s.at)}{by.get(s.status) ? ` · by ${by.get(s.status)}` : ''}
                  </div>
                )}
                {extra(s.status) && <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{extra(s.status)}</div>}
              </div>
            </li>
          );
        })}
      </ol>
      {notes.length > 0 && (
        <div style={{ marginTop: 16, paddingTop: 12, borderTop: `1px dashed ${C.border}`, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ ...label, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Staff notes</div>
          {notes.map((n, i) => (
            <div key={i} style={{ fontSize: 13, color: C.text, background: C.subtle, borderRadius: 8, padding: '8px 10px' }}>
              {n.note}
              <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{when(n.at)} · {n.actor === 'guest' ? 'customer' : n.actor}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function OrderDetailBody({ detail, storefrontOrigin, canRefund, onRefund, updatedAt }: {
  detail: AdminOrderDetail;
  storefrontOrigin: string;
  canRefund: boolean;
  onRefund: () => void;
  updatedAt: number | null;
}) {
  const units = detail.lines.reduce((n, l) => n + l.qty, 0);
  const img = (src: string | null) => (src && src.startsWith('/') ? `${storefrontOrigin}${src}` : src);
  const held = detail.paidPaise - detail.refundedPaise;

  return (
    <div className="flex flex-col gap-[16px]">
      {/* Summary strip */}
      <div style={{ ...card, padding: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 16 }}>
        <div>
          <div style={label}>Order status</div>
          <div className="mt-[6px]"><Badge variant={STATUS_TONE[detail.status]}>{STATUS_LABEL[detail.status]}</Badge></div>
        </div>
        <div>
          <div style={label}>Payment</div>
          <div className="mt-[6px]"><Badge variant={PAYMENT_TONE[detail.paymentStatus]}>{PAYMENT_LABEL[detail.paymentStatus]}</Badge></div>
        </div>
        <div>
          <div style={label}>Total · {units} {units === 1 ? 'item' : 'items'}</div>
          <div className="tuw-tabular-nums" style={{ marginTop: 4, fontSize: 20, fontWeight: 600, color: C.text }}>{rupees(detail.totalPaise)}</div>
        </div>
      </div>

      {/* Live timeline */}
      <Card
        icon={<Truck size={16} />}
        title="Order progress"
        action={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.muted }} aria-live="polite">
            <span style={{ width: 7, height: 7, borderRadius: 999, background: 'var(--tuw-status-success, #10B981)' }} aria-hidden="true" />
            Live{updatedAt ? ` · updated ${new Date(updatedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}` : ''}
          </span>
        }
      >
        <Timeline detail={detail} />
      </Card>

      {/* Items */}
      <Card icon={<Package size={16} />} title={`Items (${units})`}>
        <ul className="list-none m-0 p-0 flex flex-col gap-[12px]">
          {detail.lines.map((item) => (
            <li key={item.id} className="flex gap-[12px] items-center">
              <Thumb src={img(item.image)} alt={item.title} />
              <div className="flex-1 min-w-0">
                <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>{item.title}</div>
                <div style={{ fontSize: 12, color: C.muted }}>{item.variant}</div>
                <div style={{ fontSize: 11, color: C.faint, fontFamily: 'ui-monospace, monospace' }}>{item.sku}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="tuw-tabular-nums" style={{ fontSize: 14, fontWeight: 600, color: C.text }}>{rupees(item.unitPaise * item.qty)}</div>
                <div className="tuw-tabular-nums" style={{ fontSize: 12, color: C.muted }}>{item.qty} × {rupees(item.unitPaise)}</div>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      {/* Payment & totals */}
      <Card
        icon={<CreditCard size={16} />}
        title="Payment"
        action={detail.invoiceUrl ? (
          <a href={detail.invoiceUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: C.brand, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            Invoice <ExternalLink size={12} aria-hidden="true" />
          </a>
        ) : undefined}
      >
        <div className="flex flex-col gap-[8px]">
          <Row k="Subtotal" v={rupees(detail.subtotalPaise)} />
          {detail.discountPaise > 0 && <Row k={`Discount${detail.discountCode ? ` (${detail.discountCode})` : ''}`} v={`−${rupees(detail.discountPaise)}`} />}
          <Row k={`Delivery · ${detail.deliverySpeed === 'express' ? 'Express' : 'Standard'}`} v={detail.shippingPaise ? rupees(detail.shippingPaise) : 'Free'} />
          {detail.taxPaise > 0 && <Row k="GST" v={rupees(detail.taxPaise)} />}
          <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 8 }}>
            <Row k="Total" v={rupees(detail.totalPaise)} strong />
            {!detail.taxPaise && detail.includedTaxPaise > 0 && <div style={{ fontSize: 12, color: C.muted, textAlign: 'right' }}>Includes {rupees(detail.includedTaxPaise)} GST</div>}
          </div>
          {detail.refundedPaise > 0 && <Row k={<span style={{ color: C.error }}>Refunded</span>} v={<span style={{ color: C.error }}>−{rupees(detail.refundedPaise)}</span>} />}
        </div>

        {detail.payment ? (
          <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 16px', fontSize: 13, margin: '16px 0 0', padding: 12, background: C.subtle, borderRadius: 8 }}>
            <dt style={{ color: C.muted }}>Method</dt>
            <dd className="m-0">{METHOD_LABEL[detail.payment.method] ?? detail.payment.method} · {PROVIDER_LABEL[detail.payment.provider] ?? detail.payment.provider}</dd>
            <dt style={{ color: C.muted }}>Transaction</dt>
            <dd className="m-0 flex items-center gap-[4px] min-w-0">
              <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={detail.payment.transactionId ?? undefined}>
                {detail.payment.transactionId ?? '—'}
              </span>
              {detail.payment.transactionId && <CopyButton value={detail.payment.transactionId} what="transaction ID" />}
            </dd>
            <dt style={{ color: C.muted }}>Paid</dt>
            <dd className="m-0">{detail.payment.paidAt ? when(detail.payment.paidAt) : detail.payment.method === 'cod' ? 'Collected on delivery' : 'Not yet'}</dd>
          </dl>
        ) : (
          <p style={{ fontSize: 13, color: C.muted, margin: '16px 0 0' }}>No payment recorded.</p>
        )}

        {detail.paymentStatus === 'paid' && held > 0 && (
          <div className="mt-[12px] flex justify-between items-center gap-[8px] flex-wrap">
            <span style={{ fontSize: 12, color: C.muted }}>{rupees(held)} can still be refunded.</span>
            <Button variant="secondary" size="sm" icon={<RotateCcw size={14} />} disabled={!canRefund} title={canRefund ? undefined : 'Needs the refund permission'} onClick={onRefund}>Refund…</Button>
          </div>
        )}
      </Card>

      {/* Customer & delivery */}
      <Card
        icon={<User size={16} />}
        title="Customer"
        action={detail.customerProfileId ? (
          <Link href={`/customers?customer=${detail.customerProfileId}`} style={{ fontSize: 12, fontWeight: 600, color: C.brand }}>View profile →</Link>
        ) : <span style={{ fontSize: 12, color: C.muted }}>Guest checkout</span>}
      >
        <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>{detail.customerName}</div>
        <div style={{ fontSize: 13, color: C.muted, marginTop: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {detail.customerEmail && <a href={`mailto:${detail.customerEmail}`} style={{ color: 'inherit' }}>{detail.customerEmail}</a>}
          {detail.customerPhone && <a href={`tel:${detail.customerPhone.replace(/\s/g, '')}`} style={{ color: 'inherit' }}>{formatPhone(detail.customerPhone)}</a>}
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 14, paddingTop: 14, borderTop: `1px solid ${C.border}` }}>
          <MapPin size={16} color={C.muted} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: 13, color: C.text, lineHeight: 1.55 }}>
            {detail.shippingAddress}
            <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>
              {detail.deliverySpeed === 'express' ? 'Express' : 'Standard'} delivery
              {detail.deliveryEstimate ? ` · promised ${shortDate(detail.deliveryEstimate.from)} – ${shortDate(detail.deliveryEstimate.to)}` : ''}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
