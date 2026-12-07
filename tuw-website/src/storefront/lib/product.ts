import type { Product, ProductType } from './types';

export const RETURN_WINDOW_DAYS = 7;

export const CATEGORY_LABELS: Record<Product['category'], string> = {
  hoodies: 'Hoodies & Sweats',
  tees: 'T-shirts & Tops',
  pants: 'Joggers & Bottoms',
  jackets: 'Jackets',
  kids: 'Kids',
  mugs: 'Drinkware',
  accessories: 'Accessories',
  capsules: 'Capsules',
};

export function productTypeOf(product: Product): ProductType {
  if (product.productType) return product.productType;
  if (product.category === 'kids') return 'kids-apparel';
  if (product.category === 'mugs' || product.slug.includes('mug')) return 'drinkware';
  if (product.category === 'accessories') return product.slug.includes('tote') ? 'bag' : 'home';
  return 'apparel';
}

export const isWearable = (type: ProductType) =>
  type === 'apparel' || type === 'kids-apparel' || type === 'pet';

export function variantLabelOf(product: Product): string {
  if (product.variantLabel) return product.variantLabel;
  const type = productTypeOf(product);
  if (type === 'kids-apparel') return 'Age';
  if (type === 'drinkware') return 'Capacity';
  return isWearable(type) ? 'Size' : 'Option';
}

export const isPlaceholderImage = (alt: string) => /^placeholder/i.test(alt);

export function relatedProductsFor(product: Product, catalogue: Product[], count = 4): Product[] {
  const others = catalogue.filter((p) => p.id !== product.id && p.publicationStatus !== 'draft');
  const score = (p: Product) =>
    (p.category === product.category ? 4 : 0) +
    (p.audience?.some((a) => product.audience?.includes(a)) ? 2 : 0) +
    (p.images.length > 0 ? 1 : 0);
  return others
    .map((p, idx) => ({ p, s: score(p), idx }))
    .sort((a, b) => b.s - a.s || a.idx - b.idx)
    .slice(0, count)
    .map(({ p }) => p);
}

const addBusinessDays = (from: Date, days: number) => {
  const date = new Date(from);
  let added = 0;
  while (added < days) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0) added += 1;
  }
  return date;
};

export function deliveryEstimate(pin: string, today = new Date()) {
  if (!/^[1-8]\d{5}$/.test(pin)) return null;
  return {
    earliest: addBusinessDays(today, 2 + 3),
    latest: addBusinessDays(today, 3 + 6),
  };
}

export interface ShopFilter {
  audience?: 'men' | 'women' | 'kids' | undefined;
  category?: Product['category'] | undefined;
  type?: ProductType | undefined;
  q?: string[] | undefined;
  isNew?: boolean | undefined;
}

export function matchesShopFilter(product: Product, filter: ShopFilter): boolean {
  if (product.publicationStatus === 'draft') return false;
  if (filter.audience) {
    const forKids = filter.audience === 'kids' && product.category === 'kids';
    if (!forKids && !product.audience?.includes(filter.audience)) return false;
  }
  if (filter.category && product.category !== filter.category) return false;
  if (filter.type && productTypeOf(product) !== filter.type) return false;
  if (filter.isNew && !product.isNew) return false;
  if (filter.q?.length) {
    const title = product.title.toLowerCase();
    if (!filter.q.some((word) => title.includes(word.toLowerCase()))) return false;
  }
  return true;
}

export function shopHref(filter: ShopFilter): string {
  const params = new URLSearchParams();
  if (filter.audience) params.set('audience', filter.audience);
  if (filter.category) params.set('category', filter.category);
  if (filter.type) params.set('type', filter.type);
  if (filter.q?.length) params.set('q', filter.q.join(','));
  if (filter.isNew) params.set('new', '1');
  const query = params.toString();
  return query ? `/shop?${query}` : '/shop';
}

export const categoryLabel = (category: string): string =>
  CATEGORY_LABELS[category as Product['category']] ?? category.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

export const hasPriceTiers = (p: Product): boolean => p.sizes.some((s) => s.priceINR !== undefined);

export const sizePriceINR = (p: Product, size?: string | null): number =>
  p.sizes.find((s) => s.size === size)?.priceINR ?? p.priceINR;

export const priceLabel = (p: Product): string =>
  `${hasPriceTiers(p) ? 'From ' : ''}₹${p.priceINR.toLocaleString('en-IN')}`;