import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SITE_ORIGIN,
  absoluteUrl,
  buildSitemapEntries,
  getSiteOrigin,
  productJsonLd,
  serializeJsonLd,
} from '../src/storefront/lib/seo.ts';

describe('site origin', () => {
  test('falls back to the production origin when unset or invalid', () => {
    assert.equal(getSiteOrigin({}), DEFAULT_SITE_ORIGIN);
    assert.equal(getSiteOrigin({ APP_URL: 'not a url' }), DEFAULT_SITE_ORIGIN);
  });

  test('localhost env is honoured locally but replaced in production', () => {
    assert.equal(
      getSiteOrigin({ APP_URL: 'http://localhost:3007', NODE_ENV: 'development' }),
      'http://localhost:3007',
    );
    assert.equal(
      getSiteOrigin({ APP_URL: 'http://localhost:3007', NODE_ENV: 'production' }),
      DEFAULT_SITE_ORIGIN,
    );
  });

  test('configured production origin wins and trailing slashes are trimmed', () => {
    assert.equal(
      getSiteOrigin({ APP_URL: 'https://www.theunpluggedwear.com/', NODE_ENV: 'production' }),
      'https://www.theunpluggedwear.com',
    );
  });

  test('absolute URLs pass through untouched', () => {
    assert.equal(absoluteUrl('https://images.example.com/a.jpg?x=1'), 'https://images.example.com/a.jpg?x=1');
    assert.equal(absoluteUrl('/shop?a=1', 'https://www.theunpluggedwear.com'), 'https://www.theunpluggedwear.com/shop?a=1');
  });
});

describe('JSON-LD serialization', () => {
  test('escapes script-breakout sequences and round-trips', () => {
    const payload = { name: '</script><script>alert(1)</script> & "quoted"' };
    const serialized = serializeJsonLd(payload);
    assert.ok(!serialized.includes('</script>'));
    assert.ok(serialized.includes('\\u003c'));
    assert.deepEqual(JSON.parse(serialized), payload);
  });
});

describe('sitemap entries', () => {
  const entries = buildSitemapEntries({
    origin: DEFAULT_SITE_ORIGIN,
    products: [
      { slug: 'everyday-hoodie' },
      { slug: 'draft-hoodie', publicationStatus: 'draft' },
      { slug: 'old-hoodie', publicationStatus: 'archived' },
      { slug: 'everyday-hoodie' },
    ],
    collections: [{ slug: 'everyday-tees' }],
    posts: [{ slug: 'choosing-our-blanks', updatedAt: '2026-11-01T00:00:00.000Z' }],
  });
  const urls = entries.map((e) => e.url);

  test('includes static routes, collections, published products and posts once', () => {
    assert.ok(urls.includes('https://www.theunpluggedwear.com/'));
    assert.ok(urls.includes('https://www.theunpluggedwear.com/shop'));
    assert.ok(urls.includes('https://www.theunpluggedwear.com/collections/everyday-tees'));
    assert.ok(urls.includes('https://www.theunpluggedwear.com/products/everyday-hoodie'));
    assert.ok(urls.includes('https://www.theunpluggedwear.com/journal/choosing-our-blanks'));
    assert.equal(urls.filter((u) => u.endsWith('/products/everyday-hoodie')).length, 1);
  });

  test('excludes drafts and archives; post dates are real, products get none', () => {
    assert.ok(!urls.some((u) => u.includes('draft-hoodie') || u.includes('old-hoodie')));
    const post = entries.find((e) => e.url.endsWith('/journal/choosing-our-blanks'));
    assert.equal(post.lastModified.toISOString(), '2026-11-01T00:00:00.000Z');
    const product = entries.find((e) => e.url.endsWith('/products/everyday-hoodie'));
    assert.equal(product.lastModified, undefined);
  });

  test('never lists private or workflow routes', () => {
    for (const banned of ['/cart', '/checkout', '/account', '/login', '/search']) {
      assert.ok(!urls.some((u) => new URL(u).pathname.startsWith(banned)), banned);
    }
  });
});

describe('product structured data', () => {
  const base = {
    id: 'p1',
    title: 'Everyday Pullover Hoodie',
    slug: 'everyday-pullover-hoodie',
    category: 'hoodies',
    description: 'A relaxed hoodie.',
    priceINR: 3899,
    images: [
      { url: '/images/hoodie-front.jpg', alt: 'Everyday Pullover Hoodie front' },
      { url: '/images/placeholder.jpg', alt: 'Placeholder image' },
    ],
    sizes: [{ size: 'M', priceINR: 3899, inStock: true }],
  };

  test('single-price product emits Offer with absolute urls and no placeholder imagery', () => {
    const [product] = productJsonLd(base, 'Hoodies', null, DEFAULT_SITE_ORIGIN);
    assert.equal(product['@type'], 'Product');
    assert.equal(product.offers['@type'], 'Offer');
    assert.equal(product.offers.price, '3899.00');
    assert.equal(product.offers.priceCurrency, 'INR');
    assert.equal(product.offers.availability, 'https://schema.org/InStock');
    assert.deepEqual(product.image, ['https://www.theunpluggedwear.com/images/hoodie-front.jpg']);
    assert.equal(product.aggregateRating, undefined);
  });

  test('multi-price product emits AggregateOffer across sizes', () => {
    const [product] = productJsonLd(
      { ...base, sizes: [{ size: 'M', priceINR: 3899, inStock: true }, { size: 'L', priceINR: 3999, inStock: true }] },
      'Hoodies',
      { average: 4.6, count: 12 },
      DEFAULT_SITE_ORIGIN,
    );
    assert.equal(product.offers['@type'], 'AggregateOffer');
    assert.equal(product.offers.lowPrice, '3899.00');
    assert.equal(product.offers.highPrice, '3999.00');
    assert.equal(product.offers.offerCount, 2);
    assert.equal(product.aggregateRating.ratingValue, '4.6');
    assert.equal(product.aggregateRating.reviewCount, 12);
  });

  test('fully out-of-stock sizes report OutOfStock, never invented availability', () => {
    const [product] = productJsonLd(
      { ...base, sizes: [{ size: 'M', priceINR: 3899, inStock: false }] },
      'Hoodies',
      null,
      DEFAULT_SITE_ORIGIN,
    );
    assert.equal(product.offers.availability, 'https://schema.org/OutOfStock');
  });

  test('breadcrumb mirrors the visible navigation hierarchy', () => {
    const [, breadcrumb] = productJsonLd(base, 'Hoodies', null, DEFAULT_SITE_ORIGIN);
    assert.equal(breadcrumb['@type'], 'BreadcrumbList');
    assert.deepEqual(
      breadcrumb.itemListElement.map((item) => item.item),
      [
        'https://www.theunpluggedwear.com/',
        'https://www.theunpluggedwear.com/shop',
        'https://www.theunpluggedwear.com/shop?category=hoodies',
        'https://www.theunpluggedwear.com/products/everyday-pullover-hoodie',
      ],
    );
    assert.equal(breadcrumb.itemListElement[3].name, 'Everyday Pullover Hoodie');
  });
});
