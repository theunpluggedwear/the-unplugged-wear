import 'server-only';
import { sql } from 'drizzle-orm';
import { getDb, type Transaction } from '../../platform/db/index.ts';
import { AppError } from '../../platform/errors/index.ts';
import { toPaise } from '../../platform/money/index.ts';
import { getFeaturePlugin } from '../../platform/plugins/index.ts';
import type { PersonalizationPort } from '../../platform/plugins/personalization.ts';
import { variantKey } from './planner.ts';

export async function findVariantId(productId: string, color: string | undefined, size: string | undefined): Promise<string | null> {
  const { rows } = await getDb().execute<{ id: string; variant_key: string }>(sql`SELECT id, variant_key FROM product_variants WHERE product_id = ${productId} AND is_active`);
  if (!size || size === 'One size') return rows.length === 1 ? rows[0]!.id : null;
  const wanted = [variantKey(color ?? null, size), variantKey(null, size)];
  const match = wanted.map((key) => rows.find((r) => r.variant_key === key)).find(Boolean);
  if (!match) throw new AppError('NOT_FOUND', 'That option is not available.');
  return match.id;
}

export interface CartSnapshot {
  productId: string; publicId: string; variantId: string; name: string; slug: string;
  image: string | null; color: string | null; size: string; label: string; unitPaise: number; monogram: { maxChars: number } | null; productKind: 'physical' | 'gift_card';
}

export async function resolveProductRef(ref: string): Promise<{ id: string; publicId: string } | null> {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref);
  const { rows } = await getDb().execute<{ id: string; external_id: string | null }>(sql`
    SELECT id, external_id FROM products WHERE deleted_at IS NULL AND status = 'active' AND (${isUuid ? sql`id = ${ref}::uuid OR ` : sql``}external_id = ${ref}) LIMIT 1`);
  return rows[0] ? { id: rows[0].id, publicId: rows[0].external_id ?? rows[0].id } : null;
}

type ProductRow = { name: string; slug: string; product_kind: string; monogram_enabled: boolean; monogram_max_chars: number };
type SnapshotImage = { url: string; color: string | null };

function imageFor(images: SnapshotImage[], chosenColor: string | null): string | null {
  const byColor = images.find((i) => chosenColor && i.color?.toLowerCase() === chosenColor.toLowerCase());
  return byColor?.url ?? images[0]?.url ?? null;
}

function monogramOf(p: ProductRow): CartSnapshot['monogram'] {
  return (getFeaturePlugin<PersonalizationPort>('personalization')?.productCapability(p) ?? {}).monogram ?? null;
}

export async function cartSnapshot(ref: string, color: string | undefined, size: string | undefined): Promise<CartSnapshot> {
  const product = await resolveProductRef(ref);
  if (!product) throw new AppError('NOT_FOUND', 'That product is not available.');
  const variantId = await findVariantId(product.id, color, size);
  if (!variantId) throw new AppError('VALIDATION_FAILED', 'Choose a size first.', [{ field: 'size', message: 'Choose a size first.' }]);
  const db = getDb();
  const [{ rows: [p] }, { rows: [v] }, { rows: images }] = await Promise.all([
    db.execute<ProductRow>(sql`SELECT name, slug, product_kind, monogram_enabled, monogram_max_chars FROM products WHERE id = ${product.id}`),
    db.execute<{ price: string; color: string | null; size: string | null }>(sql`
      SELECT v.price,
        (SELECT av.value FROM product_variant_attribute_values x JOIN attribute_definitions d ON d.id = x.definition_id JOIN attribute_values av ON av.id = x.value_id WHERE x.variant_id = v.id AND d.slug = 'color') AS color,
        (SELECT av.value FROM product_variant_attribute_values x JOIN attribute_definitions d ON d.id = x.definition_id JOIN attribute_values av ON av.id = x.value_id WHERE x.variant_id = v.id AND d.slug <> 'color' LIMIT 1) AS size
      FROM product_variants v WHERE v.id = ${variantId}`),
    db.execute<SnapshotImage>(sql`
      SELECT i.url, av.value AS color FROM product_images i LEFT JOIN attribute_values av ON av.id = i.color_value_id
      WHERE i.product_id = ${product.id} ORDER BY i.is_primary DESC, i.sort_order, i.created_at`),
  ]);
  const chosenColor = v!.color;
  const chosenSize = v!.size ?? size ?? 'One size';
  const image = imageFor(images, chosenColor);
  return {
    productId: product.id, publicId: product.publicId, variantId, name: p!.name, slug: p!.slug, image, color: chosenColor, size: chosenSize,
    label: [chosenColor, chosenSize].filter(Boolean).join(' / ').slice(0, 150), unitPaise: toPaise(v!.price),
    monogram: monogramOf(p!),
    productKind: p!.product_kind === 'gift_card' ? 'gift_card' : 'physical',
  };
}

export async function orderLineFacts(db: Pick<Transaction, 'execute'>, variantIds: string[]): Promise<Map<string, { sku: string; taxRate: number | null; exchangePolicy: 'defects_only' | 'exchangeable' | 'none' }>> {
  if (!variantIds.length) return new Map();
  const { rows } = await db.execute<{ id: string; sku: string; tax_rate: string | null; exchange_policy: 'defects_only' | 'exchangeable' | 'none' }>(sql`
    SELECT v.id, v.sku, p.tax_rate, p.exchange_policy FROM product_variants v JOIN products p ON p.id = v.product_id
    WHERE v.id IN (${sql.join([...new Set(variantIds)].map((i) => sql`${i}::uuid`), sql`, `)})`);
  return new Map(rows.map((r) => [r.id, { sku: r.sku, taxRate: r.tax_rate === null ? null : Number(r.tax_rate), exchangePolicy: r.exchange_policy }]));
}
