import type { ReactNode } from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/policies/returns' },
  title: 'Returns & Exchanges | The Unplugged Wear',
  description:
    'Returns and exchange terms for The Unplugged Wear. Draft policy, still being finalised.',
};

export default function ReturnsLayout({ children }: { children: ReactNode }) {
  return children;
}
