'use client';

import React from 'react';
import { PackageCheck, Truck } from 'lucide-react';
import Combobox from '@storefront/components/ui/Combobox';
import { INDIA_STATES, citiesFor, stateOfCity } from '@storefront/lib/india-locations';
import { formatRupees } from '@storefront/lib/format';
import type { useCheckoutAddress } from './useCheckoutAddress';

type AddressHook = ReturnType<typeof useCheckoutAddress>;

const inputClassName =
  'w-full px-4 py-3 rounded-xl border border-store-input-border bg-store-input-bg text-store-text-primary text-sm focus:border-store-input-focus outline-hidden transition-colors';
const labelClassName = 'text-xs font-medium text-store-charcoal block mb-1.5';

interface TextFieldProps {
  id: string;
  label: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: string | undefined;
  required?: boolean;
}

export function TextField({ id, label, type = 'text', value, onChange, placeholder, error, required }: TextFieldProps) {
  return (
    <div>
      <label htmlFor={`checkout-${id}`} className={labelClassName}>
        {label}
      </label>
      <input
        id={`checkout-${id}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `checkout-${id}-error` : undefined}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={inputClassName}
        required={required}
      />
      {error && (
        <p id={`checkout-${id}-error`} className="text-2xs text-store-terracotta mt-1">{error}</p>
      )}
    </div>
  );
}

export function NameAndStreetFields({ address }: { address: AddressHook }) {
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TextField id="firstName" label="First Name" value={address.firstName} onChange={address.setFirstName} placeholder="Asha" error={address.errors.firstName} required />
        <TextField id="lastName" label="Last Name" value={address.lastName} onChange={address.setLastName} placeholder="Rao" error={address.errors.lastName} required />
      </div>

      <TextField
        id="addressLine1"
        label="Street Address / Flat / Building"
        value={address.addressLine1}
        onChange={address.setAddressLine1}
        placeholder="12, 100 Feet Road"
        error={address.errors.addressLine1}
        required
      />

      <TextField
        id="addressLine2"
        label="Apartment, Suite, Unit, Landmark (Optional)"
        value={address.addressLine2}
        onChange={address.setAddressLine2}
        placeholder="HAL 2nd Stage, Indiranagar"
      />
    </>
  );
}

export function LocationFields({ address }: { address: AddressHook }) {
  const handleStateChange = (next: string) => {
    address.setState(next);
    if (address.city && !citiesFor(next).some((c) => c.toLowerCase() === address.city.toLowerCase())) address.setCity('');
  };
  const handleCityChange = (next: string) => {
    address.setCity(next);
    if (!address.state) {
      const found = stateOfCity(next);
      if (found) address.setState(found);
    }
  };
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <Combobox
        id="checkout-state"
        label="State"
        value={address.state}
        options={INDIA_STATES}
        onChange={handleStateChange}
        placeholder="Choose state"
        emptyText="No state matches"
        inputClassName={inputClassName}
        required
      />
      <Combobox
        id="checkout-city"
        label="City"
        value={address.city}
        options={citiesFor(address.state)}
        onChange={handleCityChange}
        placeholder={address.state ? 'Choose or type city' : 'Choose state first, or type'}
        allowCustom
        error={address.errors.city}
        inputClassName={inputClassName}
        required
      />
      <TextField
        id="postalCode"
        label="PIN / Postal Code"
        value={address.postalCode}
        onChange={address.setPostalCode}
        placeholder="560038"
        error={address.errors.postalCode}
        required
      />
    </div>
  );
}

interface SpeedOptionProps {
  value: 'standard' | 'express';
  checked: boolean;
  onSelect: (speed: 'standard' | 'express') => void;
  title: string;
  description: string;
  feeLabel: string;
  icon: React.ReactNode;
}

function SpeedOption({ value, checked, onSelect, title, description, feeLabel, icon }: SpeedOptionProps) {
  return (
    <label
      className={`flex items-start justify-between p-4 rounded-xl border cursor-pointer transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-store-gold ${
        checked
          ? 'border-store-charcoal bg-store-cream/60 ring-1 ring-store-charcoal'
          : 'border-store-card-border bg-white hover:border-store-charcoal'
      }`}
    >
      <input
        type="radio"
        name="delivery-speed"
        value={value}
        checked={checked}
        onChange={() => onSelect(value)}
        className="sr-only"
      />
      <div className="flex gap-3">
        {icon}
        <div>
          <div className="text-sm font-bold text-store-charcoal">
            {title}
          </div>
          <p className="text-xs text-store-muted mt-0.5">
            {description}
          </p>
        </div>
      </div>
      <span className="text-sm font-bold text-store-charcoal">
        {feeLabel}
      </span>
    </label>
  );
}

interface DeliverySpeedOptionsProps {
  speed: 'standard' | 'express';
  onSpeedChange: (speed: 'standard' | 'express') => void;
  shippingFee: number;
  expressFee: number;
}

export function DeliverySpeedOptions({ speed, onSpeedChange, shippingFee, expressFee }: DeliverySpeedOptionsProps) {
  return (
    <div className="space-y-4 pt-2">
      <h3 id="checkout-delivery-heading" className="text-xs font-bold uppercase tracking-wider text-store-charcoal">
        3. Delivery Speed
      </h3>
      <div role="radiogroup" aria-labelledby="checkout-delivery-heading" className="space-y-3">
        <SpeedOption
          value="standard"
          checked={speed === 'standard'}
          onSelect={onSpeedChange}
          title="Delhivery Surface"
          description="Standard 3-5 business days after atelier printing & QC."
          feeLabel={shippingFee === 0 ? 'FREE' : formatRupees(shippingFee)}
          icon={<Truck size={20} className="text-store-charcoal mt-0.5 shrink-0" />}
        />
        <SpeedOption
          value="express"
          checked={speed === 'express'}
          onSelect={onSpeedChange}
          title="BlueDart Air Priority Express"
          description="Expedited 1-2 business days domestic air cargo."
          feeLabel={formatRupees(expressFee)}
          icon={<PackageCheck size={20} className="text-store-action-primary mt-0.5 shrink-0" />}
        />
      </div>
    </div>
  );
}
