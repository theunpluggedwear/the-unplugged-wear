import type { ReactNode } from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/size-guide' },
  title: 'Size Guide | The Unplugged Wear',
  description: 'General sizing guidance for The Unplugged Wear. A detailed chart from our print partner is coming.',
};

export default function SizeGuideLayout({ children }: { children: ReactNode }) {
  return children;
}
