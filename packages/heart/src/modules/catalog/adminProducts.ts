import 'server-only';
import { sql } from 'drizzle-orm';
import { getDb } from '../../platform/db/index.ts';
import { AppError } from '../../platform/errors/index.ts';
import { getSetting } from '../settings/index.ts';
import { isMadeToOrder } from '../inventory/index.ts';
import type { ProductInput } from './schemas.ts';
import { fromStatus, NO_COLOR, PARTNER_LABEL, rupees, UNCATEGORIZED, type Db } from './adminShared.ts';

export interface AdminVariant {
  id: string; color: string; size: string; sku: string; variantKey: string; price: number; priceOverridden?: true; stock: number; loadedStock: number;
  weight?: string; shippingWeight?: string; dimensions?: string;
}
export interface AdminProduct {
  id: string; name: string; slug: string; category: string; price: number; compareAtPrice?: number; stock: number;
  lowStockAt: number;
  madeToOrder: boolean; priceSpread: boolean; updatedAt: string;
  publicationStatus: 'published' | 'draft' | 'archived'; description: string; colors: string[]; sizes: string[];
  partner: ProductInput['partner']; soldCount: number; rating: number; images: string[];
  styleCode?: string; internalSerialNo?: number; hsnCode?: string;
}
export interface AdminProductDetail extends AdminProduct {
  basePrice: number; priceAdjustments?: Record<string, number>; variants: AdminVariant[];
  attributes: { name: string; values: string[]; builtin: boolean; displayType: 'pill' | 'swatch' | 'radio'; swatchHex: Record<string, string> }[];
  discounts: { id: string; discountType: 'percent' | 'fixed'; value: number; startsAt: string; endsAt: string; isActive: boolean }[];
  fabricGsm?: string; cut?: string; modelDims?: string; care?: string; weight?: string; shippingWeight?: string; dimensions?: string;
  gender?: NonNullable<ProductInput['gender']>; taxRate?: number; photoSettings?: ProductInput['photoSettings'];
  monogram?: { enabled: boolean; maxChars: number; upcharge: number };
  lowStockThreshold?: number; sizeChartId?: string; exchangePolicy: NonNullable<ProductInput['exchangePolicy']>; productKind: NonNullable<ProductInput['productKind']>;
  movements: { id: string; productId: string; variantId?: string; qtyChange: number; reason: string; qtyAfter: number; createdAt: string }[];
}

type Row = {
  id: string; name: string; slug: string; category: string | null; price: string; compare_at_price: string | null; status: keyof typeof fromStatus;
  description: string | null; partner_provider: string | null; style_code: string | null; internal_serial_no: number | null; hsn_code: string | null; updated_at: string; low_stock_threshold: number | null;
};

type VariantStats = { min: string | null; max: string | null; stock: number };

interface SummaryMaps {
  storeLowAt: number;
  vBy: Map<string, VariantStats>;
  soldBy: Map<string, number>;
  rateBy: Map<string, number>;
  imgBy: Map<string, string[]>;
  colorsBy: Map<string, string[]>;
  sizesBy: Map<string, string[]>;
}

function summaryPricing(p: Row, v: VariantStats | undefined) {
  return {
    price: rupees(v?.min ?? p.price),
    ...(p.compare_at_price ? { compareAtPrice: rupees(p.compare_at_price) } : {}),
    stock: v?.stock ?? 0,
    priceSpread: Boolean(v?.min && v.max && v.min !== v.max),
  };
}

function summaryOptionals(p: Row) {
  return {
    ...(p.style_code ? { styleCode: p.style_code } : {}),
    ...(p.internal_serial_no ? { internalSerialNo: p.internal_serial_no } : {}),
    ...(p.hsn_code ? { hsnCode: p.hsn_code } : {}),
  };
}

function partnerLabelOf(p: Row): AdminProduct['partner'] {
  return PARTNER_LABEL[p.partner_provider ?? ''] ?? 'Custom Atelier';
}

function toSummary(p: Row, maps: SummaryMaps): AdminProduct {
  return {
    id: p.id, name: p.name, slug: p.slug, category: p.category ?? UNCATEGORIZED,
    ...summaryPricing(p, maps.vBy.get(p.id)),
    lowStockAt: p.low_stock_threshold ?? maps.storeLowAt, madeToOrder: isMadeToOrder(p.partner_provider),
    updatedAt: new Date(p.updated_at).toISOString(), publicationStatus: fromStatus[p.status], description: p.description ?? '',
    colors: maps.colorsBy.get(p.id) ?? [NO_COLOR], sizes: maps.sizesBy.get(p.id) ?? [],
    partner: partnerLabelOf(p),
    soldCount: maps.soldBy.get(p.id) ?? 0, rating: maps.rateBy.get(p.id) ?? 0, images: maps.imgBy.get(p.id) ?? [],
    ...summaryOptionals(p),
  };
}

async function summaries(db: Db, only?: string[]): Promise<AdminProduct[]> {
  const filter = only ? sql`AND p.id IN (${sql.join(only.map((i) => sql`${i}::uuid`), sql`, `)})` : sql``;
  const [storeLowAt, products, variants, links, images, sold, ratings] = await Promise.all([
    getSetting('inventory.low_stock_threshold', db),
    db.execute<Row>(sql`SELECT p.id, p.name, p.slug, c.name AS category, p.price, p.compare_at_price, p.status, p.description, p.partner_provider,
        p.style_code, p.internal_serial_no, p.hsn_code, p.updated_at, p.low_stock_threshold
      FROM products p LEFT JOIN categories c ON c.id = p.category_id AND c.deleted_at IS NULL
      WHERE p.deleted_at IS NULL ${filter} ORDER BY p.created_at DESC, p.id DESC`),
    db.execute<{ product_id: string; min: string | null; max: string | null; stock: number }>(sql`
      SELECT v.product_id, min(v.price) AS min, max(v.price) AS max, coalesce(sum(v.stock), 0)::int AS stock
      FROM product_variants v JOIN products p ON p.id = v.product_id AND p.deleted_at IS NULL WHERE v.is_active ${filter} GROUP BY v.product_id`),
    db.execute<{ product_id: string; slug: string; value: string }>(sql`
      SELECT DISTINCT ON (pvav.product_id, d.slug, av.id) pvav.product_id, d.slug, av.value, lv.position
      FROM product_variant_attribute_values pvav
      JOIN product_variants v ON v.id = pvav.variant_id AND v.is_active
      JOIN products p ON p.id = pvav.product_id AND p.deleted_at IS NULL
      JOIN attribute_definitions d ON d.id = pvav.definition_id
      JOIN attribute_values av ON av.id = pvav.value_id
      JOIN product_attribute_link_values lv ON lv.product_id = pvav.product_id AND lv.definition_id = pvav.definition_id AND lv.value_id = pvav.value_id
      WHERE true ${filter} ORDER BY pvav.product_id, d.slug, av.id`),
    db.execute<{ product_id: string; url: string }>(sql`SELECT i.product_id, i.url FROM product_images i JOIN products p ON p.id = i.product_id AND p.deleted_at IS NULL
      WHERE true ${filter} ORDER BY i.product_id, i.is_primary DESC, i.sort_order, i.created_at`),
    db.execute<{ product_id: string; n: number }>(sql`SELECT oi.product_id, sum(oi.qty)::int AS n FROM order_items oi JOIN products p ON p.id = oi.product_id WHERE true ${filter} GROUP BY oi.product_id`),
    db.execute<{ product_id: string; r: string }>(sql`SELECT rv.product_id, avg(rv.rating)::numeric(3,1) AS r FROM reviews rv JOIN products p ON p.id = rv.product_id WHERE rv.is_approved ${filter} GROUP BY rv.product_id`),
  ]);
  const vBy = new Map(variants.rows.map((v) => [v.product_id, v]));
  const soldBy = new Map(sold.rows.map((s) => [s.product_id, s.n]));
  const rateBy = new Map(ratings.rows.map((r) => [r.product_id, Number(r.r)]));
  const imgBy = new Map<string, string[]>();
  for (const i of images.rows) imgBy.set(i.product_id, [...(imgBy.get(i.product_id) ?? []), i.url]);
  const linkRows = [...links.rows].sort((a, b) => Number((a as unknown as { position: number }).position) - Number((b as unknown as { position: number }).position));
  const colorsBy = new Map<string, string[]>();
  const sizesBy = new Map<string, string[]>();
  for (const l of linkRows) {
    const map = l.slug === 'color' ? colorsBy : sizesBy;
    map.set(l.product_id, [...(map.get(l.product_id) ?? []), l.value]);
  }
  const maps: SummaryMaps = { storeLowAt, vBy, soldBy, rateBy, imgBy, colorsBy, sizesBy };
  return products.rows.map((p) => toSummary(p, maps));
}

export const adminListProducts = (): Promise<AdminProduct[]> => summaries(getDb());

type FullRow = {
  base_price: string | null; fabric_spec: string | null; cut: string | null; model_dims: string | null;
  care_instructions: string | null; weight_g: number | null; shipping_weight_g: number | null; dimensions: string | null;
  gender: AdminProductDetail['gender'] | null; tax_rate: string | null; photo_settings: Record<string, unknown>;
  monogram_enabled: boolean; monogram_max_chars: number; monogram_upcharge: string; size_chart_id: string | null;
  exchange_policy: AdminProductDetail['exchangePolicy']; product_kind: AdminProductDetail['productKind'];
  low_stock_threshold: number | null;
};
type VariantDetailRow = {
  id: string; sku: string; variant_key: string; price: string; price_overridden: boolean; stock: number;
  weight_g: number | null; shipping_weight_g: number | null; dimensions: string | null;
};
type LinkRow = {
  slug: string; name: string; is_variant_axis: boolean; display_type: 'pill' | 'swatch' | 'radio';
  value: string; swatch_hex: string | null; price_adjustment: string | null;
};

function priceAdjustmentsOf(rows: LinkRow[]): Record<string, number> {
  const adjustments: Record<string, number> = {};
  for (const l of rows) {
    if (!l.price_adjustment || Number(l.price_adjustment) === 0) continue;
    if (l.slug === 'color') adjustments[`Color:${l.value}`] = rupees(l.price_adjustment);
    else if (l.is_variant_axis) adjustments[`Size:${l.value}`] = rupees(l.price_adjustment);
  }
  return adjustments;
}

function variantPhysFields(v: VariantDetailRow) {
  return {
    ...(v.weight_g ? { weight: String(v.weight_g) } : {}),
    ...(v.shipping_weight_g ? { shippingWeight: String(v.shipping_weight_g) } : {}),
    ...(v.dimensions ? { dimensions: v.dimensions } : {}),
  };
}

function toVariantRow(
  v: VariantDetailRow,
  valuesOf: Map<string, Map<string, string>>,
  base: number,
  adjustments: Record<string, number>
): AdminVariant {
  const vals = valuesOf.get(v.id) ?? new Map<string, string>();
  const color = vals.get('color') ?? NO_COLOR;
  const size = [...vals.entries()].find(([k]) => k !== 'color')?.[1] ?? '';
  const price = rupees(v.price);
  const derived = Math.round((base + (adjustments[`Color:${color}`] ?? 0) + (adjustments[`Size:${size}`] ?? 0)) * 100) / 100;
  return {
    id: v.id, color, size, sku: v.sku, variantKey: v.variant_key, price, stock: v.stock, loadedStock: v.stock,
    ...(v.price_overridden || derived !== price ? { priceOverridden: true as const } : {}),
    ...variantPhysFields(v),
  };
}

function customAttributesOf(rows: LinkRow[]): AdminProductDetail['attributes'] {
  const custom = new Map<string, AdminProductDetail['attributes'][number]>();
  for (const l of rows.filter((x) => !x.is_variant_axis)) {
    const a = custom.get(l.name) ?? { name: l.name, values: [] as string[], builtin: l.slug === 'placements', displayType: l.display_type, swatchHex: {} };
    a.values.push(l.value);
    if (l.swatch_hex) a.swatchHex[l.value] = l.swatch_hex;
    custom.set(l.name, a);
  }
  return [...custom.values()];
}

function colorHexOf(rows: LinkRow[]): Record<string, string> {
  const hex: Record<string, string> = {};
  for (const l of rows) if (l.slug === 'color' && l.swatch_hex) hex[l.value] = l.swatch_hex;
  return hex;
}

function specFields(p: FullRow) {
  return {
    ...(p.fabric_spec ? { fabricGsm: p.fabric_spec } : {}),
    ...(p.cut ? { cut: p.cut } : {}),
    ...(p.model_dims ? { modelDims: p.model_dims } : {}),
    ...(p.care_instructions ? { care: p.care_instructions } : {}),
    ...(p.gender ? { gender: p.gender } : {}),
    ...(p.tax_rate ? { taxRate: Number(p.tax_rate) } : {}),
  };
}

function photoSettingsOf(p: FullRow): ProductInput['photoSettings'] | undefined {
  const photo = p.photo_settings as Record<string, unknown> | null;
  if (!photo || !('layout' in photo)) return undefined;
  return photo as ProductInput['photoSettings'];
}

function mediaFields(p: FullRow) {
  const photoSettings = photoSettingsOf(p);
  return {
    ...(p.weight_g ? { weight: String(p.weight_g) } : {}),
    ...(p.shipping_weight_g ? { shippingWeight: String(p.shipping_weight_g) } : {}),
    ...(p.dimensions ? { dimensions: p.dimensions } : {}),
    ...(photoSettings ? { photoSettings } : {}),
    ...(p.monogram_enabled ? { monogram: { enabled: true, maxChars: p.monogram_max_chars, upcharge: rupees(p.monogram_upcharge) } } : {}),
    ...(p.size_chart_id ? { sizeChartId: p.size_chart_id } : {}),
    ...(p.low_stock_threshold !== null ? { lowStockThreshold: p.low_stock_threshold } : {}),
  };
}

export async function adminGetProduct(id: string, db: Db = getDb()): Promise<AdminProductDetail> {
  const [summary] = await summaries(db, [id]);
  if (!summary) throw new AppError('NOT_FOUND', 'That product does not exist.');
  const [full, variants, values, links, discounts, movements] = await Promise.all([
    db.execute<FullRow>(sql`
      SELECT base_price, fabric_spec, cut, model_dims, care_instructions, weight_g, shipping_weight_g, dimensions, gender, tax_rate, photo_settings, monogram_enabled, monogram_max_chars, monogram_upcharge, size_chart_id, exchange_policy, product_kind, low_stock_threshold FROM products WHERE id = ${id}`),
    db.execute<VariantDetailRow>(sql`
      SELECT id, sku, variant_key, price, price_overridden, stock, weight_g, shipping_weight_g, dimensions FROM product_variants WHERE product_id = ${id} AND is_active ORDER BY created_at, id`),
    db.execute<{ variant_id: string; slug: string; value: string }>(sql`
      SELECT pvav.variant_id, d.slug, av.value FROM product_variant_attribute_values pvav JOIN attribute_definitions d ON d.id = pvav.definition_id JOIN attribute_values av ON av.id = pvav.value_id WHERE pvav.product_id = ${id}`),
    db.execute<LinkRow>(sql`
      SELECT d.slug, d.name, l.is_variant_axis, d.display_type, av.value, av.swatch_hex, lv.price_adjustment
      FROM product_attribute_links l JOIN attribute_definitions d ON d.id = l.definition_id
      JOIN product_attribute_link_values lv ON lv.product_id = l.product_id AND lv.definition_id = l.definition_id
      JOIN attribute_values av ON av.id = lv.value_id WHERE l.product_id = ${id} ORDER BY lv.position, av.position`),
    db.execute<{ id: string; discount_type: 'percent' | 'fixed'; value: string; starts_at: string; ends_at: string; is_active: boolean }>(sql`SELECT id, discount_type, value, starts_at, ends_at, is_active FROM product_discounts WHERE product_id = ${id} ORDER BY starts_at`),
    db.execute<{ id: string; variant_id: string | null; qty_change: number; reason: string; qty_after: number; created_at: string }>(sql`SELECT id, variant_id, qty_change, reason, qty_after, created_at FROM stock_movements WHERE product_id = ${id} ORDER BY created_at DESC LIMIT 100`),
  ]);
  const p = full.rows[0]!;
  const valuesOf = new Map<string, Map<string, string>>();
  for (const v of values.rows) {
    const perVariant = valuesOf.get(v.variant_id) ?? new Map<string, string>();
    perVariant.set(v.slug, v.value);
    valuesOf.set(v.variant_id, perVariant);
  }
  const base = rupees(p.base_price ?? summary.price);
  const adjustments = priceAdjustmentsOf(links.rows);
  return {
    ...summary, basePrice: base, ...(Object.keys(adjustments).length ? { priceAdjustments: adjustments } : {}),
    variants: variants.rows.map((v) => toVariantRow(v, valuesOf, base, adjustments)),
    attributes: [
      { name: 'Color', values: summary.colors, builtin: true, displayType: 'swatch', swatchHex: colorHexOf(links.rows) },
      { name: 'Size', values: summary.sizes, builtin: true, displayType: 'pill', swatchHex: {} },
      ...customAttributesOf(links.rows),
    ],
    discounts: discounts.rows.map((d) => ({ id: d.id, discountType: d.discount_type, value: rupees(d.value), startsAt: new Date(d.starts_at).toISOString(), endsAt: new Date(d.ends_at).toISOString(), isActive: d.is_active })),
    ...specFields(p),
    ...mediaFields(p),
    exchangePolicy: p.exchange_policy, productKind: p.product_kind,
    movements: movements.rows.map((m) => ({ id: m.id, productId: id, ...(m.variant_id ? { variantId: m.variant_id } : {}), qtyChange: m.qty_change, reason: m.reason, qtyAfter: m.qty_after, createdAt: new Date(m.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) })),
  };
}
