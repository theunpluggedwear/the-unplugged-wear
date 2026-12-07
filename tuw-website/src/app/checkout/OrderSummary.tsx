'use client';

import React from 'react';
import { ArrowRight, Lock, RotateCcw, ShieldCheck, Tag, Truck } from 'lucide-react';
import ImageWithFallback from '@storefront/components/ui/ImageWithFallback';
import { RETURN_WINDOW_DAYS, deliveryEstimate } from '@storefront/lib/product';
import { formatPaise, formatRupees, formatShortDate } from '@storefront/lib/format';
import type { CartItem } from '@storefront/lib/types';

const linePaise = (item: CartItem) => item.priceMinorINR ?? item.priceINR * 100;

interface DeliveryEstimateProps {
  postalCode: string;
  summaryPin: string;
  onSummaryPinChange: (value: string) => void;
}

function DeliveryEstimate({ postalCode, summaryPin, onSummaryPinChange }: DeliveryEstimateProps) {
  const pin = postalCode.trim() || summaryPin.trim();
  const estimate = deliveryEstimate(pin);
  if (estimate) {
    return (
      <p>
        <span className="text-white font-medium">
          Arrives by {formatShortDate(estimate.earliest)} – {formatShortDate(estimate.latest)}
        </span>
        <span className="block text-white/60 mt-0.5">To {pin} · demo estimate</span>
      </p>
    );
  }
  return (
    <label className="flex items-center gap-2">
      <span className="shrink-0">Delivery date for PIN</span>
      <input
        inputMode="numeric"
        maxLength={6}
        value={summaryPin}
        onChange={(e) => onSummaryPinChange(e.target.value.replace(/\D/g, ''))}
        placeholder="560038"
        className="w-24 bg-transparent border-b border-white/30 focus:border-white/80 outline-none text-white placeholder-white/30 py-0.5 tuw-tabular-nums"
      />
    </label>
  );
}

interface PromoFormProps {
  promoInput: string;
  onPromoInputChange: (value: string) => void;
  promoMessage: { type: 'success' | 'error'; text: string } | null;
  discountAmount: number;
  promoCode: string | null;
  onApplyPromo: (e: React.FormEvent) => void;
  onRemovePromo: () => void;
}

function PromoForm({ promoInput, onPromoInputChange, promoMessage, discountAmount, promoCode, onApplyPromo, onRemovePromo }: PromoFormProps) {
  return (
    <form onSubmit={onApplyPromo} className="space-y-2 pt-2">
      <label className="text-2xs uppercase tracking-widest text-white/70 font-semibold block">
        COUPON CODE
      </label>
      <div className="flex items-center gap-2 rounded-full border border-dashed border-white/30 bg-transparent px-3 py-1.5 focus-within:border-white/70 transition-colors">
        <Tag size={16} className="text-white/70 shrink-0 ml-1.5" />
        <input
          type="text"
          value={promoInput}
          onChange={(e) => onPromoInputChange(e.target.value)}
          placeholder="Promo code"
          className="flex-1 bg-transparent text-white placeholder-white/40 text-xs tracking-wider outline-hidden py-1 uppercase"
        />
        <button
          type="submit"
          className="px-5 py-2 rounded-full bg-white hover:bg-white/90 text-store-charcoal font-bold text-xs tracking-wider transition-all shadow-xs active:scale-95 cursor-pointer shrink-0"
        >
          Apply
        </button>
      </div>
      {promoMessage && (
        <p className={`text-2xs mt-1 font-medium ${promoMessage.type === 'success' ? 'text-emerald-300' : 'text-rose-300'}`}>
          {promoMessage.text}
        </p>
      )}
      {discountAmount > 0 && !promoMessage && (
        <div className="flex items-center justify-between text-2xs text-emerald-300 pt-0.5 font-medium">
          <span>Code {promoCode} applied</span>
          <button
            type="button"
            onClick={onRemovePromo}
            className="underline text-white/70 hover:text-white transition-colors cursor-pointer"
          >
            Remove
          </button>
        </div>
      )}
    </form>
  );
}

interface GiftCardFormProps {
  giftCardInput: string;
  onGiftCardInputChange: (value: string) => void;
  giftCardMessage: { type: 'success' | 'error'; text: string } | null;
  giftCardLast4: string | null;
  onApplyGiftCard: (e: React.FormEvent) => void;
  onRemoveGiftCard: () => void;
}

function GiftCardForm({ giftCardInput, onGiftCardInputChange, giftCardMessage, giftCardLast4, onApplyGiftCard, onRemoveGiftCard }: GiftCardFormProps) {
  return (
    <form onSubmit={onApplyGiftCard} className="space-y-2 pt-2">
      <label className="text-2xs uppercase tracking-widest text-white/70 font-semibold block">
        GIFT CARD
      </label>
      <div className="flex items-center gap-2 rounded-full border border-dashed border-white/30 bg-transparent px-3 py-1.5 focus-within:border-white/70 transition-colors">
        <Tag size={16} className="text-white/70 shrink-0 ml-1.5" />
        <input
          type="text"
          value={giftCardInput}
          onChange={(e) => onGiftCardInputChange(e.target.value)}
          placeholder="Gift card code"
          className="flex-1 bg-transparent text-white placeholder-white/40 text-xs tracking-wider outline-hidden py-1 uppercase"
        />
        <button
          type="submit"
          className="px-5 py-2 rounded-full bg-white hover:bg-white/90 text-store-charcoal font-bold text-xs tracking-wider transition-all shadow-xs active:scale-95 cursor-pointer shrink-0"
        >
          Apply
        </button>
      </div>
      {giftCardMessage && (
        <p className={`text-2xs mt-1 font-medium ${giftCardMessage.type === 'success' ? 'text-emerald-300' : 'text-rose-300'}`}>
          {giftCardMessage.text}
        </p>
      )}
      {giftCardLast4 && !giftCardMessage && (
        <div className="flex items-center justify-between text-2xs text-emerald-300 pt-0.5 font-medium">
          <span>Card ••••{giftCardLast4} applied</span>
          <button
            type="button"
            onClick={onRemoveGiftCard}
            className="underline text-white/70 hover:text-white transition-colors cursor-pointer"
          >
            Remove
          </button>
        </div>
      )}
    </form>
  );
}

interface SummaryItemsProps {
  cart: CartItem[];
}

function SummaryItems({ cart }: SummaryItemsProps) {
  return (
    <div className="pt-3 border-t border-white/10 space-y-3 max-h-80 overflow-y-auto pr-1 divide-y divide-white/10">
      {cart.map((item) => (
        <div key={item.id} className="pt-3 first:pt-0 flex items-start justify-between gap-4 text-xs">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-16 aspect-4/5 overflow-hidden bg-store-checkout-teal-light/60 shrink-0 border border-white/20">
              <ImageWithFallback
                src={item.image}
                alt={item.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0 pt-0.5">
              <div className="text-sm font-medium text-white line-clamp-2">{item.title}</div>
              <div className="mt-1 text-xs text-white/70">
                {item.color} • Size {item.size} • Qty {item.quantity}
              </div>
            </div>
          </div>
          <span className="text-sm font-medium text-white shrink-0 tuw-tabular-nums">
            {formatPaise(linePaise(item) * item.quantity)}
          </span>
        </div>
      ))}
    </div>
  );
}

interface TrustListProps {
  freeShippingThreshold: number;
  paymentAvailable: boolean;
  paymentTestMode: boolean;
}

function paymentTrustLabel(available: boolean, testMode: boolean): string {
  if (!available) return 'Online payments are currently unavailable';
  return testMode ? 'Razorpay test mode — no real payment' : 'Secure payment by Razorpay';
}

function TrustList({ freeShippingThreshold, paymentAvailable, paymentTestMode }: TrustListProps) {
  return (
    <ul className="p-5 bg-white border border-store-card-border space-y-2.5 text-xs text-store-text-secondary">
      <li className="flex items-center gap-2.5">
        <Truck size={16} aria-hidden="true" className="text-store-charcoal shrink-0" />
        Free delivery across India on orders over {formatRupees(freeShippingThreshold)}
      </li>
      <li className="flex items-center gap-2.5">
        <RotateCcw size={16} aria-hidden="true" className="text-store-charcoal shrink-0" />
        {RETURN_WINDOW_DAYS}-day exchanges on unworn clothing
      </li>
      <li className="flex items-center gap-2.5">
        <Lock size={16} aria-hidden="true" className="text-store-charcoal shrink-0" />
        Secure payment
      </li>
      <li className="flex items-center gap-2.5 pt-2.5 border-t border-store-card-border/60 text-store-charcoal">
        <ShieldCheck size={16} aria-hidden="true" className="shrink-0" />
        {paymentTrustLabel(paymentAvailable, paymentTestMode)}
      </li>
    </ul>
  );
}

interface SummaryTotalsProps {
  cartSubtotal: number;
  discountAmount: number;
  promoCode: string | null;
  giftCardLast4: string | null;
  displayedGiftCard: number;
  deliveryFee: number;
  deliverySpeed: 'standard' | 'express';
}

function SummaryTotals({ cartSubtotal, discountAmount, promoCode, giftCardLast4, displayedGiftCard, deliveryFee, deliverySpeed }: SummaryTotalsProps) {
  return (
    <div className="space-y-2.5 text-xs text-white/80">
      <div className="flex justify-between">
        <span>Subtotal</span>
        <span className="font-semibold text-white">{formatRupees(cartSubtotal)}</span>
      </div>

      {discountAmount > 0 && (
        <div className="flex justify-between text-emerald-300 font-medium">
          <span>Discount{promoCode ? ` (${promoCode})` : ''}</span>
          <span>-{formatRupees(discountAmount)}</span>
        </div>
      )}
      {giftCardLast4 && (
        <div className="flex justify-between text-emerald-300 font-medium">
          <span>Gift card (••••{giftCardLast4})</span>
          <span>-{formatRupees(displayedGiftCard)}</span>
        </div>
      )}

      <div className="flex justify-between">
        <span>Delivery{deliverySpeed === 'express' ? ' (express)' : ''}</span>
        <span className="font-semibold text-white">
          {deliveryFee === 0 ? 'Free' : formatRupees(deliveryFee)}
        </span>
      </div>

      <div className="flex justify-between">
        <span>GST</span>
        <span className="font-semibold text-white">Included in prices</span>
      </div>
    </div>
  );
}

interface SummaryCtasProps {
  step: 1 | 2 | 3;
  onStep1Cta: () => void;
  onStep2Cta: () => void;
}

function SummaryCtas({ step, onStep1Cta, onStep2Cta }: SummaryCtasProps) {
  if (step === 1) {
    return (
      <button
        type="button"
        onClick={onStep1Cta}
        className="w-full py-4 px-6 rounded-full bg-store-checkout-gold hover:bg-store-checkout-gold-hover text-store-charcoal font-bold text-sm tracking-wide transition-all shadow-md active:scale-98 cursor-pointer flex items-center justify-center gap-2"
      >
        <span>Checkout</span>
        <ArrowRight size={16} />
      </button>
    );
  }
  if (step === 2) {
    return (
      <button
        type="button"
        onClick={onStep2Cta}
        className="w-full py-4 px-6 rounded-full bg-store-checkout-gold hover:bg-store-checkout-gold-hover text-store-charcoal font-bold text-sm tracking-wide transition-all shadow-md active:scale-98 cursor-pointer flex items-center justify-center gap-2"
      >
        <span>Proceed to payment</span>
        <ArrowRight size={16} />
      </button>
    );
  }
  return (
    <div className="text-center text-2xs text-white/60 py-2">
      Complete authorization on the left payment panel
    </div>
  );
}

interface SummaryFooterProps {
  freeShippingRemaining: number;
  freeShippingThreshold: number;
  displayPayable: number;
  step: 1 | 2 | 3;
  onStep1Cta: () => void;
  onStep2Cta: () => void;
}

function SummaryFooter({ freeShippingRemaining, freeShippingThreshold, displayPayable, step, onStep1Cta, onStep2Cta }: SummaryFooterProps) {
  const freeShippingProgress = Math.min(
    100,
    Math.round(((freeShippingThreshold - freeShippingRemaining) / freeShippingThreshold) * 100)
  );
  return (
    <>
      <div className="p-3.5 rounded-2xl bg-store-checkout-teal-light/40 border border-white/10 space-y-2">
        <span className="text-xs text-white font-medium block">
          {freeShippingRemaining === 0
            ? 'You have unlocked free shipping'
            : `Add ${formatRupees(freeShippingRemaining)} to unlock free shipping`}
        </span>
        <div className="w-full h-1.5 rounded-full bg-black/25 overflow-hidden">
          <div
            className="h-full rounded-full bg-store-checkout-gold transition-all duration-500"
            style={{ width: `${freeShippingProgress}%` }}
          />
        </div>
      </div>

      <div className="pt-4 border-t border-white/15 flex items-baseline justify-between">
        <span className="text-sm font-medium text-white/90">Total</span>
        <span className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
          {formatRupees(displayPayable)}
        </span>
      </div>

      <div className="pt-2">
        <SummaryCtas step={step} onStep1Cta={onStep1Cta} onStep2Cta={onStep2Cta} />
      </div>
    </>
  );
}

type SummaryBodyProps = Pick<
  OrderSummaryProps,
  | 'cartSubtotal' | 'discountAmount' | 'promoCode' | 'giftCardLast4' | 'displayedGiftCard'
  | 'deliveryFee' | 'deliverySpeed' | 'step' | 'cart' | 'postalCode' | 'summaryPin'
  | 'onSummaryPinChange' | 'promoInput' | 'onPromoInputChange' | 'promoMessage'
  | 'onApplyPromo' | 'onRemovePromo' | 'giftCardInput' | 'onGiftCardInputChange'
  | 'giftCardMessage' | 'onApplyGiftCard' | 'onRemoveGiftCard'
>;

function SummaryBody(props: SummaryBodyProps) {
  return (
    <>
      <SummaryTotals
        cartSubtotal={props.cartSubtotal}
        discountAmount={props.discountAmount}
        promoCode={props.promoCode}
        giftCardLast4={props.giftCardLast4}
        displayedGiftCard={props.displayedGiftCard}
        deliveryFee={props.deliveryFee}
        deliverySpeed={props.deliverySpeed}
      />

      {props.step !== 1 && <SummaryItems cart={props.cart} />}

      <div className="pt-3 border-t border-white/10 text-xs text-white/80">
        <DeliveryEstimate postalCode={props.postalCode} summaryPin={props.summaryPin} onSummaryPinChange={props.onSummaryPinChange} />
      </div>

      <PromoForm
        promoInput={props.promoInput}
        onPromoInputChange={props.onPromoInputChange}
        promoMessage={props.promoMessage}
        discountAmount={props.discountAmount}
        promoCode={props.promoCode}
        onApplyPromo={props.onApplyPromo}
        onRemovePromo={props.onRemovePromo}
      />
      <GiftCardForm
        giftCardInput={props.giftCardInput}
        onGiftCardInputChange={props.onGiftCardInputChange}
        giftCardMessage={props.giftCardMessage}
        giftCardLast4={props.giftCardLast4}
        onApplyGiftCard={props.onApplyGiftCard}
        onRemoveGiftCard={props.onRemoveGiftCard}
      />
    </>
  );
}


export interface OrderSummaryProps {
  step: 1 | 2 | 3;
  cart: CartItem[];
  cartSubtotal: number;
  discountAmount: number;
  promoCode: string | null;
  promoInput: string;
  onPromoInputChange: (value: string) => void;
  promoMessage: { type: 'success' | 'error'; text: string } | null;
  onApplyPromo: (e: React.FormEvent) => void;
  onRemovePromo: () => void;
  giftCardLast4: string | null;
  giftCardInput: string;
  onGiftCardInputChange: (value: string) => void;
  giftCardMessage: { type: 'success' | 'error'; text: string } | null;
  onApplyGiftCard: (e: React.FormEvent) => void;
  onRemoveGiftCard: () => void;
  displayedGiftCard: number;
  deliveryFee: number;
  deliverySpeed: 'standard' | 'express';
  displayPayable: number;
  freeShippingRemaining: number;
  freeShippingThreshold: number;
  postalCode: string;
  summaryPin: string;
  onSummaryPinChange: (value: string) => void;
  onStep1Cta: () => void;
  onStep2Cta: () => void;
  paymentAvailable: boolean;
  paymentTestMode: boolean;
}

export default function OrderSummary(props: OrderSummaryProps) {
  const { step, cart, cartSubtotal, discountAmount, promoCode, promoInput, onPromoInputChange, promoMessage,
    onApplyPromo, onRemovePromo, giftCardLast4, giftCardInput, onGiftCardInputChange, giftCardMessage,
    onApplyGiftCard, onRemoveGiftCard, displayedGiftCard, deliveryFee, deliverySpeed, displayPayable,
    freeShippingRemaining, freeShippingThreshold, postalCode, summaryPin, onSummaryPinChange,
    onStep1Cta, onStep2Cta, paymentAvailable, paymentTestMode } = props;
  return (
    <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-8">
      <div className="rounded-3xl bg-store-checkout-teal text-white p-6 sm:p-7 shadow-xl space-y-5 relative overflow-hidden">
        <div className="absolute -right-16 -bottom-16 w-48 h-48 rounded-full bg-white/5 blur-2xl pointer-events-none" />

        <h2 className="text-xl font-heading font-medium tracking-wide text-white border-b border-white/15 pb-4">
          Order summary
        </h2>

        <SummaryBody
          cartSubtotal={cartSubtotal}
          discountAmount={discountAmount}
          promoCode={promoCode}
          giftCardLast4={giftCardLast4}
          displayedGiftCard={displayedGiftCard}
          deliveryFee={deliveryFee}
          deliverySpeed={deliverySpeed}
          step={step}
          cart={cart}
          postalCode={postalCode}
          summaryPin={summaryPin}
          onSummaryPinChange={onSummaryPinChange}
          promoInput={promoInput}
          onPromoInputChange={onPromoInputChange}
          promoMessage={promoMessage}
          onApplyPromo={onApplyPromo}
          onRemovePromo={onRemovePromo}
          giftCardInput={giftCardInput}
          onGiftCardInputChange={onGiftCardInputChange}
          giftCardMessage={giftCardMessage}
          onApplyGiftCard={onApplyGiftCard}
          onRemoveGiftCard={onRemoveGiftCard}
        />

        <SummaryFooter
          freeShippingRemaining={freeShippingRemaining}
          freeShippingThreshold={freeShippingThreshold}
          displayPayable={displayPayable}
          step={step}
          onStep1Cta={onStep1Cta}
          onStep2Cta={onStep2Cta}
        />
      </div>

      <TrustList freeShippingThreshold={freeShippingThreshold} paymentAvailable={paymentAvailable} paymentTestMode={paymentTestMode} />
    </div>
  );
}
