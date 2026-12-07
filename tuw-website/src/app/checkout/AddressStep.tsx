'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { DeliverySpeedOptions, LocationFields, NameAndStreetFields, TextField } from './AddressFields';
import type { useCheckoutAddress } from './useCheckoutAddress';

type AddressHook = ReturnType<typeof useCheckoutAddress>;

function ContactFields({ address }: { address: AddressHook }) {
  return (
    <div className="space-y-4">
      <h3 className="text-xs font-bold uppercase tracking-wider text-store-charcoal">
        1. Contact Information
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TextField id="email" label="Email Address (for order tracking)" type="email" value={address.email} onChange={address.setEmail} placeholder="asha.rao@example.com" error={address.errors.email} required />
        <TextField id="phone" label="Contact Phone (for delivery courier)" type="tel" value={address.phone} onChange={address.setPhone} placeholder="+91 98450 12345" error={address.errors.phone} required />
      </div>
    </div>
  );
}

function SavedAddressChips({ address }: { address: AddressHook }) {
  if (!address.session || address.addresses.length === 0) return null;
  return (
    <div role="group" aria-label="Saved addresses" className="flex flex-wrap gap-2">
      {address.addresses.map((saved) => {
        const isChosen = address.chosenAddressId ? address.chosenAddressId === saved.id : Boolean(saved.isDefault);
        return (
          <button
            key={saved.id}
            type="button"
            aria-pressed={isChosen}
            onClick={() => address.applySavedAddress(saved)}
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
  );
}

interface StepFooterProps {
  onBack: () => void;
}

function StepFooter({ onBack }: StepFooterProps) {
  return (
    <div className="pt-4 flex items-center justify-between border-t border-store-card-border">
      <button
        type="button"
        onClick={onBack}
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
  );
}

interface AddressStepProps {
  address: AddressHook;
  deliverySpeed: 'standard' | 'express';
  onDeliverySpeedChange: (speed: 'standard' | 'express') => void;
  shippingFee: number;
  expressFee: number;
  onBack: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export default function AddressStep({ address, deliverySpeed, onDeliverySpeedChange, shippingFee, expressFee, onBack, onSubmit }: AddressStepProps) {
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <div className="border-b border-store-card-border pb-4">
        <span className="text-xs font-bold uppercase tracking-wider text-store-muted">
          Delivery Address & Speed
        </span>
      </div>

      <p className="text-sm text-store-text-secondary">
        {address.session ? (
          <>Signed in as <span className="font-medium text-store-text-primary">{address.session.email}</span>. Your saved address is filled in below.</>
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

      <ContactFields address={address} />

      <div className="space-y-4 pt-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-store-charcoal">
          2. Shipping Address
        </h3>
        <SavedAddressChips address={address} />
        <NameAndStreetFields address={address} />
        <LocationFields address={address} />
        {address.isNewAddress && (
          <label className="flex items-center gap-2.5 text-sm text-store-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={address.saveToAccount}
              onChange={(e) => address.setSaveToAccount(e.target.checked)}
              className="w-4 h-4 accent-store-charcoal"
            />
            Save this address to my account
          </label>
        )}
      </div>

      <DeliverySpeedOptions speed={deliverySpeed} onSpeedChange={onDeliverySpeedChange} shippingFee={shippingFee} expressFee={expressFee} />
      <StepFooter onBack={onBack} />
    </form>
  );
}
