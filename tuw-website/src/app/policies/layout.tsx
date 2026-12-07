import type { ReactNode } from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Policies | The Unplugged Wear',
  description: 'Shipping, returns, privacy and terms for The Unplugged Wear. Draft policies, still being finalised.',
};

export default function PoliciesLayout({ children }: { children: ReactNode }) {
  return children;
}
