import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { Providers } from './providers';
import { getSessionSummary } from '@/server/session';
import { getStorefrontSettings } from '@/server/settings';
import { getCatalog, toNavProduct } from '@/server/catalog';
import { getNavigation } from '@/server/nav';
import BrandIntro from '@storefront/components/layout/BrandIntro';
import ScrollReveal from '@storefront/components/layout/ScrollReveal';
import { getSiteOrigin } from '@storefront/lib/seo';
import type { Product } from '@storefront/lib/types';

// Self-hosted Outfit for headings and body (vendored from @fontsource, OFL licensed).
// next/font/local keeps Turbopack production builds deterministic with zero
// fonts.googleapis.com fetch at build/runtime (Vercel-safe).
const outfit = localFont({
  variable: '--font-outfit',
  display: 'swap',
  preload: false,
  fallback: ['ui-sans-serif', 'system-ui', 'sans-serif'],
  src: [
    { path: './fonts/outfit-latin-300-normal.woff2', weight: '300', style: 'normal' },
    { path: './fonts/outfit-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: './fonts/outfit-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: './fonts/outfit-latin-600-normal.woff2', weight: '600', style: 'normal' },
    { path: './fonts/outfit-latin-700-normal.woff2', weight: '700', style: 'normal' },
    { path: './fonts/outfit-latin-800-normal.woff2', weight: '800', style: 'normal' },
    { path: './fonts/outfit-latin-900-normal.woff2', weight: '900', style: 'normal' },
  ],
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteOrigin()),
  title: 'The Unplugged Wear | Everyday Wear, Printed to Order',
  description:
    'Everyday hoodies, tees and objects printed with the leaping deer, made to order in Tiruppur. Nothing is printed until you order it.',
  openGraph: {
    title: 'The Unplugged Wear | Everyday Wear, Printed to Order',
    description:
      'Everyday hoodies, tees and objects printed with the leaping deer, made to order in Tiruppur. Nothing is printed until you order it.',
    url: '/',
    siteName: 'The Unplugged Wear',
    type: 'website',
    images: [
      {
        url: '/videos/posters/hero-gate-1600.webp',
        width: 1600,
        height: 800,
        alt: 'The Unplugged Wear — ranch gate under a blue sky',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'The Unplugged Wear | Everyday Wear, Printed to Order',
    description:
      'Everyday hoodies, tees and objects printed with the leaping deer, made to order in Tiruppur. Nothing is printed until you order it.',
    images: ['/videos/posters/hero-gate-1600.webp'],
  },
  icons: {
    icon: '/icon.png',
    shortcut: '/icon.png',
    apple: '/icon.png',
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // All cached ('settings' / 'products' / 'nav' tags) — part of the static
  // shell, not dynamic holes. The full catalog stays here on the server (the
  // shop and PDP read it directly); only the nav-sized projection below is
  // serialized for the client Header and bag/wishlist summaries.
  const settings = await getStorefrontSettings();
  const catalog = await getCatalog();
  const nav = await getNavigation();
  const navCatalog = {
    products: catalog.products.map(toNavProduct),
    sizeCharts: catalog.sizeCharts,
  };
  return (
    <html lang="en" className={outfit.variable}>
      {/* suppressHydrationWarning: browser extensions (e.g. ColorZilla) add attributes to <body> before React loads. Affects this tag only, not its children. */}
      <body suppressHydrationWarning className="font-sans antialiased bg-store-canvas text-store-text-primary min-h-screen">
        {/* Brand intro lives in the static shell (outside Providers and the
            route loading boundary) so it can paint first; its bootstrap
            script enables it only for eligible homepage document visits. */}
        <BrandIntro />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary-dark focus:text-white focus:font-semibold focus:text-xs focus:rounded-md focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-secondary-mint"
        >
          Skip to main content
        </a>
        {/* Un-awaited: read with use() inside Suspense boundaries. */}
        <Providers session={getSessionSummary()} settings={settings} catalog={navCatalog} nav={nav}>
          {children}
        </Providers>
        <ScrollReveal />
      </body>
    </html>
  );
}
