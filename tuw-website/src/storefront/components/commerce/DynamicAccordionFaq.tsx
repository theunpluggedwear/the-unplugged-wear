'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { ProductFaqItem } from '@storefront/lib/types';

export interface DynamicAccordionFaqProps {
  faqs?: ProductFaqItem[];
  title?: string;
  description?: string;
  className?: string;
}

/**
 * Product questions as thin-line rows, matching the Details / Care rows in
 * the buy panel. All closed to start; one open at a time.
 */
export default function DynamicAccordionFaq({
  faqs,
  title = 'Frequently asked questions',
  description,
  className = '',
}: DynamicAccordionFaqProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  if (!faqs || faqs.length === 0) return null;

  return (
    <section aria-labelledby="pdp-faq-heading" className={`my-16 pt-12 border-t border-store-card-border ${className}`}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start">
        <div className="lg:col-span-4 space-y-2">
          <h2 id="pdp-faq-heading" className="tuw-h2 text-store-charcoal">
            {title}
          </h2>
          {description && <p className="text-sm text-store-text-secondary leading-relaxed">{description}</p>}
        </div>

        <div className="lg:col-span-8 border-t border-store-card-border">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            const id = `pdp-faq-${idx}`;
            return (
              <div key={faq.id || idx} className="border-b border-store-card-border">
                <h3>
                  <button
                    type="button"
                    id={`${id}-trigger`}
                    aria-expanded={isOpen}
                    aria-controls={`${id}-panel`}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-full py-4 flex items-center justify-between gap-4 text-left text-sm font-medium text-store-charcoal cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-gold"
                  >
                    {faq.question}
                    <ChevronDown
                      size={16}
                      aria-hidden="true"
                      className={`shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : 'text-store-text-secondary'}`}
                    />
                  </button>
                </h3>
                {isOpen && (
                  <div id={`${id}-panel`} role="region" aria-labelledby={`${id}-trigger`} className="pb-4 text-sm text-store-text-secondary leading-relaxed">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
