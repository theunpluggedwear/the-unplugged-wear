import { Suspense, type ReactNode } from 'react';
import type { Metadata } from 'next';
import { AccountDataProvider } from '@storefront/lib/account';
import { PaymentConfigProvider } from '@storefront/lib/payment-config';
import { getMyAccount } from '@/server/account';
import { readPaymentConfig } from '@/server/payment-config';
import { session } from '@/server/session';

export const metadata: Metadata = {
  title: 'Checkout | The Unplugged Wear',
  description: 'Secure checkout for The Unplugged Wear.',
  robots: { index: false, follow: true },
};

export default async function CheckoutLayout({ children }: { children: ReactNode }) {
  await session.requireUser('/checkout');
  const config = readPaymentConfig();
  return (
    <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
      <AccountDataProvider data={getMyAccount()}>
        <PaymentConfigProvider config={config}>{children}</PaymentConfigProvider>
      </AccountDataProvider>
    </Suspense>
  );
}
