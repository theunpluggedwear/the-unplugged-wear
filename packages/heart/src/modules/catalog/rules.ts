
export const UNCATEGORIZED_CATEGORY = 'Uncategorized';


export interface ParsedComparePrice {
  value?: number;
  error?: string;
}

export function parseCompareAtPrice(raw: string, sellingPrice: number): ParsedComparePrice {
  const trimmed = raw.trim();
  if (trimmed === '') return {};

  const amount = Number(trimmed);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { error: 'Enter a valid amount, or leave it empty.' };
  }
  if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
    return { error: 'Set a valid selling price first.' };
  }
  if (amount <= sellingPrice) {
    return { error: `Must be higher than the selling price (₹${sellingPrice.toFixed(2)}).` };
  }

  return { value: Math.round(amount * 100) / 100 };
}

export type AttributeDisplayType = 'pill' | 'swatch' | 'radio';

export const ATTRIBUTE_DISPLAY_OPTIONS: ReadonlyArray<{
  value: AttributeDisplayType;
  label: string;
}> = [
  { value: 'pill', label: 'Pill' },
  { value: 'swatch', label: 'Color swatch' },
  { value: 'radio', label: 'Radio select' },
];

export function normalizeAttributeDisplayType(value: unknown): AttributeDisplayType {
  return value === 'swatch' || value === 'radio' ? value : 'pill';
}

export function attributeDisplayLabel(value: AttributeDisplayType): string {
  if (value === 'swatch') return 'Color swatch';
  if (value === 'radio') return 'Radio select';
  return 'Pill';
}



export type LegacyCollection<C> = C & { productIds: string[]; productCount?: number };

export function collectionCount(collection: { productIds: string[] }): number {
  return Array.isArray(collection.productIds) ? collection.productIds.length : 0;
}

export function resolveCollectionProducts<P extends { id: string }>(
  collection: { productIds: string[] },
  products: P[],
): P[] {
  if (!Array.isArray(collection.productIds) || collection.productIds.length === 0) return [];
  const byId = new Map(products.map((p) => [p.id, p]));
  const resolved: P[] = [];
  for (const id of collection.productIds) {
    const product = byId.get(id);
    if (product) resolved.push(product);
  }
  return resolved;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug);
}

export function isSlugTaken(
  slug: string,
  collections: { id: string; slug: string }[],
  excludeId?: string,
): boolean {
  const normalized = slug.trim().toLowerCase();
  return collections.some((c) => c.id !== excludeId && c.slug.toLowerCase() === normalized);
}

export function normalizeCollection<C extends { productIds: string[] }>(
  raw: LegacyCollection<C>,
  validProductIds?: ReadonlySet<string>,
): C {
  const { productCount: _legacyCount, ...rest } = raw;
  const ids = Array.isArray(raw.productIds) ? raw.productIds : [];
  const seen = new Set<string>();
  const productIds: string[] = [];
  for (const id of ids) {
    if (typeof id !== 'string' || id === '' || seen.has(id)) continue;
    if (validProductIds && !validProductIds.has(id)) continue;
    seen.add(id);
    productIds.push(id);
  }
  return { ...rest, productIds } as unknown as C;
}

export function nextCollectionId(collections: { id: string }[]): string {
  const max = collections.reduce((current, c) => {
    const n = Number.parseInt(c.id.replace(/\D+/g, ''), 10);
    return Number.isFinite(n) ? Math.max(current, n) : current;
  }, 0);
  return `COL-${String(max + 1).padStart(2, '0')}`;
}

export function uniqueSlug(
  base: string,
  collections: { id: string; slug: string }[],
  excludeId?: string,
): string {
  const root = slugify(base) || 'collection';
  if (!isSlugTaken(root, collections, excludeId)) return root;
  let suffix = 2;
  while (isSlugTaken(`${root}-${suffix}`, collections, excludeId)) suffix += 1;
  return `${root}-${suffix}`;
}
