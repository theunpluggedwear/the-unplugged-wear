'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useSession } from '@storefront/lib/session';
import { useAccount } from '@storefront/lib/account';
import type { Address } from '@storefront/lib/types';

export interface CheckoutAddressValues {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

type SessionUser = ReturnType<typeof useSession>['session'];
type SavedAddress = ReturnType<typeof useAccount>['addresses'][number];

interface AddressSetters {
  setFirstName: React.Dispatch<React.SetStateAction<string>>;
  setLastName: React.Dispatch<React.SetStateAction<string>>;
  setEmail: React.Dispatch<React.SetStateAction<string>>;
  setPhone: React.Dispatch<React.SetStateAction<string>>;
  setAddressLine1: React.Dispatch<React.SetStateAction<string>>;
  setAddressLine2: React.Dispatch<React.SetStateAction<string>>;
  setCity: React.Dispatch<React.SetStateAction<string>>;
  setState: React.Dispatch<React.SetStateAction<string>>;
  setPostalCode: React.Dispatch<React.SetStateAction<string>>;
  setChosenAddressId: React.Dispatch<React.SetStateAction<string | null>>;
}

interface PrefillDeps extends AddressSetters {
  session: SessionUser;
  addresses: Address[];
  signatureRef: React.RefObject<string>;
  emailRef: React.RefObject<string | null>;
}

function resetContactFields(deps: PrefillDeps, sessionEmail: string) {
  deps.setFirstName('');
  deps.setLastName('');
  deps.setEmail(sessionEmail);
  deps.setPhone('');
  deps.setAddressLine1('');
  deps.setAddressLine2('');
  deps.setCity('');
  deps.setState('');
  deps.setPostalCode('');
  deps.setChosenAddressId(null);
}

function applySavedToForm(deps: PrefillDeps, saved: SavedAddress) {
  deps.setPhone(saved.phone);
  deps.setAddressLine1(saved.addressLine1);
  deps.setAddressLine2(saved.addressLine2 ?? '');
  deps.setCity(saved.city);
  deps.setState(saved.state);
  deps.setPostalCode(saved.postalCode);
  deps.setChosenAddressId(saved.id);
}

function applyPrefillNameEmail(deps: AddressSetters, session: SessionUser, sessionEmail: string) {
  const [first = '', ...rest] = (session?.name ?? '').split(' ');
  deps.setFirstName((current) => current || first);
  deps.setLastName((current) => current || rest.join(' '));
  deps.setEmail((current) => current || sessionEmail);
}

function applyPrefill(deps: PrefillDeps) {
  const sessionEmail = deps.session?.email ?? '';
  const saved = deps.addresses.find((a) => a.isDefault) || deps.addresses[0];
  const signature = `${sessionEmail}::${saved?.id ?? 'none'}`;
  if (signature === deps.signatureRef.current) return;
  deps.signatureRef.current = signature;

  if (deps.emailRef.current !== sessionEmail) {
    deps.emailRef.current = sessionEmail;
    resetContactFields(deps, sessionEmail);
  }

  applyPrefillNameEmail(deps, deps.session, sessionEmail);

  if (saved) applySavedToForm(deps, saved);
}

function applySavedAddress(deps: AddressSetters & { setErrors: React.Dispatch<React.SetStateAction<Record<string, string>>> }, saved: SavedAddress) {
  deps.setErrors({});
  const [first = '', ...rest] = saved.fullName.split(' ');
  deps.setFirstName(first);
  deps.setLastName(rest.join(' '));
  deps.setPhone(saved.phone);
  deps.setAddressLine1(saved.addressLine1);
  deps.setAddressLine2(saved.addressLine2 ?? '');
  deps.setCity(saved.city);
  deps.setState(saved.state);
  deps.setPostalCode(saved.postalCode);
  deps.setChosenAddressId(saved.id);
}

function contactErrors(values: CheckoutAddressValues): Record<string, string> {
  const errs: Record<string, string> = {};
  if (!values.email.trim() || !values.email.includes('@')) errs.email = 'Valid email is required';
  if (!values.phone.trim()) errs.phone = 'Phone number is required';
  if (!values.firstName.trim()) errs.firstName = 'First name is required';
  if (!values.lastName.trim()) errs.lastName = 'Last name is required';
  return errs;
}

function addressErrors(values: CheckoutAddressValues): Record<string, string> {
  const errs: Record<string, string> = {};
  if (!values.addressLine1.trim()) errs.addressLine1 = 'Street address is required';
  if (!values.city.trim()) errs.city = 'City is required';
  if (!values.postalCode.trim()) errs.postalCode = 'Postal PIN code is required';
  return errs;
}

function validateAddress(
  values: CheckoutAddressValues,
  setErrors: React.Dispatch<React.SetStateAction<Record<string, string>>>
): boolean {
  const errs = { ...contactErrors(values), ...addressErrors(values) };
  setErrors(errs);
  const firstInvalid = Object.keys(errs)[0];
  if (firstInvalid) {
    document.getElementById(`checkout-${firstInvalid}`)?.focus();
  }
  return Object.keys(errs).length === 0;
}

interface PersistAddressDeps {
  isNewAddress: boolean;
  saveToAccount: boolean;
  values: CheckoutAddressValues;
  addressesLength: number;
  saveAddress: ReturnType<typeof useAccount>['saveAddress'];
}

function persistCheckoutAddress(deps: PersistAddressDeps) {
  if (!deps.isNewAddress || !deps.saveToAccount) return;
  const v = deps.values;
  void deps.saveAddress({
    id: '', fullName: `${v.firstName} ${v.lastName}`.trim(), phone: v.phone, addressLine1: v.addressLine1,
    addressLine2: v.addressLine2, city: v.city, state: v.state, postalCode: v.postalCode,
    country: 'IN', isDefault: deps.addressesLength === 0,
  }).catch(() => undefined);
}

function isNewSavedAddress(addresses: Address[], addressLine1: string, postalCode: string): boolean {
  return Boolean(
    addressLine1.trim() !== '' &&
    !addresses.some(
      (a) => a.addressLine1.trim().toLowerCase() === addressLine1.trim().toLowerCase() && a.postalCode.trim() === postalCode.trim()
    )
  );
}

export function useCheckoutAddress() {
  const { session } = useSession();
  const { addresses, saveAddress } = useAccount();
  const [saveToAccount, setSaveToAccount] = useState(true);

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
  const [chosenAddressId, setChosenAddressId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const prefillSignatureRef = useRef('');
  const prefillEmailRef = useRef<string | null>(null);

  const setters: AddressSetters = {
    setFirstName, setLastName, setEmail, setPhone, setAddressLine1, setAddressLine2,
    setCity, setState, setPostalCode, setChosenAddressId,
  };

  useEffect(() => {
    applyPrefill({ ...setters, session, addresses, signatureRef: prefillSignatureRef, emailRef: prefillEmailRef });
  }, [session, addresses]);

  const values: CheckoutAddressValues = {
    firstName, lastName, email, phone, addressLine1, addressLine2, city, state, postalCode, country,
  };

  const validateDetails = () => validateAddress(values, setErrors);

  const isNewAddress = Boolean(session) && isNewSavedAddress(addresses, addressLine1, postalCode);

  const saveCheckoutAddress = () =>
    persistCheckoutAddress({ isNewAddress, saveToAccount, values, addressesLength: addresses.length, saveAddress });

  return {
    session, addresses, saveToAccount, setSaveToAccount,
    firstName, setFirstName, lastName, setLastName, email, setEmail, phone, setPhone,
    addressLine1, setAddressLine1, addressLine2, setAddressLine2, city, setCity,
    state, setState, postalCode, setPostalCode, country, setCountry,
    chosenAddressId, errors, values,
    applySavedAddress: (saved: SavedAddress) => applySavedAddress({ ...setters, setErrors }, saved),
    validateDetails, isNewAddress, saveCheckoutAddress,
  };
}
