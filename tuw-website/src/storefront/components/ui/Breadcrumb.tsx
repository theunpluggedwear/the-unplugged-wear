import React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbProps {
  items: BreadcrumbItem[];
  className?: string;
}

/**
 * Always one line: earlier steps keep their full width, the current page
 * (already the page title) shortens with an ellipsis when space runs out.
 */
export default function Breadcrumb({ items, className = '' }: BreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumbs" className={className}>
      <ol className="flex items-center gap-2 min-w-0 text-xs uppercase tracking-wider text-store-muted font-medium whitespace-nowrap">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={index} className={`flex items-center gap-2 ${isLast ? 'min-w-0' : 'shrink-0'}`}>
              {index > 0 && <ChevronRight size={12} aria-hidden="true" className="text-store-card-border shrink-0" />}
              {item.href && !isLast ? (
                <Link href={item.href} className="inline-flex items-center min-h-6 hover:text-store-charcoal transition-colors">
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className={`block truncate ${isLast ? 'text-store-charcoal font-semibold' : ''}`}
                  title={item.label}
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
