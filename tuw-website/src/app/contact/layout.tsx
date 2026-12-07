import { Suspense, type ReactNode } from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/contact' },
  title: 'Contact Us | The Unplugged Wear',
  description: 'Questions about an order, sizing or a product? Get in touch with The Unplugged Wear — we reply within one business day.',
};

export default function ContactLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>{children}</Suspense>;
}
