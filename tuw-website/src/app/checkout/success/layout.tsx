import { Suspense, type ReactNode } from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Order Confirmed | The Unplugged Wear',
  description: 'Your demo order has been placed.',
  robots: { index: false, follow: true },
};

export default function CheckoutSuccessLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>{children}</Suspense>;
}
