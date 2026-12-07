'use client';

import React, { useEffect, useState } from 'react';
import { getCheckoutQuoteAction } from '@/server/payment-actions';
import { previewGiftCardAction } from '@/server/gift-card-actions';
import { useSiteSettings } from '@storefront/lib/site-settings';
import { formatRupees } from '@storefront/lib/format';

type CheckoutQuote = { payablePaise: number; totalPaise: number; discountPaise: number; giftCardPaise: number };
type AppliedGiftCard = { code: string; last4: string; appliedPaise: number; balancePaise: number };
type Message = { type: 'success' | 'error'; text: string } | null;

interface CheckoutTotalsDeps {
  cartSubtotal: number;
  discountAmount: number;
  shippingFee: number;
  promoCode: string | null;
  applyPromoCode: (code: string) => Promise<boolean>;
  removePromoCode: () => void;
}

interface TotalsState {
  promoInput: string;
  setPromoInput: React.Dispatch<React.SetStateAction<string>>;
  setPromoMessage: React.Dispatch<React.SetStateAction<Message>>;
  giftCardInput: string;
  setGiftCardInput: React.Dispatch<React.SetStateAction<string>>;
  giftCard: AppliedGiftCard | null;
  setGiftCard: React.Dispatch<React.SetStateAction<AppliedGiftCard | null>>;
  setGiftCardMessage: React.Dispatch<React.SetStateAction<Message>>;
  deliveryFee: number;
}

async function handleApplyPromo(deps: CheckoutTotalsDeps, state: TotalsState) {
  if (!state.promoInput.trim()) return;
  const ok = await deps.applyPromoCode(state.promoInput.trim());
  if (ok) {
    state.setPromoMessage({ type: 'success', text: 'Code applied.' });
    state.setPromoInput('');
  } else {
    state.setPromoMessage({ type: 'error', text: 'That code was not applied. Check it and try again.' });
  }
}

async function handleApplyGiftCard(deps: CheckoutTotalsDeps, state: TotalsState) {
  if (!state.giftCardInput.trim()) return;
  const maxPaise = Math.round((deps.cartSubtotal - deps.discountAmount + state.deliveryFee) * 100);
  if (maxPaise <= 0) {
    state.setGiftCardMessage({ type: 'error', text: 'Add an item to your bag before applying a gift card.' });
    return;
  }
  const result = await previewGiftCardAction({ code: state.giftCardInput.trim(), maxPaise });
  if (!result.ok) {
    state.setGiftCardMessage({ type: 'error', text: result.error.message });
    return;
  }
  if (!result.data) {
    state.setGiftCardMessage({ type: 'error', text: 'We could not find that gift card.' });
    return;
  }
  state.setGiftCard({ code: state.giftCardInput.trim(), last4: result.data.last4, appliedPaise: result.data.appliedPaise, balancePaise: result.data.balancePaise });
  state.setGiftCardMessage({ type: 'success', text: `Card ending ${result.data.last4} will cover ${formatRupees(result.data.appliedPaise / 100)} of this order.` });
  state.setGiftCardInput('');
}

interface QuoteArgs {
  checkoutKey: string;
  promoCode: string | null;
  giftCardCode: string | undefined;
  deliverySpeed: 'standard' | 'express';
  cartSubtotal: number;
  setServerQuote: React.Dispatch<React.SetStateAction<CheckoutQuote | null>>;
}

function subscribeQuote(args: QuoteArgs): () => void {
  let active = true;
  args.setServerQuote(null);
  void getCheckoutQuoteAction({
    checkoutKey: args.checkoutKey, discountCode: args.promoCode || undefined, giftCardCode: args.giftCardCode,
    speed: args.deliverySpeed, method: 'card',
  })
    .then((r) => { if (active && r.ok) args.setServerQuote(r.data); })
    .catch(() => undefined);
  return () => { active = false; };
}

export function useCheckoutTotals(deps: CheckoutTotalsDeps) {
  const { cartSubtotal, discountAmount, shippingFee, promoCode } = deps;
  const EXPRESS_FEE = useSiteSettings().shipping.expressFeePaise / 100;
  const [checkoutKey, setCheckoutKey] = useState(() => crypto.randomUUID());
  const [summaryPin, setSummaryPin] = useState('');
  const [deliverySpeed, setDeliverySpeed] = useState<'standard' | 'express'>('standard');
  const deliveryFee = deliverySpeed === 'express' ? EXPRESS_FEE : shippingFee;
  const total = cartSubtotal - discountAmount + deliveryFee;

  const [promoInput, setPromoInput] = useState('');
  const [promoMessage, setPromoMessage] = useState<Message>(null);
  const [giftCardInput, setGiftCardInput] = useState('');
  const [giftCard, setGiftCard] = useState<AppliedGiftCard | null>(null);
  const [giftCardMessage, setGiftCardMessage] = useState<Message>(null);
  const giftCardApplied = giftCard ? giftCard.appliedPaise / 100 : 0;
  const payableTotal = Math.max(0, total - giftCardApplied);

  const [serverQuote, setServerQuote] = useState<CheckoutQuote | null>(null);
  const displayPayable = (serverQuote?.payablePaise ?? Math.round(payableTotal * 100)) / 100;
  const displayedGiftCard = serverQuote ? serverQuote.giftCardPaise / 100 : giftCardApplied;

  useEffect(
    () =>
      subscribeQuote({
        checkoutKey, promoCode, giftCardCode: giftCard?.code, deliverySpeed, cartSubtotal, setServerQuote,
      }),
    [checkoutKey, promoCode, giftCard?.code, deliverySpeed, cartSubtotal]
  );

  const state: TotalsState = { promoInput, setPromoInput, setPromoMessage, giftCardInput, setGiftCardInput, giftCard, setGiftCard, setGiftCardMessage, deliveryFee };

  const removePromo = () => { deps.removePromoCode(); setPromoMessage(null); };
  const removeGiftCard = () => { setGiftCard(null); setGiftCardMessage(null); };

  return {
    checkoutKey,
    resetCheckoutKey: () => setCheckoutKey(crypto.randomUUID()),
    summaryPin, setSummaryPin,
    deliverySpeed, setDeliverySpeed, deliveryFee, expressFee: EXPRESS_FEE, total,
    promoInput, setPromoInput, promoMessage,
    handleApplyPromo: (e: React.FormEvent) => { e.preventDefault(); void handleApplyPromo(deps, state); },
    removePromo,
    giftCardInput, setGiftCardInput, giftCard, giftCardMessage,
    handleApplyGiftCard: (e: React.FormEvent) => { e.preventDefault(); void handleApplyGiftCard(deps, state); },
    removeGiftCard,
    giftCardApplied, payableTotal, displayPayable, displayedGiftCard,
  };
}
