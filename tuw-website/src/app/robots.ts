import type { MetadataRoute } from 'next';
import { getSiteOrigin } from '@storefront/lib/seo';

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();
  const host = new URL(origin).hostname;
  const isProductionHost = host === 'www.theunpluggedwear.com' || host === 'theunpluggedwear.com';
  const isLocalHost = host === 'localhost' || host === '127.0.0.1';
  const isPreviewDeployment = process.env.VERCEL_ENV === 'preview';
  if (isPreviewDeployment || (!isProductionHost && !isLocalHost)) {
    return { rules: { userAgent: '*', disallow: '/' } };
  }
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/checkout', '/account/', '/api/'],
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}
