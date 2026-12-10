import fs from 'node:fs';
import pg from 'pg';

const TARGET_MARGIN = Number(process.env.TARGET_MARGIN ?? 0.4);
const PRINT_SCENARIOS = [
  { key: 'blank', label: 'Blank only', print: 0 },
  { key: 'dtf80', label: 'DTF ₹80', print: 80 },
  { key: 'dtf140', label: 'DTF + pocket ₹140', print: 140 },
];
const HEADLINE = 'dtf80';
const SUPPORTED_SIZES = (sizes) => String(sizes ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  const { rows: products } = await client.query(
    `SELECT id, name, sku, style_code, price::text AS price, tax_rate::text AS tax_rate
     FROM products WHERE deleted_at IS NULL`
  );
  const { rows: variants } = await client.query(
    `SELECT product_id, variant_key, price::text AS price, price_overridden, source_row_id
     FROM product_variants`
  );
  const { rows: sourceRows } = await client.query(
    `SELECT id, product_id, source_serial_no, raw_data FROM product_source_rows`
  );

  const sourceById = new Map(sourceRows.map((r) => [r.id, r]));
  const productById = new Map(products.map((p) => [p.id, p]));
  const variantsByProduct = new Map();
  for (const v of variants) {
    variantsByProduct.set(v.product_id, [...(variantsByProduct.get(v.product_id) ?? []), v]);
  }

  const records = [];
  const stats = { variants: 0, noSourceRow: 0, priceFromSize: 0, priceFromBase: 0, sizeMissingFallback: 0, productsWithoutRows: 0 };
  for (const product of products) {
    const productVariants = variantsByProduct.get(product.id) ?? [];
    if (!productVariants.length) continue;
    if (!sourceRows.some((r) => r.product_id === product.id)) {
      stats.productsWithoutRows += 1;
      continue;
    }
    const tax = product.tax_rate === null ? 0 : Number(product.tax_rate);
    for (const variant of productVariants) {
      stats.variants += 1;
      const source = variant.source_row_id ? sourceById.get(variant.source_row_id) : null;
      if (!source) {
        stats.noSourceRow += 1;
        continue;
      }
      const raw = source.raw_data ?? {};
      const optSlug = /opt=([^|]+)/.exec(variant.variant_key)?.[1] ?? '';
      const sizePrices = raw.sizePrices ?? {};
      const sizeKey = Object.keys(sizePrices).find((k) => slug(k) === optSlug);
      let blank = null;
      if (sizeKey !== undefined) {
        blank = Number(sizePrices[sizeKey]);
        stats.priceFromSize += 1;
      } else {
        blank = Number(raw.basePriceINR);
        stats.priceFromBase += 1;
        const known = SUPPORTED_SIZES(raw.sizes).map(slug);
        if (optSlug && known.length && !known.includes(optSlug)) stats.sizeMissingFallback += 1;
      }
      if (!Number.isFinite(blank)) continue;
      const sell = Number(variant.price);
      const sellExGst = sell / (1 + tax / 100);
      const costs = Object.fromEntries(
        PRINT_SCENARIOS.map((s) => {
          const total = blank + s.print;
          const margin = (sellExGst - total) / sellExGst;
          return [s.key, { total, margin }];
        })
      );
      const headline = costs[HEADLINE];
      const rawTarget = ((blank + 80) / (1 - TARGET_MARGIN)) * (1 + tax / 100);
      const suggested = Math.max(299, Math.ceil(rawTarget / 100) * 100 - 1);
      records.push({
        product: product.name,
        sku: product.sku,
        size: sizeKey ?? `(base) ${optSlug}`,
        sell,
        sellExGst,
        tax,
        blank,
        overridden: variant.price_overridden,
        ...Object.fromEntries(PRINT_SCENARIOS.flatMap((s) => [[`cost_${s.key}`, costs[s.key].total], [`margin_${s.key}`, costs[s.key].margin]])),
        headlineMargin: headline.margin,
        suggested,
        delta: Math.round((suggested - sell) * 100) / 100,
      });
    }
  }

  records.sort((a, b) => a.headlineMargin - b.headlineMargin);
  const dir = 'out/qikink-margin';
  fs.mkdirSync(dir, { recursive: true });
  const header = ['product', 'sku', 'size', 'sell', 'sellExGst', 'tax', 'blank', 'overridden',
    ...PRINT_SCENARIOS.flatMap((s) => [`cost_${s.key}`, `margin_${s.key}`]), 'headlineMargin', 'suggested', 'delta'];
  const csv = [header.join(','), ...records.map((r) => header.map((h) => (typeof r[h] === 'number' ? r[h].toFixed(4) : `"${String(r[h] ?? '')}"`)).join(','))].join('\n');
  fs.writeFileSync(`${dir}/report.csv`, `${csv}\n`);

  const thresholds = [0, 0.1, 0.2, 0.3, 0.4];
  const lines = [];
  lines.push('# Qikink margin report');
  lines.push('');
  lines.push(`Generated ${new Date().toISOString()} · target margin ${(TARGET_MARGIN * 100).toFixed(0)}% · headline scenario: DTF ₹80 · print rates unconfirmed.`);
  lines.push('');
  lines.push(`Variants priced: ${records.length} (from ${stats.variants} variants) · size-specific cost ${stats.priceFromSize} · base fallback ${stats.priceFromBase} (of which size not in row: ${stats.sizeMissingFallback}) · no source row: ${stats.noSourceRow} · products without source rows skipped: ${stats.productsWithoutRows}`);
  lines.push('');
  lines.push('## Counts under thresholds (DTF ₹80)');
  lines.push('');
  lines.push('| threshold | blank only | DTF ₹80 | DTF + pocket ₹140 |');
  lines.push('| --- | --- | --- | --- |');
  for (const t of thresholds) {
    lines.push(`| < ${(t * 100).toFixed(0)}% | ${records.filter((r) => r.margin_blank < t).length} | ${records.filter((r) => r.margin_dtf80 < t).length} | ${records.filter((r) => r.margin_dtf140 < t).length} |`);
  }
  lines.push('');
  lines.push('## Worst 30 variants (DTF ₹80)');
  lines.push('');
  lines.push('| product | size | sell | excl GST | blank | margin blank | margin ₹80 | margin ₹140 | suggested |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const r of records.slice(0, 30)) {
    lines.push(`| ${r.product} | ${r.size} | ₹${r.sell} | ₹${r.sellExGst.toFixed(0)} | ₹${r.blank} | ${(r.margin_blank * 100).toFixed(1)}% | ${(r.margin_dtf80 * 100).toFixed(1)}% | ${(r.margin_dtf140 * 100).toFixed(1)}% | ₹${r.suggested} (${r.delta >= 0 ? '+' : ''}${r.delta}) |`);
  }
  lines.push('');
  lines.push('Print-cost scenarios are assumptions (Qikink rates unconfirmed): blank only, DTF minimum ₹80, and DTF + pocket ₹140.');
  fs.writeFileSync(`${dir}/report.md`, lines.join('\n'));
  console.log(lines.slice(0, 30).join('\n'));
  console.log(`\nwrote ${dir}/report.md and ${dir}/report.csv`);
} finally {
  await client.end();
}
