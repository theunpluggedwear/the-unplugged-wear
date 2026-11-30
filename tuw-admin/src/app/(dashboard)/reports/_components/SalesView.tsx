'use client';

import { rangeLabel } from '../_lib/period';

import React from 'react';
import Link from 'next/link';
import { Package } from 'lucide-react';
import type { ReportSales } from '@tuw/heart/modules/analytics';
import { Table, TableBody, TableCell, TableEmptyRow, TableHead, TableHeader, TableRow } from '@/components/ui';
import { formatRupees } from '@/lib/format';
import { ColumnBars, ReportCard, ShareBars, Tile, TabToolbar } from './ReportBits';

const TYPE_LABEL: Record<string, string> = {
  apparel: 'Clothing', 'kids-apparel': 'Kids clothing', bag: 'Bags', drinkware: 'Drinkware', home: 'Home', pet: 'Pet',
  'phone-case': 'Phone cases', stationery: 'Stationery', 'wall-art': 'Wall art', other: 'Other',
};
const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', '4XL'];

export default function SalesView({ data, period, storefrontOrigin }: { data: ReportSales; period: { from: string; to: string }; storefrontOrigin: string }) {
  const t = data.totals;
  const img = (src: string | null) => (src && src.startsWith('/') ? `${storefrontOrigin}${src}` : src);
  const sizes = [...data.sizes].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a.size.toUpperCase());
    const ib = SIZE_ORDER.indexOf(b.size.toUpperCase());
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.size.localeCompare(b.size);
  });

  return (
    <div className="flex flex-col gap-4">
      <TabToolbar label={rangeLabel(period.from, period.to)} filename={`tuw-sales-${period.from}_${period.to}.csv`} sections={[
        { title: 'Best sellers', header: ['Product', 'Units', 'Orders', 'Average price (INR)', 'Sales (INR)', 'Units exchanged'], rows: data.bestSellers.map((p) => [p.name, p.units, p.orders, p.averagePrice.toFixed(2), p.revenue.toFixed(2), p.exchangedUnits]) },
        { title: 'Sales by product type', header: ['Type', 'Units', 'Sales (INR)'], rows: data.byType.map((r) => [TYPE_LABEL[r.type] ?? r.type, r.units, r.revenue.toFixed(2)]) },
        { title: 'Sizes', header: ['Size', 'Units'], rows: sizes.map((r) => [r.size, r.units]) },
        { title: 'Colours', header: ['Colour', 'Units'], rows: data.colours.map((r) => [r.colour, r.units]) },
        { title: 'Discount codes', header: ['Code', 'Uses', 'Order value (INR)', 'Discount given (INR)'], rows: data.discounts.map((r) => [r.code, r.uses, r.revenue.toFixed(2), r.discountGiven.toFixed(2)]) },
      ]} />
      <section aria-label="Sales totals" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Product sales" value={formatRupees(t.revenue)} hint="Line totals, before delivery" />
        <Tile label="Units sold" value={String(t.units)} hint={`${t.orders} paid ${t.orders === 1 ? 'order' : 'orders'}`} />
        <Tile label="Units per order" value={t.orders ? (t.units / t.orders).toFixed(1) : '—'} />
        <Tile label="Discounts given" value={formatRupees(t.discountGiven)} hint={`${t.ordersWithDiscount} of ${t.orders} orders used a code`} />
      </section>

      <ReportCard title="Best sellers" hint="Ranked by sales in this period">
        <Table label="Best sellers" minWidth={640}>
          <TableHeader>
            <TableRow hoverable={false}>
              <TableHead>Product</TableHead>
              <TableHead style={{ textAlign: 'right' }}>Units</TableHead>
              <TableHead style={{ textAlign: 'right' }}>Orders</TableHead>
              <TableHead style={{ textAlign: 'right' }}>Avg price</TableHead>
              <TableHead style={{ textAlign: 'right' }}>Sales</TableHead>
              <TableHead style={{ textAlign: 'right' }}>Exchanged</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.bestSellers.length === 0 ? (
              <TableEmptyRow colSpan={6} icon={<Package size={22} />} title="No sales in this period" description="Pick a longer range to see best sellers." />
            ) : data.bestSellers.map((p, i) => (
              <TableRow key={p.productId} hoverable={false}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <span className="w-5 text-right text-[12px] text-secondary tabular-nums">{i + 1}</span>
                    <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-[8px] bg-canvas">
                      {p.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img(p.image) ?? ''} alt="" width={40} height={40} className="size-full object-cover" />
                      ) : <Package size={16} className="text-secondary" aria-hidden="true" />}
                    </span>
                    <Link href={`/products?open=${encodeURIComponent(p.productId)}`} className="font-medium text-primary hover:text-action-primary">{p.name}</Link>
                  </div>
                </TableCell>
                <TableCell className="tabular-nums" style={{ textAlign: 'right' }}>{p.units}</TableCell>
                <TableCell className="tabular-nums" style={{ textAlign: 'right' }}>{p.orders}</TableCell>
                <TableCell className="tabular-nums" style={{ textAlign: 'right' }}>{formatRupees(p.averagePrice)}</TableCell>
                <TableCell className="tabular-nums" style={{ textAlign: 'right', fontWeight: 600 }}>{formatRupees(p.revenue)}</TableCell>
                <TableCell className="tabular-nums" style={{ textAlign: 'right' }}>
                  {p.exchangedUnits ? <span className="text-warning-text">{p.exchangedUnits} ({((p.exchangedUnits / p.units) * 100).toFixed(0)}%)</span> : <span className="text-secondary">—</span>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ReportCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReportCard title="Sales by product type">
          <ShareBars
            empty="No sales in this period."
            rows={data.byType.map((r) => ({ key: r.type, label: TYPE_LABEL[r.type] ?? r.type, value: r.revenue, display: formatRupees(r.revenue), sub: `${r.units} ${r.units === 1 ? 'unit' : 'units'}` }))}
          />
        </ReportCard>
        <ReportCard title="Discount codes" hint="Orders that used a code">
          <ShareBars
            empty="No discount codes were used in this period."
            rows={data.discounts.map((r) => ({
              key: r.code, label: <span className="font-mono">{r.code}</span>, value: r.uses, display: `${r.uses} ${r.uses === 1 ? 'use' : 'uses'}`,
              sub: `${formatRupees(r.revenue)} in orders · ${formatRupees(r.discountGiven)} off`,
            }))}
          />
        </ReportCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReportCard title="Sizes sold" hint="Units per size">
          <ColumnBars unit="units" empty="No sized items sold in this period." rows={sizes.map((r) => ({ key: r.size, label: r.size, value: r.units }))} />
        </ReportCard>
        <ReportCard title="Colours sold" hint="Units per colour">
          <ShareBars empty="No coloured items sold in this period." rows={data.colours.map((r) => ({ key: r.colour, label: r.colour, value: r.units, display: `${r.units}` }))} />
        </ReportCard>
      </div>
    </div>
  );
}
