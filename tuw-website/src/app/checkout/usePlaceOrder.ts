'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { placeOrderAction } from '@/server/order-actions';
import { createInvoiceCheckoutAction } from '@/server/invoice-actions';
import { usePaymentConfig } from '@storefront/lib/payment-config';
import { placementReducer, initialPlacement, type PlacementState, type PlacementEvent } from '@storefront/lib/checkout-machine';
import type { CheckoutAddressValues } from './useCheckoutAddress';

type PaymentMethod = 'UPI' | 'Card' | 'COD (Demo)';
type OrderMethod = 'card' | 'upi' | 'cod';

interface PlaceOrderDeps {
  checkoutKey: string;
  resetCheckoutKey: () => void;
  address: CheckoutAddressValues;
  deliverySpeed: 'standard' | 'express';
  promoCode: string | null;
  giftCardCode: string | undefined;
  checkoutBlocked: boolean;
  saveCheckoutAddress: () => void;
  clearPromoAndGiftCard: () => void;
  refreshBag: () => Promise<void>;
}

interface PlaceOrderRuntime extends PlaceOrderDeps {
  dispatchPlacement: (event: PlacementEvent) => void;
  paymentAvailable: boolean;
  push: (url: string) => void;
}

function methodOf(paymentMethod: PaymentMethod): OrderMethod {
  if (paymentMethod === 'Card') return 'card';
  return paymentMethod === 'UPI' ? 'upi' : 'cod';
}

function buildOrderInput(deps: PlaceOrderDeps, method: OrderMethod) {
  const a = deps.address;
  return {
    checkoutKey: deps.checkoutKey,
    email: a.email.trim() || undefined,
    shippingAddress: {
      fullName: `${a.firstName} ${a.lastName}`.trim(),
      line1: a.addressLine1, line2: a.addressLine2 || undefined, city: a.city, state: a.state,
      postalCode: a.postalCode, country: 'India' as const, phone: a.phone,
    },
    speed: deps.deliverySpeed,
    method,
    discountCode: deps.promoCode || undefined,
    giftCardCode: deps.giftCardCode,
  };
}

type OrderInput = ReturnType<typeof buildOrderInput>;

async function submitViaGateway(deps: PlaceOrderRuntime, orderInput: OrderInput) {
  const invoice = await createInvoiceCheckoutAction(orderInput);
  if (!invoice.ok) throw new Error(invoice.error.message);
  if (invoice.data.retryable || !invoice.data.invoiceUrl) {
    deps.dispatchPlacement({ type: 'RETRYABLE', message: 'The previous payment attempt could not be created. Start a new attempt.' });
    return;
  }
  deps.saveCheckoutAddress();
  sessionStorage.setItem('tuw_last_checkout', JSON.stringify({
    orderNumber: invoice.data.orderNumber,
    receipt: invoice.data.receipt,
  }));
  deps.dispatchPlacement({ type: 'GATEWAY', orderNumber: invoice.data.orderNumber, receipt: invoice.data.receipt });
  window.location.assign(invoice.data.invoiceUrl);
}

async function submitDirect(deps: PlaceOrderRuntime, orderInput: OrderInput) {
  const result = await placeOrderAction(orderInput);
  if (result.ok) deps.saveCheckoutAddress();
  if (!result.ok) {
    deps.dispatchPlacement({ type: 'FAIL', message: result.error.details[0]?.message && result.error.code === 'VALIDATION_FAILED' ? `${result.error.message} ${result.error.details[0].message}` : result.error.message });
    return;
  }
  deps.clearPromoAndGiftCard();
  deps.dispatchPlacement({ type: 'PLACED' });
  deps.push(`/checkout/success?order=${encodeURIComponent(result.data.orderNumber)}&t=${encodeURIComponent(result.data.receipt)}`);
  setTimeout(() => void deps.refreshBag(), 500);
}

function dispatchFailure(deps: PlaceOrderRuntime, error: unknown) {
  const message = error instanceof Error ? error.message : 'Payment could not be completed.';
  if (/Razorpay|invoice|provider/i.test(message)) {
    deps.dispatchPlacement({ type: 'RETRYABLE', message: 'We could not start the secure payment. Please try again.' });
  } else {
    deps.dispatchPlacement({ type: 'FAIL', message });
  }
}

async function handlePaymentSuccess(deps: PlaceOrderRuntime, placement: PlacementState, paymentMethod: PaymentMethod) {
  if (deps.checkoutBlocked) return;
  if (placement.kind === 'creating' || placement.kind === 'awaiting_gateway') return;
  deps.dispatchPlacement({ type: 'START' });
  try {
    const method = methodOf(paymentMethod);
    const orderInput = buildOrderInput(deps, method);
    if (deps.paymentAvailable && method !== 'cod') {
      await submitViaGateway(deps, orderInput);
      return;
    }
    await submitDirect(deps, orderInput);
  } catch (error) {
    dispatchFailure(deps, error);
  }
}

export function usePlaceOrder(deps: PlaceOrderDeps) {
  const router = useRouter();
  const paymentConfig = usePaymentConfig();
  const [placement, setPlacement] = useState<PlacementState>(initialPlacement);
  const placementRef = useRef(placement);
  const dispatchPlacement = (event: PlacementEvent) => {
    const next = placementReducer(placementRef.current, event);
    placementRef.current = next;
    setPlacement(next);
  };

  const runtime: PlaceOrderRuntime = {
    ...deps,
    dispatchPlacement,
    paymentAvailable: paymentConfig.available,
    push: (url) => router.push(url),
  };

  return {
    placing: placement.kind === 'creating',
    placeError: placement.kind === 'retryable' || placement.kind === 'failed' ? placement.message : null,
    retryablePayment: placement.kind === 'retryable',
    dispatchPlacement,
    startNewPaymentAttempt: () => {
      deps.resetCheckoutKey();
      dispatchPlacement({ type: 'RESET' });
    },
    handlePaymentSuccess: (method: PaymentMethod) => handlePaymentSuccess(runtime, placementRef.current, method),
  };
}
