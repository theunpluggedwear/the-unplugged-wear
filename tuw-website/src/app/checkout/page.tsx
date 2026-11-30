'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Header from '@storefront/components/layout/Header';
import Footer from '@storefront/components/layout/Footer';
import { PaymentSimulationPanel } from '@storefront/components/commerce';
import LivePaymentPanel from '@storefront/components/commerce/LivePaymentPanel';
import { BagPreview } from '@storefront/plugins/personalization';
import Combobox from '@storefront/components/ui/Combobox';
import { INDIA_STATES, citiesFor, stateOfCity } from '@storefront/lib/india-locations';
import ImageWithFallback from '@storefront/components/ui/ImageWithFallback';
import Listbox from '@storefront/components/ui/Listbox';
import { useStore } from '@storefront/mocks/store';
import { useSiteSettings } from '@storefront/lib/site-settings';
import { placeOrderAction } from '@/server/order-actions';
import { previewGiftCardAction } from '@/server/gift-card-actions';
import { getCheckoutQuoteAction } from '@/server/payment-actions';
import { createInvoiceCheckoutAction } from '@/server/invoice-actions';
import { usePaymentConfig } from '@storefront/lib/payment-config';
import { placementReducer, initialPlacement, type PlacementState, type PlacementEvent } from '@storefront/lib/checkout-machine';
import { useSession } from '@storefront/lib/session';
import { useAccount } from '@storefront/lib/account';
import { RETURN_WINDOW_DAYS, deliveryEstimate, variantLabelOf } from '@storefront/lib/product';
import { formatPaise, formatRupees, formatShortDate } from '@storefront/lib/format';
import { Address, CartItem, Order } from '@storefront/lib/types';
import {
  ShieldCheck,
  Truck,
  ArrowLeft,
  ArrowRight,
  ShoppingBag,
  PackageCheck,
  Minus,
  Plus,
  Trash2,
  Heart,
  RotateCcw,
  Lock,
  Tag,
} from 'lucide-react';

type CheckoutQuote = { payablePaise: number; totalPaise: number; discountPaise: number; giftCardPaise: number };

const linePaise = (item: CartItem) => item.priceMinorINR ?? item.priceINR * 100;

export default function CheckoutPage() {
  const router = useRouter();
  const {
    cart,
    bagReady,
    bagError,
    cartSubtotal,
    shippingFee,
    freeShippingThreshold,
    freeShippingRemaining,
    discountAmount,
    promoCode,
    applyPromoCode,
    removePromoCode,
    updateQuantity,
    updateCartItemVariant,
    removeFromCart,
    isInWishlist,
    toggleWishlist,
    refreshBag,
    products,
  } = useStore();
  const EXPRESS_FEE = useSiteSettings().shipping.expressFeePaise / 100;
  const previewBlockers = cart.filter((item) => Boolean(item.previewImageUrl) && !item.previewApproved && item.productKind !== 'gift_card');
  const checkoutBlocked = previewBlockers.length > 0;
  // One key per checkout attempt: a retried or double-clicked payment returns the same order.
  const [checkoutKey, setCheckoutKey] = useState(() => crypto.randomUUID());
  const [placement, setPlacement] = useState<PlacementState>(initialPlacement);
  const placementRef = useRef(placement);
  const dispatchPlacement = (event: PlacementEvent) => {
    const next = placementReducer(placementRef.current, event);
    placementRef.current = next;
    setPlacement(next);
  };
  const placing = placement.kind === 'creating';
  const placeError = placement.kind === 'retryable' || placement.kind === 'failed' ? placement.message : null;
  const retryablePayment = placement.kind === 'retryable';
  // Read on the server in checkout/layout.tsx and streamed down as a plain
  // value (CLN-NXT-006): no hydration effect, no "Loading payment options…"
  // gap, and the live-gateway / COD-sandbox branches below stay unchanged.
  const paymentConfig = usePaymentConfig();

  const { session } = useSession();
  // Saved addresses come from the real address book (TL-BE-03); guests have none.
  const { addresses, saveAddress } = useAccount();
  // New addresses typed at checkout are offered to the address book (ticked by default).
  const [saveToAccount, setSaveToAccount] = useState(true);

  // 3-step checkout flow matching Figma Node Checkout (media_1793276628297_7100bb4c.png)
  // Step 1: Your cart -> Step 2: Your details -> Step 3: Payment
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Form states for Step 2 (Your details). Guests start empty; a demo
  // sign-in fills them from the account and its default address.
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('India');
  // Signed-in shoppers can switch between saved addresses (home, work, a friend's place...).
  const [chosenAddressId, setChosenAddressId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Refs (not state) so a late address hydration or an account switch cannot be
  // skipped by a stale one-shot flag, and no extra render is needed (WEB-005).
  const prefillSignatureRef = useRef('');
  const prefillEmailRef = useRef<string | null>(null);

  useEffect(() => {
    const sessionEmail = session?.email ?? '';
    const saved = addresses.find((a) => a.isDefault) || addresses[0];
    const signature = `${sessionEmail}::${saved?.id ?? 'none'}`;
    if (signature === prefillSignatureRef.current) return;
    prefillSignatureRef.current = signature;

    // A different account (or sign-out) means the previous shopper's details
    // must not bleed into this checkout attempt.
    if (prefillEmailRef.current !== sessionEmail) {
      prefillEmailRef.current = sessionEmail;
      setFirstName(''); setLastName(''); setEmail(sessionEmail);
      setPhone(''); setAddressLine1(''); setAddressLine2('');
      setCity(''); setState(''); setPostalCode('');
      setChosenAddressId(null);
    }

    const [first = '', ...rest] = (session?.name ?? '').split(' ');
    setFirstName((current) => current || first);
    setLastName((current) => current || rest.join(' '));
    setEmail((current) => current || sessionEmail);

    // Re-apply whenever the default address changes / arrives, so a late
    // address hydration is never skipped and an account switch self-corrects.
    if (saved) {
      setPhone(saved.phone);
      setAddressLine1(saved.addressLine1);
      setAddressLine2(saved.addressLine2 ?? '');
      setCity(saved.city);
      setState(saved.state);
      setPostalCode(saved.postalCode);
      setChosenAddressId(saved.id);
    }
  }, [session, addresses]);

  const applySavedAddress = (saved: (typeof addresses)[number]) => {
    setErrors({});
    const [first = '', ...rest] = saved.fullName.split(' ');
    setFirstName(first);
    setLastName(rest.join(' '));
    setPhone(saved.phone);
    setAddressLine1(saved.addressLine1);
    setAddressLine2(saved.addressLine2 ?? '');
    setCity(saved.city);
    setState(saved.state);
    setPostalCode(saved.postalCode);
    setChosenAddressId(saved.id);
  };

  const [summaryPin, setSummaryPin] = useState('');
  const [deliverySpeed, setDeliverySpeed] = useState<'standard' | 'express'>('standard');
  // Express replaces the standard fee rather than adding to it.
  const deliveryFee = deliverySpeed === 'express' ? EXPRESS_FEE : shippingFee;
  const total = cartSubtotal - discountAmount + deliveryFee;
  const [promoInput, setPromoInput] = useState('');
  const [promoMessage, setPromoMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [giftCardInput, setGiftCardInput] = useState('');
  const [giftCard, setGiftCard] = useState<{ code: string; last4: string; appliedPaise: number; balancePaise: number } | null>(null);
  const [giftCardMessage, setGiftCardMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const giftCardApplied = giftCard ? giftCard.appliedPaise / 100 : 0;
  const payableTotal = Math.max(0, total - giftCardApplied);
  const [serverQuote, setServerQuote] = useState<CheckoutQuote | null>(null);
  // While the quote is being recalculated, fall back to locally computed totals
  // instead of leaving the previous attempt's stale payable amount on screen (WEB-007).
  const displayPayable = (serverQuote?.payablePaise ?? Math.round(payableTotal * 100)) / 100;
  // Prefer the server's recomputed gift-card cap so the summary line cannot
  // disagree with what will actually be charged after cart/delivery changes (WEB-024).
  const displayedGiftCard = serverQuote ? serverQuote.giftCardPaise / 100 : giftCardApplied;

  useEffect(() => {
    let active = true;
    // Clear the previous quote immediately; a stale total must never linger
    // while inputs are changing and the new quote is in flight (WEB-007).
    setServerQuote(null);
    getCheckoutQuoteAction({
      // The quote schema accepts card/upi only; both are priced identically
      // (no COD fee), so this display quote is method-independent.
      checkoutKey, discountCode: promoCode || undefined, giftCardCode: giftCard?.code,
      speed: deliverySpeed, method: 'card',
    }).then((r) => { if (active && r.ok) setServerQuote(r.data); });
    return () => { active = false; };
  }, [checkoutKey, promoCode, giftCard?.code, deliverySpeed, cartSubtotal]);

  const validateDetails = () => {
    const errs: Record<string, string> = {};
    if (!email.trim() || !email.includes('@')) errs.email = 'Valid email is required';
    if (!phone.trim()) errs.phone = 'Phone number is required';
    if (!firstName.trim()) errs.firstName = 'First name is required';
    if (!lastName.trim()) errs.lastName = 'Last name is required';
    if (!addressLine1.trim()) errs.addressLine1 = 'Street address is required';
    if (!city.trim()) errs.city = 'City is required';
    if (!postalCode.trim()) errs.postalCode = 'Postal PIN code is required';
    setErrors(errs);
    const firstInvalid = Object.keys(errs)[0];
    if (firstInvalid) {
      document.getElementById(`checkout-${firstInvalid}`)?.focus();
    }
    return Object.keys(errs).length === 0;
  };

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoInput.trim()) return;
    const ok = await applyPromoCode(promoInput.trim());
    if (ok) {
      setPromoMessage({ type: 'success', text: 'Code applied.' });
      setPromoInput('');
    } else {
      setPromoMessage({ type: 'error', text: 'That code was not applied. Check it and try again.' });
    }
  };

  // Single removal path so the success message can never outlive the promo (WEB-006).
  const removePromo = () => {
    removePromoCode();
    setPromoMessage(null);
  };

  const handleApplyGiftCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!giftCardInput.trim()) return;
    const maxPaise = Math.round((cartSubtotal - discountAmount + deliveryFee) * 100);
    if (maxPaise <= 0) {
      setGiftCardMessage({ type: 'error', text: 'Add an item to your bag before applying a gift card.' });
      return;
    }
    const result = await previewGiftCardAction({ code: giftCardInput.trim(), maxPaise });
    if (!result.ok) {
      setGiftCardMessage({ type: 'error', text: result.error.message });
      return;
    }
    if (!result.data) {
      setGiftCardMessage({ type: 'error', text: 'We could not find that gift card.' });
      return;
    }
    setGiftCard({ code: giftCardInput.trim(), last4: result.data.last4, appliedPaise: result.data.appliedPaise, balancePaise: result.data.balancePaise });
    setGiftCardMessage({ type: 'success', text: `Card ending ${result.data.last4} will cover ${formatRupees(result.data.appliedPaise / 100)} of this order.` });
    setGiftCardInput('');
  };

  const handleProceedToDetails = () => {
    if (placing || checkoutBlocked) return;
    if (cart.length > 0) setStep(2);
  };

  const handleProceedToPayment = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (placing || checkoutBlocked) return;
    if (validateDetails()) {
      setStep(3);
    }
  };

  const isNewAddress = Boolean(session) && addressLine1.trim() !== '' && !addresses.some(
    (a) => a.addressLine1.trim().toLowerCase() === addressLine1.trim().toLowerCase() && a.postalCode.trim() === postalCode.trim(),
  );

  // Best effort: the order never waits on, or fails because of, the address book.
  const saveCheckoutAddress = () => {
    if (!isNewAddress || !saveToAccount) return;
    void saveAddress({
      id: '', fullName: `${firstName} ${lastName}`.trim(), phone, addressLine1, addressLine2, city, state, postalCode,
      country: 'IN', isDefault: addresses.length === 0,
    }).catch(() => undefined);
  };

  const handlePaymentSuccess = async (paymentMethod: 'UPI' | 'Card' | 'COD (Demo)') => {
    if (checkoutBlocked) return;
    if (placementRef.current.kind === 'creating' || placementRef.current.kind === 'awaiting_gateway') return;
    dispatchPlacement({ type: 'START' });
    try {
      const method = paymentMethod === 'Card' ? 'card' : paymentMethod === 'UPI' ? 'upi' : 'cod';
      const orderInput = {
        checkoutKey,
        email: email.trim() || undefined,
        shippingAddress: {
          fullName: `${firstName} ${lastName}`.trim(),
          line1: addressLine1, line2: addressLine2 || undefined, city, state,
          postalCode, country: 'India' as const, phone,
        },
        speed: deliverySpeed,
        method,
        discountCode: promoCode || undefined,
        giftCardCode: giftCard?.code,
      };

      if (paymentConfig?.available && method !== 'cod') {
        const invoice = await createInvoiceCheckoutAction(orderInput);
        if (!invoice.ok) throw new Error(invoice.error.message);
        if (invoice.data.retryable || !invoice.data.invoiceUrl) {
          dispatchPlacement({ type: 'RETRYABLE', message: 'The previous payment attempt could not be created. Start a new attempt.' });
          return;
        }
        // Keep the order/receipt in the URL so a customer who returns can open
        // the streaming success page even if the hosted provider has no return URL.
        saveCheckoutAddress();
        sessionStorage.setItem('tuw_last_checkout', JSON.stringify({
          orderNumber: invoice.data.orderNumber,
          receipt: invoice.data.receipt,
        }));
        dispatchPlacement({ type: 'GATEWAY', orderNumber: invoice.data.orderNumber, receipt: invoice.data.receipt });
        window.location.assign(invoice.data.invoiceUrl);
        return;
      }

      const result = await placeOrderAction(orderInput);
      if (result.ok) saveCheckoutAddress();
      if (!result.ok) {
        dispatchPlacement({ type: 'FAIL', message: result.error.details[0]?.message && result.error.code === 'VALIDATION_FAILED' ? `${result.error.message} ${result.error.details[0].message}` : result.error.message });
        return;
      }
      removePromo();
      setGiftCard(null);
      setGiftCardMessage(null);
      dispatchPlacement({ type: 'PLACED' });
      router.push(`/checkout/success?order=${encodeURIComponent(result.data.orderNumber)}&t=${encodeURIComponent(result.data.receipt)}`);
      setTimeout(() => void refreshBag(), 500);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Payment could not be completed.';
      // Provider details are logged server-side; shoppers get a clear retry path.
      if (/Razorpay|invoice|provider/i.test(message)) {
        dispatchPlacement({ type: 'RETRYABLE', message: 'We could not start the secure payment. Please try again.' });
      } else {
        dispatchPlacement({ type: 'FAIL', message });
      }
    }
  };

  // Loading/error/empty are distinct states: a failed bag read must not look empty.
  if (!bagReady && cart.length === 0) {
    return (
      <div className="min-h-screen flex flex-col bg-store-canvas">
        <Header />
        <main className="flex-1 max-w-7xl mx-auto px-4 py-24 text-center" role="status">
          <p className="text-sm text-store-muted">Loading your bag…</p>
        </main>
        <Footer />
      </div>
    );
  }

  if (bagError && cart.length === 0) {
    return (
      <div className="min-h-screen flex flex-col bg-store-canvas">
        <Header />
        <main className="flex-1 max-w-7xl mx-auto px-4 py-24 text-center" role="alert">
          <h1 className="tuw-h1 text-store-charcoal">We couldn’t load your bag</h1>
          <p className="text-sm text-store-muted mt-2">{bagError}</p>
          <div className="mt-6">
            <button
              type="button"
              onClick={() => void refreshBag()}
              className="inline-flex items-center justify-center px-6 py-3 rounded-full bg-store-action-primary text-white text-xs font-semibold uppercase tracking-wider hover:bg-store-action-hover transition-colors shadow-sm"
            >
              Try again
            </button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // Empty cart fallback
  if (cart.length === 0) {
    return (
      <div className="min-h-screen flex flex-col bg-store-canvas">
        <Header />
        <main className="flex-1 max-w-7xl mx-auto px-4 py-24 text-center">
          <div className="w-16 h-16 rounded-full bg-store-cream flex items-center justify-center text-store-muted mx-auto mb-4">
            <ShoppingBag size={28} />
          </div>
          <h1 className="tuw-h1 text-store-charcoal">Your Bag is Empty</h1>
          <p className="text-sm text-store-muted mt-2">
            Please add items to your shopping bag before proceeding to checkout.
          </p>
          <div className="mt-6">
            <Link
              href="/shop"
              className="inline-flex items-center justify-center px-6 py-3 rounded-full bg-store-action-primary text-white text-xs font-semibold uppercase tracking-wider hover:bg-store-action-hover transition-colors shadow-sm"
            >
              Browse Collection
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-store-canvas">
      <Header />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 w-full">
        {paymentConfig?.available ? (
          <div role="note" className="mb-6 rounded-xl border border-store-gold/40 bg-store-cream px-4 py-3 text-sm text-store-text-primary">
            {paymentConfig.testMode ? 'Razorpay test mode — no real money will be collected.' : 'Secure payment by Razorpay.'}
          </div>
        ) : paymentConfig ? (
          <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            Online payments are not available right now. Please try again later or contact support.
          </div>
        ) : null}

        {bagError && (
          <div role="alert" className="mb-6 rounded-xl border border-store-border bg-store-cream px-4 py-3 text-sm text-store-text-primary">
            We could not refresh your bag: {bagError}
            <button type="button" onClick={() => void refreshBag()} className="ml-2 underline underline-offset-4 hover:text-store-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-gold">
              Try again
            </button>
          </div>
        )}

        {checkoutBlocked && (
          <div role="alert" className="mb-6 rounded-xl border border-store-gold/50 bg-store-cream px-4 py-3 text-sm text-store-text-primary">
            <p className="font-medium">Approve each print preview before you continue.</p>
            <ul className="mt-2 list-disc pl-5 text-store-text-secondary">
              {previewBlockers.map((item) => (
                <li key={item.id}>{item.title} — preview not approved yet. Use “Approve preview” on the item below.</li>
              ))}
            </ul>
          </div>
        )}

        {/* ======================================================== */}
        {/* TOP ROW: Header Title (L) + Floating 3-Step Indicator (R)*/}
        {/* Byte-identical to Figma media_1793276765072_2f83cc78.png */}
        {/* ======================================================== */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="tuw-h1 text-store-charcoal">
              {step === 1 && `Your cart`}
              {step === 2 && `Your details`}
              {step === 3 && `Payment`}
            </h1>
          </div>

          {/* Floating Naked 3-Step Indicator directly on canvas (Figma media_1793276765072_2f83cc78.png) */}
          <div className="flex items-center self-start sm:self-auto py-1">
            {/* Step 1: Cart */}
            <button
              type="button"
              onClick={() => { if (placing) return; setStep(1); }}
              className="flex items-center cursor-pointer group"
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs transition-all ${
                  step === 1
                    ? 'bg-store-action-primary text-white font-semibold shadow-xs'
                    : step > 1
                    ? 'bg-store-checkout-gold text-store-charcoal font-bold'
                    : 'border border-store-secondary-mint/70 text-store-primary-teal font-normal bg-transparent'
                }`}
              >
                {step > 1 ? '✓' : '1'}
              </span>
              <span
                className={`text-xs ml-2 tracking-wide transition-colors ${
                  step === 1
                    ? 'font-bold text-store-action-primary'
                    : 'font-normal text-store-text-secondary group-hover:text-store-action-primary'
                }`}
              >
                Cart
              </span>
            </button>

            {/* Connecting Hairline Line 1 */}
            <span className="w-6 sm:w-10 h-px bg-store-card-border mx-2.5 sm:mx-3.5" />

            {/* Step 2: Details */}
            <button
              type="button"
              onClick={() => {
                if (placing || checkoutBlocked) return;
                if (cart.length > 0) setStep(2);
              }}
              disabled={checkoutBlocked}
              className="flex items-center cursor-pointer group disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs transition-all ${
                  step === 2
                    ? 'bg-store-action-primary text-white font-semibold shadow-xs'
                    : step > 2
                    ? 'bg-store-checkout-gold text-store-charcoal font-bold'
                    : 'border border-store-secondary-mint/70 text-store-primary-teal font-normal bg-transparent'
                }`}
              >
                {step > 2 ? '✓' : '2'}
              </span>
              <span
                className={`text-xs ml-2 tracking-wide transition-colors ${
                  step === 2
                    ? 'font-bold text-store-action-primary'
                    : 'font-normal text-store-text-secondary group-hover:text-store-action-primary'
                }`}
              >
                Details
              </span>
            </button>

            {/* Connecting Hairline Line 2 */}
            <span className="w-6 sm:w-10 h-px bg-store-card-border mx-2.5 sm:mx-3.5" />

            {/* Step 3: Payment */}
            <button
              type="button"
              onClick={() => {
                if (placing || checkoutBlocked) return;
                // Payment may only be entered from the Details step; from Cart
                // the fields are unmounted, so validating them is a no-op (WEB-001).
                if (step !== 2) return;
                if (validateDetails()) setStep(3);
              }}
              disabled={checkoutBlocked}
              className="flex items-center cursor-pointer group disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs transition-all ${
                  step === 3
                    ? 'bg-store-action-primary text-white font-semibold shadow-xs'
                    : 'border border-store-secondary-mint/70 text-store-primary-teal font-normal bg-transparent'
                }`}
              >
                3
              </span>
              <span
                className={`text-xs ml-2 tracking-wide transition-colors ${
                  step === 3
                    ? 'font-bold text-store-action-primary'
                    : 'font-normal text-store-text-secondary group-hover:text-store-action-primary'
                }`}
              >
                Payment
              </span>
            </button>
          </div>
        </div>

        {/* 2-Column Responsive Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* ======================================================== */}
          {/* LEFT COLUMN: Main Flow Content (8 cols)                  */}
          {/* ======================================================== */}
          <div className="lg:col-span-8 bg-white rounded-3xl border border-store-card-border p-6 sm:p-8 shadow-xs">
            {/* STEP 1: YOUR CART (Figma Screen 1) */}
            {step === 1 && (
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-store-card-border pb-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-store-muted">
                    Shopping Bag Items ({cart.reduce((sum, item) => sum + item.quantity, 0)})
                  </span>
                  <Link
                    href="/shop"
                    className="text-xs uppercase tracking-wider text-store-muted hover:text-store-charcoal transition-colors font-medium"
                  >
                    Continue shopping
                  </Link>
                </div>

                {/* Cart Items List matching Figma Screen 1 */}
                <div className="space-y-4">
                  {cart.map((item) => {
                    const product = products.find((p) => p.id === item.productId);
                    const href = product ? `/products/${product.slug}` : '/shop';
                    const variantLabel = product ? variantLabelOf(product) : 'Size';
                    const changeColour = (name: string) => {
                      const next = product?.colors.find((c) => c.name === name);
                      const photo = product?.images.find((img) => img.color === next?.value)?.url;
                      updateCartItemVariant(item.id, { color: name, ...(photo ? { image: photo } : {}) });
                    };
                    return (
                      <div
                        key={item.id}
                        className="p-4 border border-store-card-border bg-store-canvas/40 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                      >
                        <div className="flex items-start gap-4 sm:gap-5 min-w-0">
                          <Link
                            href={href}
                            className="w-24 h-32 sm:w-28 sm:h-36 overflow-hidden bg-store-cream shrink-0 border border-store-card-border/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-gold"
                          >
                            <ImageWithFallback
                              src={item.image}
                              alt={item.title}
                              className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                            />
                          </Link>
                          <div className="space-y-2.5 min-w-0">
                            <h3 className="text-base font-medium text-store-charcoal leading-snug">
                              <Link href={href} className="hover:underline underline-offset-4 decoration-store-gold">
                                {item.title}
                              </Link>
                            </h3>
                            <p className="text-xs text-store-text-secondary">
                              ₹{item.priceINR.toLocaleString('en-IN')} each · printed for you in 2–3 days
                              {product?.priceIsDraft ? ' · draft price, to be confirmed' : ''}
                            </p>
                            <BagPreview item={item} />
                            {item.previewImageUrl && !item.previewApproved && item.productKind !== 'gift_card' ? (
                              <p className="text-xs text-store-terracotta">Preview approval is required before checkout.</p>
                            ) : null}

                            {/* Colour and size can be changed right here */}
                            <div className="flex flex-wrap items-center gap-2">
                              <Listbox
                                label={`Colour for ${item.title}`}
                                value={item.color}
                                onChange={changeColour}
                                options={(product?.colors.length ? product.colors : [{ name: item.color, value: item.color, hex: '#D9D4C7' }]).map((c) => ({
                                  value: c.name,
                                  label: c.name,
                                  swatch: c.hex,
                                }))}
                              />
                              <Listbox
                                label={variantLabel}
                                showLabel
                                value={item.size}
                                onChange={(size) => updateCartItemVariant(item.id, { size })}
                                options={(product?.sizes.length ? product.sizes : [{ size: item.size, inStock: true, stockCount: 1 }]).map((sz) => ({
                                  value: sz.size,
                                  label: sz.size,
                                  disabled: !sz.inStock,
                                  note: sz.inStock ? undefined : 'Sold out',
                                }))}
                              />

                              <div className="inline-flex items-center h-8 border border-store-card-border bg-store-surface text-xs text-store-charcoal" role="group" aria-label={`Quantity of ${item.title}`}>
                                <button
                                  type="button"
                                  aria-label="Decrease quantity"
                                  onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                  className="w-8 h-full flex items-center justify-center text-store-text-secondary hover:text-store-charcoal cursor-pointer"
                                >
                                  <Minus size={12} />
                                </button>
                                <span className="w-6 text-center font-medium tuw-tabular-nums">{item.quantity}</span>
                                <button
                                  type="button"
                                  aria-label="Increase quantity"
                                  onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        disabled={item.maxQty !== undefined && item.quantity >= item.maxQty}
                        title={item.maxQty !== undefined && item.quantity >= item.maxQty ? 'No more available' : undefined}
                                  className="w-8 h-full flex items-center justify-center text-store-text-secondary hover:text-store-charcoal cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  <Plus size={12} />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:flex-col sm:items-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-store-card-border/60">
                          <span className="text-base font-medium text-store-charcoal tuw-tabular-nums">
                            ₹{(item.priceINR * item.quantity).toLocaleString('en-IN')}
                          </span>
                          <div className="flex items-center gap-4 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                if (!isInWishlist(item.productId)) toggleWishlist(item.productId);
                                removeFromCart(item.id);
                              }}
                              className="inline-flex items-center gap-1 text-store-charcoal hover:underline underline-offset-4 cursor-pointer"
                            >
                              <Heart size={12} aria-hidden="true" />
                              Move to wishlist
                            </button>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.id)}
                              className="inline-flex items-center gap-1 text-store-charcoal hover:underline underline-offset-4 cursor-pointer"
                            >
                              <Trash2 size={12} aria-hidden="true" />
                              Remove
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom Navigation */}
                <div className="pt-4 flex items-center justify-between border-t border-store-card-border">
                  <Link
                    href="/shop"
                    className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-store-muted hover:text-store-charcoal transition-colors"
                  >
                    <ArrowLeft size={14} />
                    <span>Back to shop</span>
                  </Link>

                  <button
                    type="button"
                    onClick={handleProceedToDetails}
                    disabled={checkoutBlocked}
                    title={checkoutBlocked ? 'Approve the pending print previews first' : undefined}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-store-checkout-gold hover:bg-store-checkout-gold-hover text-store-charcoal font-bold text-xs uppercase tracking-wider transition-all shadow-md active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span>Proceed to details</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: YOUR DETAILS (Figma Screen 2) */}
            {step === 2 && (
              <form onSubmit={handleProceedToPayment} noValidate className="space-y-6">
                <div className="border-b border-store-card-border pb-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-store-muted">
                    Delivery Address & Speed
                  </span>
                </div>

                {/* Signed-in state: details come from the demo account */}
                <p className="text-sm text-store-text-secondary">
                  {session ? (
                    <>Signed in as <span className="font-medium text-store-text-primary">{session.email}</span>. Your saved address is filled in below.</>
                  ) : (
                    <>
                      Checking out as a guest.{' '}
                      <Link href="/login?next=/checkout" className="font-medium text-store-text-primary underline underline-offset-4">
                        Log in
                      </Link>{' '}
                      to use your saved address.
                    </>
                  )}
                </p>

                {/* Section 1: Contact */}
                <div className="space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-store-charcoal">
                    1. Contact Information
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="checkout-email" className="text-xs font-medium text-store-charcoal block mb-1.5">
                        Email Address (for order tracking)
                      </label>
                      <input
                        id="checkout-email"
                        aria-invalid={errors.email ? true : undefined}
                        aria-describedby={errors.email ? 'checkout-email-error' : undefined}
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="asha.rao@example.com"
                        className="w-full px-4 py-3 rounded-xl border border-store-input-border bg-store-input-bg text-store-text-primary text-sm focus:border-store-input-focus outline-hidden transition-colors"
                        required
                      />
                      {errors.email && (
                        <p id="checkout-email-error" className="text-2xs text-store-terracotta mt-1">{errors.email}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="checkout-phone" className="text-xs font-medium text-store-charcoal block mb-1.5">
                        Contact Phone (for delivery courier)
                      </label>
                      <input
                        id="checkout-phone"
                        aria-invalid={errors.phone ? true : undefined}
                        aria-describedby={errors.phone ? 'checkout-phone-error' : undefined}
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98450 12345"
                        className="w-full px-4 py-3 rounded-xl border border-store-input-border bg-store-input-bg text-store-text-primary text-sm focus:border-store-input-focus outline-hidden transition-colors"
                        required
                      />
                      {errors.phone && (
                        <p id="checkout-phone-error" className="text-2xs text-store-terracotta mt-1">{errors.phone}</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Section 2: Shipping Address */}
                <div className="space-y-4 pt-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-store-charcoal">
                    2. Shipping Address
                  </h3>
                  {session && addresses.length > 0 && (
                    <div role="group" aria-label="Saved addresses" className="flex flex-wrap gap-2">
                      {addresses.map((saved) => {
                        const isChosen = chosenAddressId ? chosenAddressId === saved.id : Boolean(saved.isDefault);
                        return (
                          <button
                            key={saved.id}
                            type="button"
                            aria-pressed={isChosen}
                            onClick={() => applySavedAddress(saved)}
                            className={`px-4 py-2 rounded-full text-xs text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-gold ${
                              isChosen
                                ? 'bg-store-charcoal text-white'
                                : 'border border-store-border text-store-text-secondary hover:border-store-charcoal hover:text-store-charcoal'
                            }`}
                          >
                            <span className="font-medium">{saved.label || 'Address'}</span>
                            <span className="opacity-75"> · {saved.city}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="checkout-firstName" className="text-xs font-medium text-store-charcoal block mb-1.5">
                        First Name
                      </label>
                      <input
                        id="checkout-firstName"
                        aria-invalid={errors.firstName ? true : undefined}
                        aria-describedby={errors.firstName ? 'checkout-firstName-error' : undefined}
                        type="text"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="Asha"
                        className="w-full px-4 py-3 rounded-xl border border-store-input-border bg-store-input-bg text-store-text-primary text-sm focus:border-store-input-focus outline-hidden transition-colors"
                        required
                      />
                      {errors.firstName && (
                        <p id="checkout-firstName-error" className="text-2xs text-store-terracotta mt-1">{errors.firstName}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="checkout-lastName" className="text-xs font-medium text-store-charcoal block mb-1.5">
                        Last Name
                      </label>
                      <input
                        id="checkout-lastName"
                        aria-invalid={errors.lastName ? true : undefined}
                        aria-describedby={errors.lastName ? 'checkout-lastName-error' : undefined}
                        type="text"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Rao"
                        className="w-full px-4 py-3 rounded-xl border border-store-input-border bg-store-input-bg text-store-text-primary text-sm focus:border-store-input-focus outline-hidden transition-colors"
                        required
                      />
                      {errors.lastName && (
                        <p id="checkout-lastName-error" className="text-2xs text-store-terracotta mt-1">{errors.lastName}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="checkout-addressLine1" className="text-xs font-medium text-store-charcoal block mb-1.5">
                      Street Address / Flat / Building
                    </label>
                    <input
                      id="checkout-addressLine1"
                      aria-invalid={errors.addressLine1 ? true : undefined}
                      aria-describedby={errors.addressLine1 ? 'checkout-addressLine1-error' : undefined}
                      type="text"
                      value={addressLine1}
                      onChange={(e) => setAddressLine1(e.target.value)}
                      placeholder="12, 100 Feet Road"
                      className="w-full px-4 py-3 rounded-xl border border-store-input-border bg-store-input-bg text-store-text-primary text-sm focus:border-store-input-focus outline-hidden transition-colors"
                      required
                    />
                    {errors.addressLine1 && (
                      <p id="checkout-addressLine1-error" className="text-2xs text-store-terracotta mt-1">{errors.addressLine1}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="checkout-addressLine2" className="text-xs font-medium text-store-charcoal block mb-1.5">
                      Apartment, Suite, Unit, Landmark (Optional)
                    </label>
                    <input
                      id="checkout-addressLine2"
                      type="text"
                      value={addressLine2}
                      onChange={(e) => setAddressLine2(e.target.value)}
                      placeholder="HAL 2nd Stage, Indiranagar"
                      className="w-full px-4 py-3 rounded-xl border border-store-input-border bg-store-input-bg text-store-text-primary text-sm focus:border-store-input-focus outline-hidden transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {/* State first: the city list follows it. Any town can be typed. */}
                    <Combobox
                      id="checkout-state"
                      label="State"
                      value={state}
                      options={INDIA_STATES}
                      onChange={(next) => {
                        setState(next);
                        if (city && !citiesFor(next).some((c) => c.toLowerCase() === city.toLowerCase())) setCity('');
                      }}
                      placeholder="Choose state"
                      emptyText="No state matches"
                      inputClassName="px-4 py-3 rounded-xl border border-store-input-border bg-store-input-bg text-store-text-primary text-sm focus:border-store-input-focus outline-hidden transition-colors"
                      required
                    />
                    <Combobox
                      id="checkout-city"
                      label="City"
                      value={city}
                      options={citiesFor(state)}
                      onChange={(next) => {
                        setCity(next);
                        if (!state) {
                          const found = stateOfCity(next);
                          if (found) setState(found);
                        }
                      }}
                      placeholder={state ? 'Choose or type city' : 'Choose state first, or type'}
                      allowCustom
                      error={errors.city}
                      inputClassName="px-4 py-3 rounded-xl border border-store-input-border bg-store-input-bg text-store-text-primary text-sm focus:border-store-input-focus outline-hidden transition-colors"
                      required
                    />
                    <div>
                      <label htmlFor="checkout-postalCode" className="text-xs font-medium text-store-charcoal block mb-1.5">
                        PIN / Postal Code
                      </label>
                      <input
                        id="checkout-postalCode"
                        aria-invalid={errors.postalCode ? true : undefined}
                        aria-describedby={errors.postalCode ? 'checkout-postalCode-error' : undefined}
                        type="text"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        placeholder="560038"
                        className="w-full px-4 py-3 rounded-xl border border-store-input-border bg-store-input-bg text-store-text-primary text-sm focus:border-store-input-focus outline-hidden transition-colors"
                        required
                      />
                      {errors.postalCode && (
                        <p id="checkout-postalCode-error" className="text-2xs text-store-terracotta mt-1">{errors.postalCode}</p>
                      )}
                    </div>
                  </div>
                  {isNewAddress && (
                    <label className="flex items-center gap-2.5 text-sm text-store-text-secondary cursor-pointer">
                      <input
                        type="checkbox"
                        checked={saveToAccount}
                        onChange={(e) => setSaveToAccount(e.target.checked)}
                        className="w-4 h-4 accent-store-charcoal"
                      />
                      Save this address to my account
                    </label>
                  )}
                </div>

                {/* Section 3: Delivery Method */}
                <div className="space-y-4 pt-2">
                  <h3 id="checkout-delivery-heading" className="text-xs font-bold uppercase tracking-wider text-store-charcoal">
                    3. Delivery Speed
                  </h3>
                  <div role="radiogroup" aria-labelledby="checkout-delivery-heading" className="space-y-3">
                    <label
                      className={`flex items-start justify-between p-4 rounded-xl border cursor-pointer transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-store-gold ${
                        deliverySpeed === 'standard'
                          ? 'border-store-charcoal bg-store-cream/60 ring-1 ring-store-charcoal'
                          : 'border-store-card-border bg-white hover:border-store-charcoal'
                      }`}
                    >
                      <input
                        type="radio"
                        name="delivery-speed"
                        value="standard"
                        checked={deliverySpeed === 'standard'}
                        onChange={() => setDeliverySpeed('standard')}
                        className="sr-only"
                      />
                      <div className="flex gap-3">
                        <Truck size={20} className="text-store-charcoal mt-0.5 shrink-0" />
                        <div>
                          <div className="text-sm font-bold text-store-charcoal">
                            Delhivery Surface
                          </div>
                          <p className="text-xs text-store-muted mt-0.5">
                            Standard 3-5 business days after atelier printing & QC.
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-bold text-store-charcoal">
                        {shippingFee === 0 ? 'FREE' : formatRupees(shippingFee)}
                      </span>
                    </label>

                    <label
                      className={`flex items-start justify-between p-4 rounded-xl border cursor-pointer transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-store-gold ${
                        deliverySpeed === 'express'
                          ? 'border-store-charcoal bg-store-cream/60 ring-1 ring-store-charcoal'
                          : 'border-store-card-border bg-white hover:border-store-charcoal'
                      }`}
                    >
                      <input
                        type="radio"
                        name="delivery-speed"
                        value="express"
                        checked={deliverySpeed === 'express'}
                        onChange={() => setDeliverySpeed('express')}
                        className="sr-only"
                      />
                      <div className="flex gap-3">
                        <PackageCheck size={20} className="text-store-action-primary mt-0.5 shrink-0" />
                        <div>
                          <div className="text-sm font-bold text-store-charcoal">
                            BlueDart Air Priority Express
                          </div>
                          <p className="text-xs text-store-muted mt-0.5">
                            Expedited 1-2 business days domestic air cargo.
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-bold text-store-charcoal">{formatRupees(EXPRESS_FEE)}</span>
                    </label>
                  </div>
                </div>

                {/* Bottom Navigation */}
                <div className="pt-4 flex items-center justify-between border-t border-store-card-border">
                  <button
                    type="button"
                    onClick={() => { if (placing) return; setStep(1); }}
                    className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-store-muted hover:text-store-charcoal transition-colors cursor-pointer"
                  >
                    <ArrowLeft size={14} />
                    <span>Back to cart</span>
                  </button>

                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-store-checkout-gold hover:bg-store-checkout-gold-hover text-store-charcoal font-bold text-xs uppercase tracking-wider transition-all shadow-md active:scale-95 cursor-pointer"
                  >
                    <span>Proceed to payment</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </form>
            )}

            {/* STEP 3: PAYMENT (Figma Screens 3, 4, 5) */}
            {step === 3 && (
              <div className="space-y-6">
                <div className="border-b border-store-card-border pb-4">
                  <span className="text-xs font-bold uppercase tracking-wider text-store-muted">
                    {paymentConfig?.available ? 'Secure Payment' : 'Payment Authorization Sandbox'}
                  </span>
                </div>

                {placeError && (
                  <div role="alert" className="p-4 border border-red-200 bg-red-50 text-sm text-red-800">
                    {placeError}
                    {retryablePayment && (
                      <button
                        type="button"
                        onClick={() => {
                          setCheckoutKey(crypto.randomUUID());
                          dispatchPlacement({ type: 'RESET' });
                        }}
                        className="mt-3 inline-flex items-center justify-center px-4 py-2 rounded-full border border-red-800 text-xs font-semibold uppercase tracking-wider hover:bg-red-100 cursor-pointer"
                      >
                        Start new payment attempt
                      </button>
                    )}
                  </div>
                )}
                {placing && (
                  <p role="status" className="text-sm text-store-text-secondary">Placing your order…</p>
                )}

                {!paymentConfig ? (
                  <p role="status" className="text-sm text-store-text-secondary">Loading payment options…</p>
                ) : paymentConfig.available ? (
                  <LivePaymentPanel
                    totalAmount={displayPayable}
                    placing={placing}
                    onPay={handlePaymentSuccess}
                    onCancel={() => { if (placing) return; setStep(2); }}
                  />
                ) : (
                  // No live gateway: still offer a way to place a COD/demo order
                  // instead of a dead-end error (WEB-002).
                  <PaymentSimulationPanel
                    totalAmount={displayPayable}
                    onPaymentSuccess={handlePaymentSuccess}
                    onPaymentFail={(reason) => dispatchPlacement({ type: 'FAIL', message: reason })}
                    onCancel={() => { if (placing) return; setStep(2); }}
                  />
                )}
              </div>
            )}
          </div>

          {/* ======================================================== */}
          {/* RIGHT COLUMN: Figma Dark Teal Sticky Order Summary Card  */}
          {/* Byte-identical to Figma media_1793276684365_5c63b95e.png */}
          {/* ======================================================== */}
          <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-8">
            <div className="rounded-3xl bg-store-checkout-teal text-white p-6 sm:p-7 shadow-xl space-y-5 relative overflow-hidden">
              {/* Subtle Ambient Background Wash */}
              <div className="absolute -right-16 -bottom-16 w-48 h-48 rounded-full bg-white/5 blur-2xl pointer-events-none" />

              <h2 className="text-xl font-heading font-medium tracking-wide text-white border-b border-white/15 pb-4">
                Order summary
              </h2>

              {/* Order Totals Line Items at Top */}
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
                {giftCard && (
                  <div className="flex justify-between text-emerald-300 font-medium">
                    <span>Gift card (••••{giftCard.last4})</span>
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

              {/* Step 2 & 3: Miniature Purchased Items Preview */}
              {step !== 1 && (
                <div className="pt-3 border-t border-white/10 space-y-3 max-h-80 overflow-y-auto pr-1 divide-y divide-white/10">
                  {cart.map((item) => (
                    <div key={item.id} className="pt-3 first:pt-0 flex items-start justify-between gap-4 text-xs">
                      <div className="flex items-start gap-4 min-w-0">
                        {/* Rectangular 4:5 thumbnail, like the product cards. */}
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
              )}

              {/* Delivery estimate: uses the address PIN once entered, else asks for one */}
              <div className="pt-3 border-t border-white/10 text-xs text-white/80">
                {(() => {
                  const pin = postalCode.trim() || summaryPin.trim();
                  const estimate = deliveryEstimate(pin);
                  return estimate ? (
                    <p>
                      <span className="text-white font-medium">
                        Arrives by {formatShortDate(estimate.earliest)} – {formatShortDate(estimate.latest)}
                      </span>
                      <span className="block text-white/60 mt-0.5">To {pin} · demo estimate</span>
                    </p>
                  ) : (
                    <label className="flex items-center gap-2">
                      <span className="shrink-0">Delivery date for PIN</span>
                      <input
                        inputMode="numeric"
                        maxLength={6}
                        value={summaryPin}
                        onChange={(e) => setSummaryPin(e.target.value.replace(/\D/g, ''))}
                        placeholder="560038"
                        className="w-24 bg-transparent border-b border-white/30 focus:border-white/80 outline-none text-white placeholder-white/30 py-0.5 tuw-tabular-nums"
                      />
                    </label>
                  );
                })()}
              </div>

              {/* COUPON CODE Input Box matching Figma (media_1793276684365_5c63b95e.png) */}
              <form onSubmit={handleApplyPromo} className="space-y-2 pt-2">
                <label className="text-2xs uppercase tracking-widest text-white/70 font-semibold block">
                  COUPON CODE
                </label>
                <div className="flex items-center gap-2 rounded-full border border-dashed border-white/30 bg-transparent px-3 py-1.5 focus-within:border-white/70 transition-colors">
                  <Tag size={16} className="text-white/70 shrink-0 ml-1.5" />
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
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
                  <p
                    className={`text-2xs mt-1 font-medium ${
                      promoMessage.type === 'success' ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {promoMessage.text}
                  </p>
                )}
                {discountAmount > 0 && !promoMessage && (
                  <div className="flex items-center justify-between text-2xs text-emerald-300 pt-0.5 font-medium">
                    <span>Code {promoCode} applied</span>
                    <button
                      type="button"
                      onClick={removePromo}
                      className="underline text-white/70 hover:text-white transition-colors cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </form>

              {/* GIFT CARD */}
              <form onSubmit={handleApplyGiftCard} className="space-y-2 pt-2">
                <label className="text-2xs uppercase tracking-widest text-white/70 font-semibold block">
                  GIFT CARD
                </label>
                <div className="flex items-center gap-2 rounded-full border border-dashed border-white/30 bg-transparent px-3 py-1.5 focus-within:border-white/70 transition-colors">
                  <Tag size={16} className="text-white/70 shrink-0 ml-1.5" />
                  <input
                    type="text"
                    value={giftCardInput}
                    onChange={(e) => setGiftCardInput(e.target.value)}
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
                {giftCard && !giftCardMessage && (
                  <div className="flex items-center justify-between text-2xs text-emerald-300 pt-0.5 font-medium">
                    <span>Card ••••{giftCard.last4} applied</span>
                    <button
                      type="button"
                      onClick={() => { setGiftCard(null); setGiftCardMessage(null); }}
                      className="underline text-white/70 hover:text-white transition-colors cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </form>

              {/* Free Shipping Unlocked Progress Bar (media_1793276684365_5c63b95e.png) */}
              <div className="p-3.5 rounded-2xl bg-store-checkout-teal-light/40 border border-white/10 space-y-2">
                <span className="text-xs text-white font-medium block">
                  {freeShippingRemaining === 0
                    ? 'You have unlocked free shipping'
                    : `Add ${formatRupees(freeShippingRemaining)} to unlock free shipping`}
                </span>
                <div className="w-full h-1.5 rounded-full bg-black/25 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-store-checkout-gold transition-all duration-500"
                    style={{
                      width: `${Math.min(100, Math.round(((freeShippingThreshold - freeShippingRemaining) / freeShippingThreshold) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              {/* Divider & Large Bold Total matching Figma */}
              <div className="pt-4 border-t border-white/15 flex items-baseline justify-between">
                <span className="text-sm font-medium text-white/90">Total</span>
                <span className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
                  {formatRupees(displayPayable)}
                </span>
              </div>

              {/* Gold Pill CTA Button matching Figma with Right Arrow (media_1793276684365_5c63b95e.png) */}
              <div className="pt-2">
                {step === 1 && (
                  <button
                    type="button"
                    onClick={handleProceedToDetails}
                    className="w-full py-4 px-6 rounded-full bg-store-checkout-gold hover:bg-store-checkout-gold-hover text-store-charcoal font-bold text-sm tracking-wide transition-all shadow-md active:scale-98 cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span>Checkout</span>
                    <ArrowRight size={16} />
                  </button>
                )}

                {step === 2 && (
                  <button
                    type="button"
                    onClick={() => handleProceedToPayment()}
                    className="w-full py-4 px-6 rounded-full bg-store-checkout-gold hover:bg-store-checkout-gold-hover text-store-charcoal font-bold text-sm tracking-wide transition-all shadow-md active:scale-98 cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span>Proceed to payment</span>
                    <ArrowRight size={16} />
                  </button>
                )}

                {step === 3 && (
                  <div className="text-center text-2xs text-white/60 py-2">
                    Complete authorization on the left payment panel
                  </div>
                )}
              </div>
            </div>

            {/* Plain reassurance lines (no badges) */}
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
                {paymentConfig?.available
                  ? paymentConfig.testMode ? 'Razorpay test mode — no real payment' : 'Secure payment by Razorpay'
                  : 'Online payments are currently unavailable'}
              </li>
            </ul>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
