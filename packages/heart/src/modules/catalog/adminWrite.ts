import 'server-only';
import { sql } from 'drizzle-orm';
import { withTransaction, type Transaction } from '../../platform/db/index.ts';
import { AppError } from '../../platform/errors/index.ts';
import { recordAudit } from '../../platform/audit/index.ts';
import { uuidv7 } from '../../platform/ids/index.ts';
import { toPaise, toRupees } from '../../platform/money/index.ts';
import { ensureAttributeValues, records, textArray } from './import.ts';
import { adjustStock, syncProductStock } from '../inventory/index.ts';
import { skuPart, slugify, variantKey } from './planner.ts';
import type { ProductInput } from './schemas.ts';
import { field, grams, NO_COLOR, PARTNER_SLUG, toStatus, UNCATEGORIZED, uniqueConflict, type Db } from './adminShared.ts';
import { adminGetProduct, type AdminProductDetail } from './adminProducts.ts';

async function resolveCategory(db: Db, name: string): Promise<string | null> {
  if (!name || name.toLowerCase() === UNCATEGORIZED.toLowerCase()) return null;
  const { rows } = await db.execute<{ id: string }>(sql`SELECT id FROM categories WHERE lower(name) = lower(${name}) AND deleted_at IS NULL LIMIT 1`);
  if (!rows[0]) throw field('category', `There is no category called "${name}".`);
  return rows[0].id;
}

async function claimSlug(tx: Transaction, slug: string, productId: string | null): Promise<void> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`slug:${slug}`}, 0))`);
  const { rows } = await tx.execute(sql`SELECT 1 FROM products WHERE (slug = ${slug} OR ${slug} = ANY(slug_aliases)) AND id IS DISTINCT FROM ${productId}::uuid LIMIT 1`);
  if (rows.length) throw field('slug', 'Another product already uses this URL slug.', 'CONFLICT');
}

interface VariantDraft { color: string | null; size: string; sku?: string | undefined; paise: number; pinned: boolean; stock: number; loadedStock?: number | undefined; weight: number | null; ship: number | null; dims: string | null }

function variantDrafts(input: ProductInput): VariantDraft[] {
  const rows = input.variants ?? (input.colors.length ? input.colors : [NO_COLOR]).flatMap((color, ci, colors) =>
    (input.sizes.length ? input.sizes : ['One size']).map((size, si, sizes) => {
      const n = colors.length * sizes.length; const i = ci * sizes.length + si;
      return { color, size, price: input.price, stock: Math.floor(input.stock / n) + (i < input.stock % n ? 1 : 0), loadedStock: undefined, weight: undefined, shippingWeight: undefined, dimensions: undefined, priceOverridden: false, sku: undefined };
    }));
  const seen = new Set<string>();
  return rows.map((v) => {
    const color = v.color && v.color !== NO_COLOR ? v.color : null;
    const key = variantKey(color, v.size);
    if (seen.has(key)) throw field('variants', `${color ?? 'No colour'} / ${v.size} appears twice.`);
    seen.add(key);
    return { color, size: v.size, sku: v.sku || undefined, paise: toPaise(v.price), pinned: Boolean(v.priceOverridden), stock: v.stock, loadedStock: v.loadedStock, weight: grams('variants', v.weight), ship: grams('variants', v.shippingWeight), dims: v.dimensions ?? null };
  });
}

type PriorVariant = { id: string; variant_key: string; stock: number; sku: string };

async function ensureVariantAxes(tx: Transaction, productId: string, drafts: VariantDraft[], defs: Record<string, string>): Promise<string> {
  const { rows: axes } = await tx.execute<{ definition_id: string; slug: string; pos: number }>(sql`
    SELECT l.definition_id, d.slug, l.variant_axis_position AS pos FROM product_attribute_links l JOIN attribute_definitions d ON d.id = l.definition_id WHERE l.product_id = ${productId} AND l.is_variant_axis`);
  const optionDef = axes.find((a) => a.slug !== 'color')?.definition_id ?? defs.size!;
  const hasColors = drafts.some((d) => d.color);
  if (hasColors && !axes.some((a) => a.slug === 'color')) {
    await tx.execute(sql`UPDATE product_attribute_links SET variant_axis_position = variant_axis_position + 1 WHERE product_id = ${productId} AND is_variant_axis`);
    await tx.execute(sql`INSERT INTO product_attribute_links (product_id, definition_id, is_variant_axis, variant_axis_position, axis_label) VALUES (${productId}, ${defs.color!}, true, 0, 'Colour')`);
  }
  if (!axes.some((a) => a.slug !== 'color')) {
    await tx.execute(sql`INSERT INTO product_attribute_links (product_id, definition_id, is_variant_axis, variant_axis_position, axis_label) VALUES (${productId}, ${optionDef}, true, ${hasColors ? 1 : 0}, 'Size') ON CONFLICT DO NOTHING`);
  }
  return optionDef;
}

function skuFor(d: VariantDraft, old: PriorVariant | undefined, productSku: string, productId: string, used: Set<string>): string {
  const given = d.sku && !d.sku.startsWith(productId) ? d.sku : undefined;
  let sku = given ?? old?.sku ?? `${productSku}${d.color ? `-${skuPart(d.color)}` : ''}-${skuPart(d.size)}`.slice(0, 64);
  if (used.has(sku)) sku = `${sku.slice(0, 55)}-${uuidv7().slice(-8)}`;
  used.add(sku);
  return sku;
}

async function writeVariants(tx: Transaction, productId: string, productSku: string, drafts: VariantDraft[], input: ProductInput, defs: Record<string, string>) {
  const optionDef = await ensureVariantAxes(tx, productId, drafts, defs);

  const colors = [...new Map(drafts.filter((d) => d.color).map((d) => [d.color!.toLowerCase(), d.color!])).values()];
  const options = [...new Map(drafts.map((d) => [d.size.toLowerCase(), d.size])).values()];
  const colorAttr = input.attributes.find((a) => a.name.toLowerCase() === 'color');
  const hexOf = (c: string) => colorAttr?.swatchHex[c] ?? null;
  const ids = await ensureAttributeValues(tx, [...colors.map((c) => ({ definitionId: defs.color!, value: c, swatchHex: hexOf(c) })), ...options.map((o) => ({ definitionId: optionDef, value: o }))]);
  const idOf = (def: string, v: string) => ids.get(`${def}|${v.toLowerCase()}`)!;
  const adj = input.priceAdjustments ?? {};
  const adjOf = (attr: string, v: string) => (adj[`${attr}:${v}`] ? toRupees(toPaise(adj[`${attr}:${v}`]!)) : null);
  await tx.execute(sql`UPDATE product_attribute_link_values lv SET price_adjustment = NULL FROM product_attribute_links l WHERE l.product_id = ${productId} AND lv.product_id = l.product_id AND lv.definition_id = l.definition_id AND l.is_variant_axis`);
  await tx.execute(sql`INSERT INTO product_attribute_link_values (product_id, definition_id, value_id, position, price_adjustment)
    SELECT ${productId}, x.def, x.val, x.pos, x.adj FROM ${records([
      ...colors.map((c, i) => ({ def: defs.color!, val: idOf(defs.color!, c), pos: i, adj: adjOf('Color', c) })),
      ...options.map((o, i) => ({ def: optionDef, val: idOf(optionDef, o), pos: i, adj: adjOf('Size', o) })),
    ])} AS x(def uuid, val uuid, pos smallint, adj numeric)
    ON CONFLICT (product_id, definition_id, value_id) DO UPDATE SET position = EXCLUDED.position, price_adjustment = EXCLUDED.price_adjustment`);
  const swatches = colors.flatMap((c) => (hexOf(c) ? [{ id: idOf(defs.color!, c), hex: hexOf(c) }] : []));
  if (swatches.length) {
    await tx.execute(sql`UPDATE attribute_values av SET swatch_hex = x.hex FROM ${records(swatches)} AS x(id uuid, hex text) WHERE av.id = x.id AND av.swatch_hex IS DISTINCT FROM x.hex`);
  }

  const { rows: before } = await tx.execute<PriorVariant>(sql`SELECT id, variant_key, stock, sku FROM product_variants WHERE product_id = ${productId}`);
  const prior = new Map(before.map((b) => [b.variant_key, b]));
  const used = new Set<string>();
  const rows = drafts.map((d) => {
    const key = variantKey(d.color, d.size);
    const old = prior.get(key);
    const sku = skuFor(d, old, productSku, productId, used);
    const delta = old ? d.stock - (d.loadedStock ?? old.stock) : d.stock;
    return { id: old?.id ?? uuidv7(), key, sku, price: toRupees(d.paise), pinned: d.pinned, delta, weight: d.weight, ship: d.ship, dims: d.dims, color_id: d.color ? idOf(defs.color!, d.color) : null, option_id: idOf(optionDef, d.size) };
  });
  await tx.execute(sql`UPDATE product_variants SET is_active = false, updated_at = now() WHERE product_id = ${productId} AND variant_key NOT IN (${sql.join(rows.map((r) => sql`${r.key}`), sql`, `)})`);
  await tx.execute(sql`INSERT INTO product_variants (id, product_id, sku, variant_key, price, price_overridden, stock, weight_g, shipping_weight_g, dimensions, is_active)
    SELECT x.id, ${productId}, x.sku, x.key, x.price, x.pinned, 0, x.weight, x.ship, x.dims, true
    FROM ${records(rows)} AS x(id uuid, key text, sku text, price numeric, pinned boolean, weight int, ship int, dims text)
    ON CONFLICT (product_id, variant_key) DO UPDATE SET sku = EXCLUDED.sku, price = EXCLUDED.price, price_overridden = EXCLUDED.price_overridden,
      weight_g = EXCLUDED.weight_g, shipping_weight_g = EXCLUDED.shipping_weight_g, dimensions = EXCLUDED.dimensions, is_active = true, updated_at = now()`);
  await tx.execute(sql`INSERT INTO product_variant_attribute_values (variant_id, product_id, definition_id, value_id)
    SELECT x.vid, ${productId}, x.def, x.val FROM ${records(rows.flatMap((r) => [...(r.color_id ? [{ vid: r.id, def: defs.color!, val: r.color_id }] : []), { vid: r.id, def: optionDef, val: r.option_id }]))} AS x(vid uuid, def uuid, val uuid)
    ON CONFLICT (variant_id, definition_id) DO UPDATE SET value_id = EXCLUDED.value_id`);

  return { minPaise: Math.min(...drafts.map((d) => d.paise)), changes: rows.map((r) => ({ variantId: r.id, delta: r.delta })) };
}

async function writeExtras(tx: Transaction, productId: string, input: ProductInput) {
  const { rows: existing } = await tx.execute<{ id: string; url: string }>(sql`SELECT id, url FROM product_images WHERE product_id = ${productId}`);
  const urls = [...new Set(input.images)];
  await tx.execute(sql`UPDATE product_images SET is_primary = false WHERE product_id = ${productId}`);
  const removed = existing.filter((e) => !urls.includes(e.url));
  if (removed.length) await tx.execute(sql`DELETE FROM product_images WHERE id IN (${sql.join(removed.map((r) => sql`${r.id}::uuid`), sql`, `)})`);
  if (urls.length) {
    const byUrl = new Map(existing.map((e) => [e.url, e.id]));
    await tx.execute(sql`INSERT INTO product_images (id, product_id, url, alt, sort_order, is_primary)
      SELECT x.id, ${productId}, x.url, ${input.name}, x.ord, x.ord = 0 FROM ${records(urls.map((url, ord) => ({ id: byUrl.get(url) ?? uuidv7(), url, ord })))} AS x(id uuid, url text, ord int)
      ON CONFLICT (id) DO UPDATE SET sort_order = EXCLUDED.sort_order, is_primary = EXCLUDED.is_primary`);
  }
  await tx.execute(sql`DELETE FROM product_discounts WHERE product_id = ${productId}`);
  if (input.discounts.length) {
    await tx.execute(sql`INSERT INTO product_discounts (id, product_id, discount_type, value, starts_at, ends_at, is_active)
      SELECT x.id, ${productId}, x.t, x.v, x.s, x.e, x.a FROM ${records(input.discounts.map((d) => ({ id: uuidv7(), t: d.discountType, v: toRupees(toPaise(d.value)), s: new Date(d.startsAt).toISOString(), e: new Date(d.endsAt).toISOString(), a: d.isActive })))}
      AS x(id uuid, t text, v numeric, s timestamptz, e timestamptz, a boolean)`);
  }
  const others = input.attributes.filter((a) => !['color', 'size'].includes(a.name.toLowerCase()) && a.values.length);
  const { rows: oldLinks } = await tx.execute<{ definition_id: string }>(sql`SELECT definition_id FROM product_attribute_links WHERE product_id = ${productId} AND NOT is_variant_axis`);
  if (oldLinks.length) {
    const list = sql.join(oldLinks.map((l) => sql`${l.definition_id}::uuid`), sql`, `);
    await tx.execute(sql`DELETE FROM product_attribute_link_values WHERE product_id = ${productId} AND definition_id IN (${list})`);
    await tx.execute(sql`DELETE FROM product_attribute_links WHERE product_id = ${productId} AND definition_id IN (${list})`);
  }
  for (const a of others) {
    const slug = slugify(a.name);
    await tx.execute(sql`INSERT INTO attribute_definitions (id, name, slug, display_type) SELECT ${uuidv7()}, ${a.name}, ${slug}, ${a.displayType}
      WHERE NOT EXISTS (SELECT 1 FROM attribute_definitions WHERE lower(name) = lower(${a.name}) OR slug = ${slug})`);
    const { rows } = await tx.execute<{ id: string }>(sql`SELECT id FROM attribute_definitions WHERE lower(name) = lower(${a.name}) OR slug = ${slug} LIMIT 1`);
    const def = rows[0]!.id;
    const ids = await ensureAttributeValues(tx, a.values.map((value) => ({ definitionId: def, value, swatchHex: a.swatchHex[value] ?? null })));
    await tx.execute(sql`INSERT INTO product_attribute_links (product_id, definition_id, is_variant_axis) VALUES (${productId}, ${def}, false) ON CONFLICT DO NOTHING`);
    const values = [...new Set(a.values.map((v) => ids.get(`${def}|${v.toLowerCase()}`)!))];
    await tx.execute(sql`INSERT INTO product_attribute_link_values (product_id, definition_id, value_id, position)
      SELECT ${productId}, ${def}, x.val, x.pos FROM ${records(values.map((val, pos) => ({ val, pos })))} AS x(val uuid, pos smallint) ON CONFLICT DO NOTHING`);
  }
}

async function definitions(db: Db): Promise<Record<string, string>> {
  const { rows } = await db.execute<{ id: string; slug: string }>(sql`SELECT id, slug FROM attribute_definitions`);
  return Object.fromEntries(rows.map((r) => [r.slug, r.id]));
}

function assertPublishable(input: ProductInput, categoryId: string | null, drafts: VariantDraft[]) {
  if (input.publicationStatus !== 'published') return;
  if (!categoryId) throw field('category', 'Choose a category before publishing.', 'RULE_VIOLATION');
  if (!drafts.length) throw field('variants', 'Add at least one variant before publishing.', 'RULE_VIOLATION');
  if (drafts.some((d) => d.paise <= 0)) throw field('price', 'Every variant needs a price above ₹0 before publishing.', 'RULE_VIOLATION');
}

function assertCompare(input: ProductInput, minPaise: number) {
  if (input.compareAtPrice !== undefined && toPaise(input.compareAtPrice) <= minPaise) throw field('compareAtPrice', 'The compare-at price must be above the selling price.');
}

const translate = (error: unknown): never => {
  if ((error as { cause?: { code?: string; constraint?: string } }).cause?.code === '23503' && (error as { cause?: { constraint?: string } }).cause?.constraint?.includes('size_chart')) throw field('sizeChartId', 'That size chart no longer exists.');
  const constraint = uniqueConflict(error);
  if (constraint?.includes('sku')) throw field('variants', 'One of these SKUs is already used by another product.', 'CONFLICT');
  if (constraint?.includes('slug')) throw field('slug', 'Another product already uses this URL slug.', 'CONFLICT');
  throw error;
};

export async function adminCreateProduct(input: ProductInput, actorId: string): Promise<AdminProductDetail> {
  const drafts = variantDrafts(input);
  const id = uuidv7();
  try {
    await withTransaction(async (tx) => {
      const categoryId = await resolveCategory(tx, input.category);
      assertPublishable(input, categoryId, drafts);
      assertCompare(input, Math.min(...drafts.map((d) => d.paise)));
      const slug = input.slug || slugify(input.name);
      await claimSlug(tx, slug, null);
      const sku = `TUW-${skuPart(input.name)}-${id.slice(-6).toUpperCase()}`;
      await tx.execute(sql`INSERT INTO products (id, sku, name, slug, price, status, source, partner_provider, partner_availability)
        VALUES (${id}, ${sku}, ${input.name}, ${slug}, ${toRupees(toPaise(input.price))}, 'draft', 'local', ${PARTNER_SLUG[input.partner]}, 'ready_to_print')`);
      await applyProduct(tx, id, sku, input, drafts, categoryId, slug, []);
      await recordAudit(tx, { actorId, action: 'product.create', entity: 'products', entityId: id, diff: { name: { from: null, to: input.name } } });
    });
  } catch (error) { return translate(error); }
  return adminGetProduct(id);
}

function coreColumns(input: ProductInput, minPaise: number, categoryId: string | null, slug: string, aliases: string[]) {
  const base = input.basePrice ?? input.price;
  return {
    name: input.name, slug, aliases, categoryId,
    price: toRupees(minPaise), basePrice: toRupees(toPaise(base)),
    compareAtPrice: input.compareAtPrice === undefined ? null : toRupees(toPaise(input.compareAtPrice)),
    status: toStatus[input.publicationStatus], partner: PARTNER_SLUG[input.partner],
    lowStockThreshold: input.lowStockThreshold ?? null, description: input.description,
  };
}

function physicalColumns(input: ProductInput) {
  return {
    styleCode: input.styleCode ?? null, internalSerialNo: input.internalSerialNo ?? null,
    weightG: grams('weight', input.weight), shippingWeightG: grams('shippingWeight', input.shippingWeight),
    dimensions: input.dimensions ?? null, gender: input.gender ?? null,
    taxRate: input.taxRate === undefined ? null : input.taxRate.toFixed(2), hsnCode: input.hsnCode ?? null,
  };
}

function specColumns(input: ProductInput) {
  return {
    fabricSpec: input.fabricGsm ?? null, cut: input.cut ?? null, modelDims: input.modelDims ?? null, care: input.care ?? null,
    photoSettings: JSON.stringify(input.photoSettings ?? {}),
  };
}

function monogramColumns(input: ProductInput) {
  return {
    monogramEnabled: input.monogram?.enabled ?? false, monogramMaxChars: input.monogram?.maxChars ?? 3,
    monogramUpcharge: toRupees(toPaise(input.monogram?.upcharge ?? 0)),
    sizeChartId: input.sizeChartId ?? null, exchangePolicy: input.exchangePolicy, productKind: input.productKind,
  };
}

async function applyProduct(tx: Transaction, id: string, sku: string, input: ProductInput, drafts: VariantDraft[], categoryId: string | null, slug: string, aliases: string[]) {
  const defs = await definitions(tx);
  const { minPaise, changes } = await writeVariants(tx, id, sku, drafts, input, defs);
  await writeExtras(tx, id, input);
  const core = coreColumns(input, minPaise, categoryId, slug, aliases);
  const phys = physicalColumns(input);
  const spec = specColumns(input);
  const mono = monogramColumns(input);
  await tx.execute(sql`UPDATE products SET name = ${core.name}, slug = ${core.slug}, slug_aliases = ${textArray(core.aliases)}::varchar(280)[], category_id = ${core.categoryId},
      price = ${core.price}, base_price = ${core.basePrice}, compare_at_price = ${core.compareAtPrice},
      status = ${core.status}, partner_provider = ${core.partner}, low_stock_threshold = ${core.lowStockThreshold}, description = ${core.description},
      style_code = ${phys.styleCode}, internal_serial_no = ${phys.internalSerialNo}, weight_g = ${phys.weightG}, shipping_weight_g = ${phys.shippingWeightG},
      dimensions = ${phys.dimensions}, gender = ${phys.gender}, tax_rate = ${phys.taxRate}, hsn_code = ${phys.hsnCode},
      fabric_spec = ${spec.fabricSpec}, cut = ${spec.cut}, model_dims = ${spec.modelDims}, care_instructions = ${spec.care},
      photo_settings = ${spec.photoSettings}::jsonb, monogram_enabled = ${mono.monogramEnabled}, monogram_max_chars = ${mono.monogramMaxChars},
      monogram_upcharge = ${mono.monogramUpcharge}, size_chart_id = ${mono.sizeChartId}, exchange_policy = ${mono.exchangePolicy}, product_kind = ${mono.productKind}, updated_at = now() WHERE id = ${id}`);
  await adjustStock(tx, changes);
  await syncProductStock(tx, [id]);
}

type CurrentProductRow = { sku: string; name: string; slug: string; slug_aliases: string[]; status: string; price: string; updated_at: string };

function productUpdateDiff(current: CurrentProductRow, input: ProductInput, slug: string, drafts: VariantDraft[]) {
  const diff: Record<string, { from: unknown; to: unknown }> = {};
  if (current.name !== input.name) diff.name = { from: current.name, to: input.name };
  if (current.slug !== slug) diff.slug = { from: current.slug, to: slug };
  if (current.status !== toStatus[input.publicationStatus]) diff.status = { from: current.status, to: toStatus[input.publicationStatus] };
  const min = toRupees(Math.min(...drafts.map((d) => d.paise)));
  if (toRupees(toPaise(current.price)) !== min) diff.price = { from: current.price, to: min };
  return diff;
}

export async function adminUpdateProduct(id: string, input: ProductInput, actorId: string, expectedUpdatedAt?: string): Promise<AdminProductDetail> {
  const drafts = variantDrafts(input);
  try {
    await withTransaction(async (tx) => {
      const { rows } = await tx.execute<CurrentProductRow>(sql`
        SELECT sku, name, slug, slug_aliases, status, price, updated_at FROM products WHERE id = ${id} AND deleted_at IS NULL FOR UPDATE`);
      const current = rows[0];
      if (!current) throw new AppError('NOT_FOUND', 'That product does not exist.');
      if (expectedUpdatedAt && new Date(current.updated_at).toISOString() !== expectedUpdatedAt) {
        throw new AppError('CONFLICT', 'Someone else changed this product while you were editing. Reopen it to see the latest version.');
      }
      const categoryId = await resolveCategory(tx, input.category);
      assertPublishable(input, categoryId, drafts);
      assertCompare(input, Math.min(...drafts.map((d) => d.paise)));
      const slug = input.slug || current.slug;
      let aliases = current.slug_aliases;
      if (slug !== current.slug) {
        await claimSlug(tx, slug, id);
        aliases = [...new Set([...aliases.filter((a) => a !== slug), current.slug])];
      }
      await applyProduct(tx, id, current.sku, input, drafts, categoryId, slug, aliases);
      const diff = productUpdateDiff(current, input, slug, drafts);
      await recordAudit(tx, { actorId, action: 'product.update', entity: 'products', entityId: id, diff });
    });
  } catch (error) { return translate(error); }
  return adminGetProduct(id);
}

export async function adminSetProductsStatus(ids: string[], status: ProductInput['publicationStatus'], actorId: string): Promise<{ updated: string[]; refused: { id: string; name: string; reason: string }[] }> {
  return withTransaction(async (tx) => {
    const list = sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `);
    const { rows } = await tx.execute<{ id: string; name: string; status: string; category_id: string | null; active: number }>(sql`
      SELECT p.id, p.name, p.status, p.category_id, (SELECT count(*)::int FROM product_variants v WHERE v.product_id = p.id AND v.is_active AND v.price > 0) AS active
      FROM products p WHERE p.id IN (${list}) AND p.deleted_at IS NULL FOR UPDATE OF p`);
    const refused: { id: string; name: string; reason: string }[] = [];
    const updated: string[] = [];
    for (const p of rows) {
      if (status === 'published' && !p.category_id) refused.push({ id: p.id, name: p.name, reason: 'needs a category' });
      else if (status === 'published' && !p.active) refused.push({ id: p.id, name: p.name, reason: 'has no priced variant' });
      else updated.push(p.id);
    }
    if (updated.length) {
      await tx.execute(sql`UPDATE products SET status = ${toStatus[status]}, updated_at = now() WHERE id IN (${sql.join(updated.map((i) => sql`${i}::uuid`), sql`, `)})`);
      await recordAudit(tx, { actorId, action: 'product.status', entity: 'products', diff: Object.fromEntries(rows.filter((r) => updated.includes(r.id)).map((r) => [r.id, { from: r.status, to: toStatus[status] }])) });
    }
    return { updated, refused };
  });
}

export async function adminDeleteProducts(ids: string[], actorId: string): Promise<{ deleted: string[] }> {
  return withTransaction(async (tx) => {
    const { rows } = await tx.execute<{ id: string; name: string }>(sql`UPDATE products SET deleted_at = now(), status = 'archived', updated_at = now()
      WHERE id IN (${sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `)}) AND deleted_at IS NULL RETURNING id, name`);
    if (rows.length) await recordAudit(tx, { actorId, action: 'product.delete', entity: 'products', diff: Object.fromEntries(rows.map((r) => [r.id, { from: r.name, to: null }])) });
    return { deleted: rows.map((r) => r.id) };
  });
}
