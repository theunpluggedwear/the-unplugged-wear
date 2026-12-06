import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, Headphones, ShieldCheck, Users, type LucideIcon } from 'lucide-react';
import { getCatalog, toNavProduct } from '@/server/catalog';
import { cmsHomeConfig, cmsHomePosts } from '@/server/cms';
import OurPhilosophy from '@storefront/components/commerce/OurPhilosophy';
import { getSiteOrigin, organizationJsonLd, serializeJsonLd } from '@storefront/lib/seo';
import LegacyHome from './_components/LegacyHome';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

const EXPERIENCE_FEATURES: Array<{
  id: string;
  icon: LucideIcon;
  iconClassName: string;
  title: string;
  description: string;
}> = [
  {
    id: 'support',
    icon: Headphones,
    iconClassName: 'text-secondary-mint',
    title: 'Real People, Real Replies',
    description:
      'Questions about sizing or an order? Write to us through the contact page and someone from the studio will get back to you.',
  },
  {
    id: 'collection',
    icon: Users,
    iconClassName: 'text-secondary-blue',
    title: 'Printed for You',
    description:
      'Nothing is printed until you order it, so every piece is made for someone, never for a warehouse.',
  },
  {
    id: 'satisfaction',
    icon: ShieldCheck,
    iconClassName: 'text-store-gold',
    title: 'Honest Details',
    description:
      'Sizes, colours and weights come from our print partner. Anything still being confirmed is clearly marked as a draft.',
  },
];

export default async function HomePage() {
  // Sequence the two cached reads. `getCatalog()` is also filled by the root
  // layout; starting both fills in the same tick lets this page's dynamic-stage
  // invocation join (and halt on) the layout's pending cache entry — Next's
  // "use cache" deadlock probe reports that as a 500 on `/`. Awaiting the
  // config first keeps the catalog fill sequential and reuses the layout's
  // already-cached read instead of racing it.
  const config = await cmsHomeConfig();
  const catalog = await getCatalog();
  const count = config.featured.count;

  let featuredProducts = catalog.products.slice(0, count);
  if (config.featured.mode === 'featured' && config.featured.productIds.length) {
    const ids = new Set(config.featured.productIds);
    const chosen = catalog.products.filter((p) => ids.has(p.productId ?? p.id));
    if (chosen.length) featuredProducts = chosen.slice(0, count);
  }

  const journalPosts = await cmsHomePosts(config.journal);
  const journalStories = journalPosts.slice(0, config.journal.count).map((post) => ({
    id: post.id,
    title: post.title,
    subtitle: post.excerpt ?? '',
    image: post.coverImageUrl ?? '/images/editorial/products-made-with-love.png',
    imagePosition: 'center',
    slug: post.slug,
  }));

  const expectSection = (
    <section className="bg-primary-dark text-white py-20 border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header Row matching Explore section format */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 sm:mb-16">
          <div>
            <h2 className="font-heading text-[clamp(1.75rem,4vw+0.5rem,3rem)] font-medium tracking-tight text-white">
              What You Can Expect
            </h2>
          </div>

          <div className="max-w-md">
            <p className="text-base sm:text-xl text-white/70 font-sans leading-relaxed">
              A small studio printing to order. Here is what we can promise, and nothing we cannot.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
          {EXPERIENCE_FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.id}
                className="bg-white/5 border border-white/10 rounded-2xl p-6 sm:p-8 space-y-4"
              >
                <div
                  className={`w-12 h-12 rounded-full bg-white/10 flex items-center justify-center ${feature.iconClassName}`}
                >
                  <Icon size={22} aria-hidden="true" />
                </div>
                <h3 className="font-heading font-semibold text-lg text-white">{feature.title}</h3>
                <p className="text-base text-white/70 leading-relaxed font-sans">{feature.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );

  const journalSection =
    journalStories.length > 0 ? (
      <section className="py-20 sm:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-b border-store-border">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-12">
          <div>
            <h2 className="font-heading text-[clamp(1.75rem,4vw+0.5rem,3rem)] font-medium tracking-tight text-store-text-primary">
              From the Journal
            </h2>
            <p className="text-lg text-store-text-secondary font-sans mt-1">
              Notes on how our pieces are made, and why we print to order.
            </p>
          </div>

          <Link
            href="/journal"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-store-action-primary text-white text-xs font-semibold uppercase tracking-wider hover:bg-store-action-hover transition-colors shrink-0 self-start sm:self-auto"
          >
            <span>Read the Journal</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {journalStories.map((story) => (
            <div
              key={story.id}
              className="group bg-store-surface rounded-2xl border border-store-border overflow-hidden hover:shadow-md transition-shadow"
            >
              <div className="relative aspect-card-story w-full bg-store-cream overflow-hidden">
                <img
                  src={story.image}
                  alt=""
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  style={{ objectPosition: story.imagePosition }}
                />
              </div>
              <div className="p-6 space-y-2">
                <h3 className="font-heading font-semibold text-lg text-store-text-primary leading-snug group-hover:text-store-action-primary transition-colors">
                  {story.title}
                </h3>
                <p className="text-base text-store-text-secondary leading-relaxed font-sans">{story.subtitle}</p>
                <div className="pt-2">
                  <Link
                    href={`/journal/${story.slug}`}
                    className="text-sm font-medium tracking-wider text-store-text-primary hover:text-store-action-primary inline-flex items-center gap-1 transition-colors"
                  >
                    <span>Read Story</span>
                    <ArrowRight size={12} />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    ) : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationJsonLd(getSiteOrigin())) }}
      />
      <LegacyHome
        products={featuredProducts.map(toNavProduct)}
        featuredCount={count}
        philosophy={<OurPhilosophy />}
        expectSection={expectSection}
        journalSection={journalSection}
      />
    </>
  );
}
