'use client';
import { formatRupees } from '@storefront/lib/format';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import Header from '@storefront/components/layout/Header';
import Footer from '@storefront/components/layout/Footer';
import Breadcrumb from '@storefront/components/ui/Breadcrumb';
import Button from '@storefront/components/ui/Button';
import ImageWithFallback from '@storefront/components/ui/ImageWithFallback';
import { Trash2, Plus, Minus, ArrowRight, ShoppingBag, ShieldCheck } from 'lucide-react';
import { useStore } from '@storefront/mocks/store';
import { BagPreview } from '@storefront/plugins/personalization';

export default function CartPage() {
  const {
    cart,
    bagReady,
    bagError,
    refreshBag,
    updateQuantity,
    removeFromCart,
    cartSubtotal,
    shippingFee,
    freeShippingThreshold,
    freeShippingRemaining,
    promoCode,
    discountAmount,
    applyPromoCode,
    removePromoCode,
  } = useStore();

  const [inputCode, setInputCode] = useState('');
  const [isApplying, setIsApplying] = useState(false);
  // Ref guards against same-tick double submits before state has committed.
  const applyingRef = useRef(false);

  const total = cartSubtotal - discountAmount + shippingFee;

  const handleApplyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = inputCode.trim();
    if (!code || applyingRef.current) return;
    applyingRef.current = true;
    setIsApplying(true);
    try {
      const ok = await applyPromoCode(code);
      // Keep what the shopper typed when the code was rejected so they can fix it.
      if (ok) setInputCode('');
    } finally {
      applyingRef.current = false;
      setIsApplying(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6]">
      <Header />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 w-full">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Shopping Bag' },
          ]}
        />

        <div className="my-6">
          <h1 className="tuw-h1 text-store-charcoal">
            Your Shopping Bag
          </h1>
          <p className="text-sm text-[#666] mt-1">
            Review your intentional selection before moving to checkout.
          </p>
        </div>

        {!bagReady && cart.length === 0 ? (
          <div role="status" className="py-20 text-center rounded-3xl bg-white border border-[#E2DDCF] px-8 max-w-2xl mx-auto shadow-xs">
            <div className="w-16 h-16 rounded-full bg-[#F4F1EA] flex items-center justify-center text-[#8A8A8A] mx-auto mb-4">
              <ShoppingBag size={28} />
            </div>
            <div className="h-7" aria-hidden="true" />
            <p className="text-sm text-[#666] mt-2 leading-relaxed">Loading your bag…</p>
            <div className="mt-6 h-14" aria-hidden="true" />
          </div>
        ) : bagError && cart.length === 0 ? (
          <div role="alert" className="py-20 text-center rounded-3xl bg-white border border-[#E2DDCF] px-8 max-w-2xl mx-auto shadow-xs">
            <h2 className="tuw-h3 text-xl text-store-charcoal">We couldn’t load your bag</h2>
            <p className="text-sm text-[#666] mt-2">{bagError}</p>
            <div className="mt-6">
              <Button variant="dark" size="lg" onClick={() => void refreshBag()}>
                Try again
              </Button>
            </div>
          </div>
        ) : cart.length === 0 ? (
          <div className="py-20 text-center rounded-3xl bg-white border border-[#E2DDCF] px-8 max-w-2xl mx-auto shadow-xs">
            <div className="w-16 h-16 rounded-full bg-[#F4F1EA] flex items-center justify-center text-[#8A8A8A] mx-auto mb-4">
              <ShoppingBag size={28} />
            </div>
            <h2 className="tuw-h3 text-xl text-store-charcoal">Your shopping bag is empty</h2>
            <p className="text-sm text-[#666] max-w-sm mx-auto mt-2 leading-relaxed">
              Explore our hoodies, tees and everyday pieces.
            </p>
            <div className="mt-6">
              <Button variant="dark" size="lg" href="/shop">
                Explore Collection
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
            <div className="lg:col-span-8 space-y-6">
              <div className="p-4 rounded-2xl bg-white border border-[#E2DDCF] shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold mb-2">
                  <span className="text-store-charcoal">
                    {freeShippingRemaining > 0
                      ? `Add ${formatRupees(freeShippingRemaining)} more for complimentary delivery`
                      : '✓ You have unlocked free domestic delivery'}
                  </span>
                  <span className="text-[#8A8A8A]">Threshold: {formatRupees(freeShippingThreshold)}</span>
                </div>
                <div className="w-full h-2 bg-[#F4F1EA] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1A1A1A] transition-all duration-300"
                    style={{
                      width: `${Math.min(100, ((cartSubtotal - discountAmount) / freeShippingThreshold) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-[#E2DDCF] p-6 divide-y divide-[#E2DDCF] shadow-xs">
                {cart.map((item) => (
                  <div key={item.id} className="py-6 first:pt-0 last:pb-0 flex gap-4 sm:gap-6">
                    <div className="w-24 sm:w-28 aspect-[3/4] rounded-xl overflow-hidden bg-[#F4F1EA] border border-[#E2DDCF] shrink-0">
                      <ImageWithFallback
                        src={item.image}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-4">
                          <h3 className="text-base sm:text-lg font-bold text-store-charcoal leading-snug">
                            {item.title}
                          </h3>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.id)}
                            aria-label={`Remove ${item.title}`}
                            className="text-[#8A8A8A] hover:text-[#EF4444] transition-colors p-1"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>

                        <div className="text-xs text-[#8A8A8A] mt-1.5 flex items-center gap-2">
                          <span>Shade: <strong className="text-store-charcoal">{item.color}</strong></span>
                          <span>•</span>
                          <span>Size: <strong className="text-store-charcoal">{item.size}</strong></span>
                        </div>
                        <BagPreview item={item} />
                      </div>

                      <div className="flex items-center justify-between mt-4">
                        <div className="flex items-center border border-[#E2DDCF] rounded-full bg-white h-10 px-2">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            className="w-7 h-7 flex items-center justify-center text-[#5A5A5A] hover:text-store-charcoal"
                          >
                            <Minus size={13} />
                          </button>
                          <span className="w-7 text-center text-xs font-bold text-store-charcoal">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        disabled={item.maxQty !== undefined && item.quantity >= item.maxQty}
                        title={item.maxQty !== undefined && item.quantity >= item.maxQty ? 'No more available' : undefined}
                            className="w-7 h-7 flex items-center justify-center text-[#5A5A5A] hover:text-store-charcoal disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Plus size={13} />
                          </button>
                        </div>

                        <div className="text-base font-extrabold text-store-charcoal">
                          {formatRupees((item.priceINR * item.quantity))}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 space-y-6">
              <div className="bg-white rounded-3xl border border-[#E2DDCF] p-6 space-y-4 shadow-xs">
                <h3 className="text-base font-bold text-store-charcoal uppercase tracking-wider pb-3 border-b border-[#E2DDCF]">
                  Order Summary
                </h3>

                <div>
                  {promoCode ? (
                    <div className="flex items-center justify-between p-3 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-xs">
                      <span className="text-[#15803D] font-semibold">
                        Code {promoCode} (-{formatRupees(discountAmount)})
                      </span>
                      <button
                        type="button"
                        onClick={removePromoCode}
                        className="text-xs text-[#15803D] font-bold hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleApplyCode} className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Promo code (UNPLUGGED10)"
                        value={inputCode}
                        onChange={(e) => setInputCode(e.target.value)}
                        aria-busy={isApplying}
                        className="flex-1 h-10 px-3.5 rounded-xl border border-[#E2DDCF] text-xs uppercase outline-none focus:border-[#1A1A1A]"
                      />
                      <Button variant="secondary" size="sm" type="submit" disabled={isApplying}>
                        {isApplying ? 'Applying…' : 'Apply'}
                      </Button>
                    </form>
                  )}
                </div>

                <div className="space-y-2.5 text-xs text-[#5A5A5A] pt-2">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-semibold text-store-charcoal">{formatRupees(cartSubtotal)}</span>
                  </div>

                  {discountAmount > 0 && (
                    <div className="flex justify-between text-[#15803D] font-semibold">
                      <span>Promo Discount</span>
                      <span>-{formatRupees(discountAmount)}</span>
                    </div>
                  )}

                  <div className="flex justify-between">
                    <span>Domestic Shipping</span>
                    <span className="font-semibold text-store-charcoal">
                      {shippingFee === 0 ? 'FREE' : formatRupees(shippingFee)}
                    </span>
                  </div>

                  <div className="flex justify-between text-base font-extrabold text-store-charcoal pt-3 border-t border-[#E2DDCF]">
                    <span>Total Amount</span>
                    <span>{formatRupees(total)}</span>
                  </div>
                </div>

                <div className="pt-2">
                  <Button
                    variant="dark"
                    size="lg"
                    fullWidth
                    href="/checkout"
                    icon={<ArrowRight size={16} />}
                    iconPosition="right"
                  >
                    Proceed to Checkout
                  </Button>
                </div>

                <div className="flex items-center justify-center gap-1.5 text-xs text-[#8A8A8A] pt-1">
                  <ShieldCheck size={14} className="text-[#10B981]" />
                  <span>Sandbox Environment • No Real Cards</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
