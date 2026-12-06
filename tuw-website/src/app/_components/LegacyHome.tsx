'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import HeroMedia from './HeroMedia';
import SectionVideo from './SectionVideo';
import { resolveOrderMedia } from '@storefront/lib/media';
import Header from '@storefront/components/layout/Header';
import Footer from '@storefront/components/layout/Footer';
import VirtualFittingRoom from '@storefront/components/commerce/VirtualFittingRoom';
import ProductCard from '@storefront/components/commerce/ProductCard';
import type { Product } from '@storefront/lib/types';



// 2. Explore the Collection: catalog products shown with the shared ProductCard
const CATEGORY_LABELS: Record<Product['category'], string> = {
  hoodies: 'Hoodies & Sweats',
  tees: 'T-shirts',
  pants: 'Joggers',
  kids: 'Kids',
  accessories: 'Accessories',
  mugs: 'Accessories',
  jackets: 'Jackets',
  capsules: 'Capsules',
};


const CATEGORY_PILLS = ['All Collection', 'Hoodies & Sweats', 'T-shirts', 'Kids', 'Accessories'];

// 3. Virtual fitting room data + interaction live in @storefront/components/commerce/VirtualFittingRoom.tsx

type LegacyHomeProps = {
  products: Product[];
  featuredCount: number;
  philosophy: React.ReactNode;
  expectSection: React.ReactNode;
  journalSection: React.ReactNode;
};

export default function LegacyHome({ products, featuredCount, philosophy, expectSection, journalSection }: LegacyHomeProps) {
  const [activeCategory, setActiveCategory] = useState('All Collection');
  const HOME_PRODUCTS = products.filter((p) => p.images.length > 0);

  const filteredProducts = (
    activeCategory === 'All Collection'
      ? HOME_PRODUCTS
      : HOME_PRODUCTS.filter((p) => CATEGORY_LABELS[p.category]?.toLowerCase() === activeCategory.toLowerCase())
  ).slice(0, featuredCount);

  // Collection carousel: native scroll-snap track with prev/next controls
  const carouselRef = useRef<HTMLDivElement>(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const updateCarouselControls = () => {
    const track = carouselRef.current;
    if (!track) return;
    setCanScrollPrev(track.scrollLeft > 4);
    setCanScrollNext(track.scrollLeft + track.clientWidth < track.scrollWidth - 4);
  };

  useEffect(() => {
    const track = carouselRef.current;
    if (!track) return;
    track.scrollTo({ left: 0 });
    updateCarouselControls();
    window.addEventListener('resize', updateCarouselControls);
    return () => window.removeEventListener('resize', updateCarouselControls);
  }, [activeCategory]);

  const scrollCarousel = (direction: 1 | -1) => {
    const track = carouselRef.current;
    if (!track) return;
    const slide = track.firstElementChild as HTMLElement | null;
    const step = slide ? slide.offsetWidth + 24 : track.clientWidth;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({ left: direction * step, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-store-canvas text-store-text-primary selection:bg-store-action-primary selection:text-white">
      <Header />

      <main id="main-content" tabIndex={-1} className="flex-1">
        <section
          aria-label="Hero Showcase"
          className="relative w-full overflow-hidden bg-primary-dark hero-viewport-height flex flex-col justify-end"
        >
          {/* Background video with poster layer (decorative, muted, loop) */}
          <HeroMedia />

          {/* Cinematic Scrim Gradients (Guarantee 100% WCAG 2.1 AA Contrast) */}
          <div className="absolute inset-0 hero-scrim-gradient z-10 pointer-events-none" />

          {/* Bottom-centred campaign caption, modelled on luxury house heroes
              (Louis Vuitton: 32px / 400 title + 16px text links; COS: 35px):
              the video carries the hero, the copy stays small. */}
          <div className="relative z-20 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pb-6 sm:pb-8 lg:pb-10">
            <div className="max-w-3xl mx-auto text-center">
              <h1 className="font-heading font-normal text-[clamp(1.75rem,1.5vw+1.25rem,2.5rem)] tracking-tight text-white leading-tight">
                <span className="block md:inline">
                  Architectural Form<span className="text-store-gold">.</span>
                </span>{' '}
                <span className="block md:inline">Pure Permanence.</span>
              </h1>

              <p className="mt-3 text-sm text-white/75 font-sans font-light leading-relaxed">
                Dense 500 GSM organic essentials, tailored <span className="whitespace-nowrap">on-demand.</span>
              </p>

              <div className="mt-5 sm:mt-6 flex items-center justify-center gap-6 sm:gap-10">
                <Link
                  href="/shop"
                  className="inline-flex items-center h-11 text-white font-sans font-medium text-xs tracking-luxury uppercase underline underline-offset-[6px] decoration-white/60 hover:decoration-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-gold focus-visible:ring-offset-4 focus-visible:ring-offset-primary-dark rounded-sm"
                >
                  Shop Collection
                </Link>
                <Link
                  href="/about"
                  className="inline-flex items-center h-11 text-white font-sans font-medium text-xs tracking-luxury uppercase underline underline-offset-[6px] decoration-white/60 hover:decoration-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-gold focus-visible:ring-offset-4 focus-visible:ring-offset-primary-dark rounded-sm"
                >
                  The Manifesto
                </Link>
              </div>
            </div>
          </div>

        </section>

        {philosophy}

        <section id="best-sellers" className="py-20 sm:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-b border-store-border">
          {/* Header Row: heading + intro on the left, shop link aligned to their baseline on the right */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-xl">
              <h2 className="font-heading text-[clamp(1.75rem,4vw+0.5rem,3rem)] font-medium tracking-tight text-store-text-primary">
                Explore the Collection
              </h2>
              <p className="mt-3 text-base text-store-text-secondary font-sans leading-relaxed">
                Hoodies, tees and everyday objects, each printed with the leaping deer after you order.
              </p>
            </div>

            <Link
              href="/shop"
              className="self-start md:self-auto shrink-0 inline-flex items-center gap-2 px-6 h-11 rounded-full bg-store-action-primary hover:bg-store-action-hover text-white font-sans font-medium text-xs tracking-wider uppercase transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-gold focus-visible:ring-offset-2"
            >
              <span>Let&apos;s Shop Now</span>
              <ShoppingBag size={14} aria-hidden="true" />
            </Link>
          </div>

          {/* Filter Pills matching Figma */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-10" role="tablist">
            {CATEGORY_PILLS.map((pill) => {
              const isActive = activeCategory === pill;
              return (
                <button
                  key={pill}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveCategory(pill)}
                  className={`px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-all duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-store-action-primary text-white shadow-xs'
                      : 'bg-transparent text-store-text-secondary border border-store-border hover:border-store-action-primary hover:text-store-text-primary'
                  }`}
                >
                  {pill}
                </button>
              );
            })}
          </div>

          {/* Collection carousel (same card as /shop) */}
          <div className="relative" role="region" aria-roledescription="carousel" aria-label="Collection products">
            <div
              ref={carouselRef}
              onScroll={updateCarouselControls}
              className="flex gap-6 overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth pb-2"
            >
              {filteredProducts.map((product, idx) => (
                <div
                  key={product.id}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${idx + 1} of ${filteredProducts.length}`}
                  className="snap-start shrink-0 basis-[85%] sm:basis-[calc((100%-1.5rem)/2)] lg:basis-[calc((100%-3rem)/3)]"
                >
                  <ProductCard product={product} />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-3 mt-8">
              <button
                type="button"
                aria-label="Previous products"
                onClick={() => scrollCarousel(-1)}
                disabled={!canScrollPrev}
                className="inline-flex items-center justify-center w-11 h-11 rounded-full border border-store-border text-store-text-primary transition-colors hover:border-store-action-primary hover:bg-store-action-primary hover:text-white disabled:opacity-30 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-gold"
              >
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next products"
                onClick={() => scrollCarousel(1)}
                disabled={!canScrollNext}
                className="inline-flex items-center justify-center w-11 h-11 rounded-full border border-store-border text-store-text-primary transition-colors hover:border-store-action-primary hover:bg-store-action-primary hover:text-white disabled:opacity-30 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-gold"
              >
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {expectSection}

        <section aria-label="Virtual fitting room" className="py-20 sm:py-28 border-b border-store-border">
          <VirtualFittingRoom />
        </section>

        {journalSection}

        <section className="relative overflow-hidden py-28 sm:py-36 bg-primary-dark text-white text-center">
          {/* Full-width below-fold video: attaches near the viewport, plays when visible */}
          <SectionVideo media={resolveOrderMedia()} />

          {/* Cinematic Scrim Gradient (Guarantee 100% WCAG Contrast) */}
          <div className="absolute inset-0 bg-primary-dark/65 hero-scrim-gradient z-1 pointer-events-none" />

          <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <h2 className="font-heading text-[clamp(1.75rem,4vw+0.5rem,3rem)] font-medium tracking-tight text-white leading-tight">
              Made When You Order It
            </h2>
            <p className="text-base sm:text-lg text-white/80 max-w-xl mx-auto leading-relaxed font-sans">
              Choose a piece and it is printed for you in Tiruppur. No warehouse, no leftovers.
            </p>
            <div className="pt-2">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2.5 px-8 h-12 rounded-full bg-white text-primary-dark font-sans font-semibold text-sm hover:bg-store-cream active:scale-95 transition-all shadow-lg"
              >
                <span>Shop the Collection</span>
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
