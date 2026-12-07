'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import Header from '@storefront/components/layout/Header';
import Footer from '@storefront/components/layout/Footer';
import { useStore } from '@storefront/mocks/store';
import { usePaymentConfig } from '@storefront/lib/payment-config';
import type { CartItem } from '@storefront/lib/types';
import CheckoutStepper from './CheckoutStepper';
import CartStep from './CartStep';
import AddressStep from './AddressStep';
import PaymentStep from './PaymentStep';
import OrderSummary from './OrderSummary';
import { useCheckoutAddress } from './useCheckoutAddress';
import { useCheckoutTotals } from './useCheckoutTotals';
import { usePlaceOrder } from './usePlaceOrder';

interface CheckoutBannersProps {
  paymentConfig: ReturnType<typeof usePaymentConfig>;
  bagError: string | null;
  checkoutBlocked: boolean;
  previewBlockers: CartItem[];
  onRetryBag: () => void;
}

function CheckoutBanners({ paymentConfig, bagError, checkoutBlocked, previewBlockers, onRetryBag }: CheckoutBannersProps) {
  return (
    <>
      {paymentConfig.available ? (
        <div role="note" className="mb-6 rounded-xl border border-store-gold/40 bg-store-cream px-4 py-3 text-sm text-store-text-primary">
          {paymentConfig.testMode ? 'Razorpay test mode — no real money will be collected.' : 'Secure payment by Razorpay.'}
        </div>
      ) : (
        <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Online payments are not available right now. Please try again later or contact support.
        </div>
      )}

      {bagError && (
        <div role="alert" className="mb-6 rounded-xl border border-store-border bg-store-cream px-4 py-3 text-sm text-store-text-primary">
          We could not refresh your bag: {bagError}
          <button type="button" onClick={onRetryBag} className="ml-2 underline underline-offset-4 hover:text-store-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-gold">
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
    </>
  );
}

function BagLoadingScreen() {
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

function BagErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="min-h-screen flex flex-col bg-store-canvas">
      <Header />
      <main className="flex-1 max-w-7xl mx-auto px-4 py-24 text-center" role="alert">
        <h1 className="tuw-h1 text-store-charcoal">We couldn’t load your bag</h1>
        <p className="text-sm text-store-muted mt-2">{message}</p>
        <div className="mt-6">
          <button
            type="button"
            onClick={onRetry}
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

function EmptyBagScreen() {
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

function resolveCheckoutGate({
  bagReady, cartLength, bagError, onRetryBag,
}: {
  bagReady: boolean;
  cartLength: number;
  bagError: string | null;
  onRetryBag: () => void;
}) {
  if (!bagReady && cartLength === 0) return <BagLoadingScreen />;
  if (bagError && cartLength === 0) return <BagErrorScreen message={bagError} onRetry={onRetryBag} />;
  if (cartLength === 0) return <EmptyBagScreen />;
  return null;
}


export default function CheckoutPage() {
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

  const previewBlockers = cart.filter((item) => Boolean(item.previewImageUrl) && !item.previewApproved && item.productKind !== 'gift_card');
  const checkoutBlocked = previewBlockers.length > 0;
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const paymentConfig = usePaymentConfig();
  const address = useCheckoutAddress();
  const totals = useCheckoutTotals({ cartSubtotal, discountAmount, shippingFee, promoCode, applyPromoCode, removePromoCode });
  const clearPromoAndGiftCard = () => {
    totals.removePromo();
    totals.removeGiftCard();
  };
  const placeOrder = usePlaceOrder({
    checkoutKey: totals.checkoutKey,
    resetCheckoutKey: totals.resetCheckoutKey,
    address: address.values,
    deliverySpeed: totals.deliverySpeed,
    promoCode,
    giftCardCode: totals.giftCard?.code,
    checkoutBlocked,
    saveCheckoutAddress: address.saveCheckoutAddress,
    clearPromoAndGiftCard,
    refreshBag,
  });
  const { placing } = placeOrder;

  const handleProceedToDetails = () => {
    if (placing || checkoutBlocked) return;
    if (cart.length > 0) setStep(2);
  };

  const handleProceedToPayment = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (placing || checkoutBlocked) return;
    if (address.validateDetails()) {
      setStep(3);
    }
  };

  const goStep3 = () => {
    if (placing || checkoutBlocked) return;
    if (step !== 2) return;
    if (address.validateDetails()) setStep(3);
  };

  const moveToWishlist = (item: CartItem) => {
    if (!isInWishlist(item.productId)) toggleWishlist(item.productId);
    removeFromCart(item.id);
  };

  const gateScreen = resolveCheckoutGate({
    bagReady, cartLength: cart.length, bagError, onRetryBag: () => void refreshBag(),
  });
  if (gateScreen) return gateScreen;


  return (
    <div className="min-h-screen flex flex-col bg-store-canvas">
      <Header />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 w-full">
        <CheckoutBanners
          paymentConfig={paymentConfig}
          bagError={bagError}
          checkoutBlocked={checkoutBlocked}
          previewBlockers={previewBlockers}
          onRetryBag={() => void refreshBag()}
        />

        <CheckoutStepper
          step={step}
          checkoutBlocked={checkoutBlocked}
          onGoStep1={() => { if (!placing) setStep(1); }}
          onGoStep2={handleProceedToDetails}
          onGoStep3={goStep3}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-8 bg-white rounded-3xl border border-store-card-border p-6 sm:p-8 shadow-xs">
            {step === 1 && (
              <CartStep
                cart={cart}
                products={products}
                checkoutBlocked={checkoutBlocked}
                onProceed={handleProceedToDetails}
                onUpdateQuantity={updateQuantity}
                onUpdateVariant={updateCartItemVariant}
                onRemoveItem={removeFromCart}
                onMoveToWishlist={moveToWishlist}
              />
            )}

            {step === 2 && (
              <AddressStep
                address={address}
                deliverySpeed={totals.deliverySpeed}
                onDeliverySpeedChange={totals.setDeliverySpeed}
                shippingFee={shippingFee}
                expressFee={totals.expressFee}
                onBack={() => { if (!placing) setStep(1); }}
                onSubmit={handleProceedToPayment}
              />
            )}

            {step === 3 && (
              <PaymentStep
                available={paymentConfig.available}
                placeError={placeOrder.placeError}
                retryablePayment={placeOrder.retryablePayment}
                placing={placing}
                displayPayable={totals.displayPayable}
                onPaymentSuccess={(method) => { void placeOrder.handlePaymentSuccess(method); }}
                onPaymentFail={(reason) => placeOrder.dispatchPlacement({ type: 'FAIL', message: reason })}
                onCancel={() => { if (!placing) setStep(2); }}
                onNewAttempt={placeOrder.startNewPaymentAttempt}
              />
            )}
          </div>

          <OrderSummary
            step={step}
            cart={cart}
            cartSubtotal={cartSubtotal}
            discountAmount={discountAmount}
            promoCode={promoCode}
            promoInput={totals.promoInput}
            onPromoInputChange={totals.setPromoInput}
            promoMessage={totals.promoMessage}
            onApplyPromo={totals.handleApplyPromo}
            onRemovePromo={totals.removePromo}
            giftCardLast4={totals.giftCard?.last4 ?? null}
            giftCardInput={totals.giftCardInput}
            onGiftCardInputChange={totals.setGiftCardInput}
            giftCardMessage={totals.giftCardMessage}
            onApplyGiftCard={totals.handleApplyGiftCard}
            onRemoveGiftCard={totals.removeGiftCard}
            displayedGiftCard={totals.displayedGiftCard}
            deliveryFee={totals.deliveryFee}
            deliverySpeed={totals.deliverySpeed}
            displayPayable={totals.displayPayable}
            freeShippingRemaining={freeShippingRemaining}
            freeShippingThreshold={freeShippingThreshold}
            postalCode={address.postalCode}
            summaryPin={totals.summaryPin}
            onSummaryPinChange={totals.setSummaryPin}
            onStep1Cta={handleProceedToDetails}
            onStep2Cta={() => handleProceedToPayment()}
            paymentAvailable={paymentConfig.available}
            paymentTestMode={paymentConfig.testMode}
          />
        </div>
      </main>

      <Footer />
    </div>
  );
}
