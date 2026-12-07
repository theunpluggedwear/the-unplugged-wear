import type { ReactNode } from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/about' },
  title: 'About Us | The Unplugged Wear',
  description:
    'Why The Unplugged Wear prints every piece to order in Tiruppur, India.',
};

export default function AboutLayout({ children }: { children: ReactNode }) {
  return children;
}
