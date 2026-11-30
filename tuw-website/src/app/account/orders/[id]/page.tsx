'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import Header from '@storefront/components/layout/Header';
import Footer from '@storefront/components/layout/Footer';
import Breadcrumb from '@storefront/components/ui/Breadcrumb';
import Badge from '@storefront/components/ui/Badge';
import ImageWithFallback from '@storefront/components/ui/ImageWithFallback';
import { useStore } from '@storefront/mocks/store';
import { cancelOrderAction, getOrderAction } from '@/server/order-actions';
import { returnEligibilityAction } from '@/server/return-actions';
import type { ReturnEligibility } from '@tuw/heart/modules/returns';
import { toStoreOrder } from '@storefront/lib/orders';
import type { FulfillmentStatus, Order, PaymentStatus } from '@storefront/lib/types';
import { formatPaise, formatShortDate, formatPhone } from '@storefront/lib/format';
import { downloadInvoicePdf } from '@storefront/lib/invoice';
import { useSiteSettings } from '@storefront/lib/site-settings';
import { RETURN_WINDOW_DAYS, deliveryEstimate } from '@storefront/lib/product';
import { AlertCircle, ArrowLeft, ArrowRight, Download, Undo2 } from 'lucide-react';


interface PageProps {
  params: Promise<{ id: string }>;
}

const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  paid: 'Paid',
  pending: 'Payment pending',
  failed: 'Payment failed',
  refunded: 'Refunded',
};

const FULFILMENT_LABELS: Record<FulfillmentStatus, string> = {
  queued: 'Order placed',
  printing: 'Printing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  submission_failed: 'Print submission failed',
  cancelled: 'Cancelled',
};

const STEPS = ['Order placed', 'Printing', 'Shipped', 'Delivered'] as const;
const STEP_INDEX: Partial<Record<FulfillmentStatus, number>> = { queued: 0, printing: 1, shipped: 2, delivered: 3 };

const linePaise = (item: Order['items'][number]) =>
  (item.priceMinorINR ?? Math.round(item.priceINR * 100)) * item.quantity;

const CARD = 'bg-store-surface border border-store-card-border p-6 sm:p-8';
const CARD_TITLE = 'font-heading text-xl font-medium text-store-charcoal';

export default function OrderDetailPage({ params }: PageProps) {
  const { id } = use(params);
  const orderNumber = decodeURIComponent(id);
  const { products } = useStore();
  const { supportEmail } = useSiteSettings();
  const [order, setOrder] = useState<Order | null | undefined>(undefined);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelNote, setCancelNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [returnInfo, setReturnInfo] = useState<ReturnEligibility | null>(null);
  // Exchanges only open after delivery; the server decides and says why not.
  const delivered = order?.fulfillmentStatus === 'delivered' && order.sqlStatus !== 'cancelled';
  useEffect(() => {
    if (!order || !delivered) { setReturnInfo(null); return; }
    let live = true;
    void returnEligibilityAction({ orderNumber: order.orderNumber }).then((result) => { if (live) setReturnInfo(result.ok ? result.data : null); });
    return () => { live = false; };
  }, [order?.orderNumber, delivered]);

  useEffect(() => {
    let live = true;
    void getOrderAction({ orderNumber }).then((result) => { if (live) setOrder(result.ok ? toStoreOrder(result.data) : null); });
    return () => { live = false; };
  }, [orderNumber]);

  // Free cancel inside the window; the server decides, the button only asks.
  const cancel = async () => {
    setCancelling(true);
    const result = await cancelOrderAction({ orderNumber });
    setCancelling(false);
    setConfirmingCancel(false);
    if (result.ok) {
      setOrder(toStoreOrder(result.data.order));
      setCancelNote({ ok: true, text: result.data.refunded ? 'Order cancelled. The demo payment has been refunded to its source.' : 'Order cancelled. Nothing was charged.' });
    } else {
      setCancelNote({ ok: false, text: result.error.message });
    }
  };

  if (order === undefined) {
    return (
      <div className="min-h-screen flex flex-col bg-store-canvas">
        <Header />
        <main className="flex-1 py-24 text-center" role="status">
          <div className="w-10 h-10 border-2 border-store-charcoal border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm text-store-text-secondary">Loading your order…</p>
        </main>
        <Footer />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen flex flex-col bg-store-canvas">
        <Header />
        <main className="flex-1 max-w-lg mx-auto px-4 py-20 text-center">
          <AlertCircle size={28} aria-hidden="true" className="mx-auto text-store-text-secondary" />
          <h1 className="tuw-h1 mt-4 text-store-charcoal">We couldn’t find that order</h1>
          <p className="text-sm text-store-text-secondary mt-3">There’s no order “{id}” in this account.</p>
          <Link href="/account/orders" className="mt-8 inline-flex items-center h-11 px-6 rounded-full bg-[#111111] text-white text-sm font-medium hover:bg-black">
            Back to my orders
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const payment = order.paymentStatus ?? 'paid';
  const fulfilment = order.fulfillmentStatus ?? 'queued';
  const step = STEP_INDEX[fulfilment];
  const hasIssue = payment === 'failed' || payment === 'refunded' || fulfilment === 'submission_failed';
  const hasShipped = fulfilment === 'shipped' || fulfilment === 'delivered';
  const estimate = deliveryEstimate(order.shippingAddress.postalCode, new Date(order.date));
  const subtotal = order.items.reduce((sum, item) => sum + linePaise(item), 0);
  const total = Math.round(order.totalINR * 100);
  const itemCount = order.items.reduce((n, i) => n + i.quantity, 0);
  void subtotal;
  const isCancelled = order.sqlStatus === 'cancelled';
  const address = order.shippingAddress;

  return (
    <div className="min-h-screen flex flex-col bg-store-canvas text-store-charcoal">
      <Header />
      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 w-full">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'My account', href: '/account' },
            { label: 'Orders', href: '/account/orders' },
            { label: order.orderNumber },
          ]}
        />

        {/* Header */}
        <div className="mt-8 flex flex-col md:flex-row md:items-end md:justify-between gap-6 pb-8 border-b border-store-card-border">
          <div>
            <h1 className="tuw-h1 text-store-charcoal">
              Order {order.orderNumber}
            </h1>
            <p className="mt-2 text-sm text-store-text-secondary">
              Placed {formatShortDate(order.date)} · {itemCount} {itemCount === 1 ? 'item' : 'items'} ·{' '}
              <span className="tuw-tabular-nums">{formatPaise(total)}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge variant={payment === 'failed' ? 'error' : payment === 'paid' ? 'outline' : 'neutral'}>
                {PAYMENT_LABELS[payment]}
              </Badge>
              <Badge variant={isCancelled || fulfilment === 'submission_failed' ? 'error' : fulfilment === 'delivered' ? 'dark' : 'neutral'}>
                {isCancelled ? 'Cancelled' : FULFILMENT_LABELS[fulfilment]}
              </Badge>
            </div>
            {order.canCancel && order.cancellableUntil && (
              <div className="mt-4 text-sm text-store-text-secondary">
                {confirmingCancel ? (
                  <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Confirm cancellation">
                    <span>Cancel this order?</span>
                    <button type="button" onClick={cancel} disabled={cancelling} className="inline-flex items-center h-10 px-5 rounded-full bg-[#111111] text-white text-sm font-medium hover:bg-black disabled:opacity-60">
                      {cancelling ? 'Cancelling…' : 'Yes, cancel it'}
                    </button>
                    <button type="button" onClick={() => setConfirmingCancel(false)} disabled={cancelling} className="inline-flex items-center h-10 px-5 rounded-full border border-store-card-border text-sm font-medium text-store-charcoal hover:border-store-charcoal">
                      Keep my order
                    </button>
                  </div>
                ) : (
                  <p>
                    Free to cancel until{' '}
                    <strong className="font-medium text-store-charcoal">{new Date(order.cancellableUntil).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}</strong>.{' '}
                    <button type="button" onClick={() => setConfirmingCancel(true)} className="underline underline-offset-4 text-store-charcoal hover:text-black">
                      Cancel order
                    </button>
                  </p>
                )}
              </div>
            )}
            {cancelNote && (
              <p role={cancelNote.ok ? 'status' : 'alert'} className={`mt-4 text-sm ${cancelNote.ok ? 'text-store-charcoal' : 'text-red-700'}`}>{cancelNote.text}</p>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            {!hasIssue && (
              <Link
                href={`/track-order?ref=${encodeURIComponent(order.orderNumber)}`}
                className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#111111] text-white text-sm font-medium hover:bg-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-gold focus-visible:ring-offset-2"
              >
                Track order
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}
            <Link
              href="/account/orders"
              className="inline-flex items-center gap-2 h-11 px-6 rounded-full border border-store-border text-sm font-medium text-store-charcoal hover:border-store-charcoal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-gold"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              All orders
            </Link>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-8 items-start">
          <div className="space-y-6 min-w-0">
            {/* Progress */}
            <section aria-labelledby="progress-heading" className={CARD}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="progress-heading" className={CARD_TITLE}>Progress</h2>
                {estimate && !hasIssue && fulfilment !== 'delivered' && (
                  <p className="text-sm text-store-charcoal">
                    Expected {formatShortDate(estimate.earliest)} – {formatShortDate(estimate.latest)}
                  </p>
                )}
              </div>
              {step === undefined || hasIssue ? (
                <p className="mt-4 text-sm text-store-text-secondary border-l-2 border-store-terracotta pl-3">
                  {fulfilment === 'submission_failed'
                    ? 'We couldn’t send this order to print. We’ll contact you before anything is charged again.'
                    : payment === 'refunded'
                    ? 'This order was refunded and won’t be printed.'
                    : 'Payment didn’t go through, so this order is on hold.'}
                </p>
              ) : (
                <ol className="mt-6 grid grid-cols-4 gap-2">
                  {STEPS.map((label, idx) => (
                    <li key={label} aria-current={idx === step ? 'step' : undefined}>
                      <span className={`block h-1 ${idx <= step ? 'bg-store-charcoal' : 'bg-store-card-border'}`} />
                      <span className={`mt-2 block text-xs sm:text-sm ${idx <= step ? 'text-store-charcoal font-medium' : 'text-store-text-secondary'}`}>
                        {label}
                      </span>
                      <span className="block text-xs text-store-text-secondary">
                        {idx === 1 ? '2–3 business days' : idx === 2 ? (hasShipped && order.carrier ? `${order.carrier}${order.trackingNumber ? ` · Tracking ${order.trackingNumber}` : ''}` : 'Courier assigned when it ships') : ''}
                      </span>
                    </li>
                  ))}
                </ol>
              )}

              {order.trackingEvents && order.trackingEvents.length > 0 && (
                <ol className="mt-8 pt-6 border-t border-store-card-border space-y-5">
                  {order.trackingEvents.map((evt) => (
                    <li key={`${evt.date}-${evt.time}-${evt.status}`} className="grid grid-cols-[110px_minmax(0,1fr)] gap-4 text-sm">
                      <span className="text-store-text-secondary tuw-tabular-nums">
                        {formatShortDate(evt.date)}
                        <span className="block text-xs">{evt.time}</span>
                      </span>
                      <span>
                        <span className="font-medium text-store-charcoal">{evt.status}</span>
                        <span className="text-store-text-secondary"> · {evt.location}</span>
                        <span className="block text-store-text-secondary mt-0.5">{evt.description}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {/* Items */}
            <section aria-labelledby="items-heading" className={CARD}>
              <h2 id="items-heading" className={CARD_TITLE}>
                Items ({order.items.reduce((n, i) => n + i.quantity, 0)})
              </h2>
              <ul className="mt-4 divide-y divide-store-card-border">
                {order.items.map((item) => {
                  const product = products.find((p) => p.id === item.productId);
                  const swatch = product?.colors.find((c) => c.name === item.color)?.hex;
                  const href = product ? `/products/${product.slug}` : '/shop';
                  return (
                    <li key={item.id} className="py-4 flex gap-4">
                      <Link href={href} className="w-20 h-28 shrink-0 overflow-hidden bg-store-cream border border-store-card-border">
                        <ImageWithFallback src={item.image} alt={item.title} className="w-full h-full object-cover" />
                      </Link>
                      <div className="flex-1 min-w-0 flex justify-between gap-4">
                        <div>
                          <Link href={href} className="text-base font-medium text-store-charcoal hover:underline underline-offset-4 decoration-store-gold">
                            {item.title}
                          </Link>
                          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-store-text-secondary">
                            {swatch && (
                              <span aria-hidden="true" className="w-3 h-3 rounded-full border border-store-card-border" style={{ backgroundColor: swatch }} />
                            )}
                            {item.color} · {item.size} · Qty {item.quantity}
                          </p>
                          {item.quantity > 1 && (
                            <p className="mt-1 text-xs text-store-text-secondary tuw-tabular-nums">
                              {formatPaise(linePaise(item) / item.quantity)} each
                            </p>
                          )}
                        </div>
                        <span className="text-base text-store-charcoal tuw-tabular-nums">{formatPaise(linePaise(item))}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* Returns — exchanges and defect replacements (TL-WEB-BE-27) */}
            {returnInfo && (
              <section aria-labelledby="returns-heading" className={CARD}>
                <div className="flex items-center gap-2">
                  <Undo2 size={18} aria-hidden="true" className="text-store-text-secondary" />
                  <h2 id="returns-heading" className={CARD_TITLE}>Return or exchange</h2>
                </div>
                {returnInfo.canRequest ? (
                  <>
                    <p className="mt-3 text-sm text-store-text-secondary leading-relaxed">
                      Ask for another size or variant, or report a defect.{' '}
                      {returnInfo.deadline && <>Requests for this order close on {formatShortDate(returnInfo.deadline)}.</>}
                    </p>
                    <div className="mt-4">
                      <Link
                        href={`/account/returns/new?order=${encodeURIComponent(order.orderNumber)}`}
                        className="inline-flex items-center h-11 px-6 rounded-full border border-store-border text-sm font-medium text-store-charcoal hover:border-store-charcoal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-gold"
                      >
                        Start a request
                      </Link>
                    </div>
                  </>
                ) : (
                  <p className="mt-3 text-sm text-store-text-secondary leading-relaxed">{returnInfo.blockedReason}</p>
                )}
                {returnInfo.existing.length > 0 && (
                  <ul className="mt-4 pt-4 border-t border-store-card-border space-y-2 text-sm">
                    {returnInfo.existing.map((existing) => (
                      <li key={existing.id} className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-store-text-secondary">
                          {existing.type === 'exchange' ? 'Exchange' : 'Replacement'} {existing.rmaNumber}
                        </span>
                        <Link href={`/account/returns/${existing.id}`} className="text-store-charcoal underline underline-offset-4 decoration-store-gold">
                          View
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </div>

          <aside className="space-y-6">
            {/* Summary */}
            <section aria-labelledby="summary-heading" className={CARD}>
              <h2 id="summary-heading" className={CARD_TITLE}>Summary</h2>
              <dl className="mt-4 grid grid-cols-[1fr_auto] gap-y-2 text-sm text-store-text-secondary tuw-tabular-nums">
                <dt>Items</dt>
                <dd className="text-right text-store-charcoal">{formatPaise(subtotal)}</dd>
                {order.discountINR > 0 && (
                  <>
                    <dt>Discount</dt>
                    <dd className="text-right text-store-charcoal">−{formatPaise(order.discountINR * 100)}</dd>
                  </>
                )}
                <dt>Delivery</dt>
                <dd className="text-right text-store-charcoal">{order.shippingINR ? formatPaise(order.shippingINR * 100) : 'Free'}</dd>
                <dt>GST</dt>
                <dd className="text-right text-store-charcoal">Included</dd>
                <dt className="pt-3 border-t border-store-card-border font-medium text-store-charcoal">
                  {payment === 'pending' ? 'Due on delivery' : payment === 'paid' ? 'Total paid' : 'Total'}
                </dt>
                <dd className="pt-3 border-t border-store-card-border text-right text-lg font-medium text-store-charcoal">
                  {formatPaise(total)}
                </dd>
                <dt className="text-xs">Payment</dt>
                <dd className="text-right text-xs">{order.paymentMethod}</dd>
              </dl>
              {order.invoiceUrl ? (
                <a
                  href={order.invoiceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-store-charcoal underline-offset-4 decoration-store-gold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-gold"
                >
                  <Download size={14} aria-hidden="true" /> View payment invoice
                </a>
              ) : (
                <button
                type="button"
                onClick={() => void downloadInvoicePdf(order, undefined, supportEmail)}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-store-charcoal underline-offset-4 decoration-store-gold hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-gold"
              >
                <Download size={14} aria-hidden="true" /> Download invoice (PDF)
              </button>
              )}
            </section>

            {/* Address */}
            <section aria-labelledby="address-heading" className={`${CARD} text-sm`}>
              <h2 id="address-heading" className={CARD_TITLE}>Delivering to</h2>
              <p className="mt-3 text-store-text-secondary leading-relaxed">
                <span className="text-store-charcoal">{address.fullName}</span>
                <br />
                {address.addressLine1}
                {address.addressLine2 ? `, ${address.addressLine2}` : ''}
                <br />
                {address.city}, {address.state} {address.postalCode}
                <br />
                {formatPhone(address.phone)}
              </p>
            </section>

            {/* Help */}
            <section aria-labelledby="help-heading" className="p-6 bg-store-cream border border-store-card-border text-sm text-store-text-secondary leading-relaxed">
              <h2 id="help-heading" className="font-medium text-store-charcoal">Need help?</h2>
              <p className="mt-2">
                Unworn clothing can be exchanged within {RETURN_WINDOW_DAYS} days of delivery.
              </p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                <Link href="/policies/returns" className="text-store-charcoal underline underline-offset-4 decoration-store-gold">
                  Returns policy
                </Link>
                <Link href="/contact" className="text-store-charcoal underline underline-offset-4 decoration-store-gold">
                  Contact us
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </main>
      <Footer />
    </div>
  );
}
