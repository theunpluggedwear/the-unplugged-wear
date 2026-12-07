import type { ReactNode } from 'react';
import Header from '@storefront/components/layout/Header';
import Footer from '@storefront/components/layout/Footer';

export default function StorefrontLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-store-canvas">
      <Header />
      {children}
      <Footer />
    </div>
  );
}
