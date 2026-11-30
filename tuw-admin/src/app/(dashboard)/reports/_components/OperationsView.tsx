'use client';

import { rangeLabel } from '../_lib/period';

import React from 'react';
import Link from 'next/link';
import type { ReportOperations } from '@tuw/heart/modules/analytics';
import { formatRupees } from '@/lib/format';
import { ReportCard, ShareBars, Tile, TabToolbar } from './ReportBits';

const REASON: Record<string, string> = {
  size_fit: 'Size or fit', wrong_variant: 'Wrong size or colour sent', damaged: 'Arrived damaged', misprint: 'Misprint',
  wrong_item: 'Wrong item sent', quality: 'Quality', other: 'Other',
};
const REFUND_METHOD: Record<string, string> = { source: 'Original payment', upi: 'UPI payout', bank_transfer: 'Bank transfer' };
const RETURN_TYPE: Record<string, string> = { exchange: 'Exchange (different size/colour)', replacement: 'Replacement (same item)' };

/** "3 min", "5 h", "2.4 days". */
function duration(hours: number | null): string {
  if (hours === null) return '—';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${hours.toFixed(hours < 10 ? 1 : 0)} h`;
  return `${(hours / 24).toFixed(1)} days`;
}
const pct = (v: number | null) => (v === null ? '—' : `${v.toFixed(0)}%`);

export default function OperationsView({ data, period }: { data: ReportOperations; period: { from: string; to: string } }) {
  const { refunds: rf, returns: rt, delivery: dl, carts } = data;

  return (
    <div className="flex flex-col gap-6">
      <TabToolbar label={rangeLabel(period.from, period.to)} filename={`tuw-operations-${period.from}_${period.to}.csv`} sections={[
        { title: 'Refunds by reason', header: ['Reason', 'Refunds', 'Amount (INR)'], rows: rf.byReason.map((r) => [r.reason, r.count, r.amount.toFixed(2)]) },
        { title: 'Refunds by method', header: ['Method', 'Refunds', 'Amount (INR)'], rows: rf.byMethod.map((r) => [REFUND_METHOD[r.method] ?? r.method, r.count, r.amount.toFixed(2)]) },
        { title: 'Returns by reason', header: ['Reason', 'Units'], rows: rt.byReason.map((r) => [REASON[r.reason] ?? r.reason, r.units]) },
        { title: 'Most returned products', header: ['Product', 'Units returned', 'Units sold'], rows: rt.byProduct.map((r) => [r.name, r.units, r.sold]) },
        { title: 'Delivery', header: ['Metric', 'Value'], rows: [['Shipped', dl.shipped], ['Delivered', dl.delivered], ['Average hours order to shipped', dl.hoursToShip === null ? '' : dl.hoursToShip.toFixed(1)], ['Average hours shipped to delivered', dl.hoursInTransit === null ? '' : dl.hoursInTransit.toFixed(1)], ['On time', dl.onTime.onTime], ['Late', dl.onTime.late]] },
        { title: 'Couriers', header: ['Courier', 'Shipments', 'Delivered'], rows: dl.byCarrier.map((r) => [r.carrier, r.shipments, r.delivered]) },
        { title: 'Abandoned carts', header: ['Metric', 'Value'], rows: [['Carts', carts.abandoned], ['Value at risk (INR)', carts.value.toFixed(2)], ['Reminded', carts.reminded], ['Recovered', carts.recovered], ['Recovered value (INR)', carts.recoveredValue.toFixed(2)]] },
      ]} />
      {/* Refunds */}
      <section aria-labelledby="ops-refunds" className="flex flex-col gap-3">
        <h2 id="ops-refunds" className="m-0 text-[13px] font-semibold uppercase tracking-[0.05em] text-secondary">Refunds</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile label="Refunded" value={formatRupees(rf.total)} hint={`${rf.count} completed ${rf.count === 1 ? 'refund' : 'refunds'}`} />
          <Tile label="Average refund" value={rf.count ? formatRupees(rf.total / rf.count) : '—'} />
          <Tile label="Payouts waiting" value={String(rf.pending)} hint="Started, not yet paid out" />
          <Tile label="Rejected" value={String(rf.rejected)} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <ReportCard title="Why money went back" action={<Link href="/refunds" className="text-[12px] font-semibold text-action-primary">Open refunds →</Link>}>
            <ShareBars empty="No refunds in this period." rows={rf.byReason.map((r) => ({ key: r.reason, label: r.reason, value: r.amount, display: formatRupees(r.amount), sub: `${r.count} ${r.count === 1 ? 'refund' : 'refunds'}` }))} />
          </ReportCard>
          <ReportCard title="How it was paid back">
            <ShareBars empty="No refunds in this period." rows={rf.byMethod.map((r) => ({ key: r.method, label: REFUND_METHOD[r.method] ?? r.method, value: r.amount, display: formatRupees(r.amount), sub: `${r.count} ${r.count === 1 ? 'refund' : 'refunds'}` }))} />
          </ReportCard>
        </div>
      </section>

      {/* Returns */}
      <section aria-labelledby="ops-returns" className="flex flex-col gap-3">
        <h2 id="ops-returns" className="m-0 text-[13px] font-semibold uppercase tracking-[0.05em] text-secondary">Returns & exchanges</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile label="Requests" value={String(rt.requests)} hint={`${rt.units} ${rt.units === 1 ? 'unit' : 'units'}`} />
          <Tile label="Return rate" value={rt.rate === null ? '—' : `${rt.rate.toFixed(1)}%`} hint="Units returned ÷ units sold" />
          <Tile label="Still open" value={String(rt.open)} hint="Not yet completed" />
          <Tile label="Rejected" value={String(rt.rejected)} />
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <ReportCard title="Reasons">
            <ShareBars empty="No returns in this period." rows={rt.byReason.map((r) => ({ key: r.reason, label: REASON[r.reason] ?? r.reason, value: r.units, display: `${r.units}` }))} />
          </ReportCard>
          <ReportCard title="Type">
            <ShareBars empty="No returns in this period." rows={rt.byType.map((r) => ({ key: r.type, label: RETURN_TYPE[r.type] ?? r.type, value: r.count, display: `${r.count}` }))} />
          </ReportCard>
          <ReportCard title="Most returned products" action={<Link href="/returns" className="text-[12px] font-semibold text-action-primary">Open returns →</Link>}>
            <ShareBars
              empty="No returns in this period."
              rows={rt.byProduct.map((r) => ({ key: r.productId, label: r.name, value: r.units, display: `${r.units}`, sub: r.sold ? `${((r.units / r.sold) * 100).toFixed(0)}% of ${r.sold} sold` : undefined }))}
            />
          </ReportCard>
        </div>
      </section>

      {/* Delivery */}
      <section aria-labelledby="ops-delivery" className="flex flex-col gap-3">
        <h2 id="ops-delivery" className="m-0 text-[13px] font-semibold uppercase tracking-[0.05em] text-secondary">Delivery</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile label="Shipped" value={String(dl.shipped)} hint={`${dl.delivered} delivered`} />
          <Tile label="Order → shipped" value={duration(dl.hoursToShip)} hint="Average time to dispatch" />
          <Tile label="Shipped → delivered" value={duration(dl.hoursInTransit)} hint="Average time with the courier" />
          <Tile
            label="On time"
            value={pct(dl.onTime.rate)}
            hint={dl.onTime.rate === null ? 'No delivered orders with a promised date yet' : `${dl.onTime.onTime} on time · ${dl.onTime.late} late`}
          />
        </div>
        <ReportCard title="Couriers" action={<Link href="/shipments" className="text-[12px] font-semibold text-action-primary">Open shipments →</Link>}>
          <ShareBars empty="Nothing shipped in this period." rows={dl.byCarrier.map((r) => ({ key: r.carrier, label: r.carrier, value: r.shipments, display: `${r.shipments}`, sub: `${r.delivered} delivered` }))} />
        </ReportCard>
      </section>

      {/* Abandoned carts */}
      <section aria-labelledby="ops-carts" className="flex flex-col gap-3">
        <h2 id="ops-carts" className="m-0 text-[13px] font-semibold uppercase tracking-[0.05em] text-secondary">Abandoned carts</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile label="Carts left behind" value={String(carts.abandoned)} />
          <Tile label="Value at risk" value={formatRupees(carts.value)} />
          <Tile label="Reminded" value={String(carts.reminded)} hint={carts.abandoned ? `${((carts.reminded / carts.abandoned) * 100).toFixed(0)}% of carts` : undefined} />
          <Tile label="Recovered" value={`${carts.recovered} · ${formatRupees(carts.recoveredValue)}`} hint={`Recovery rate ${pct(carts.recoveryRate)}`} />
        </div>
        <div className="flex justify-end">
          <Link href="/abandoned" className="text-[12px] font-semibold text-action-primary">Open abandoned carts →</Link>
        </div>
      </section>
    </div>
  );
}
