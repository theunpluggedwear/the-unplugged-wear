'use client';

import React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { ReportOverview, ReportOverviewTotals } from '@tuw/heart/modules/analytics';
import { ContentCard } from '@/components/ui';
import { formatRupees } from '@/lib/format';
import { cn } from '@/lib/cn';
import SalesChart from './SalesChart';
import { rangeLabel } from '../_lib/period';
import { TabToolbar } from './ReportBits';

type Key = keyof ReportOverviewTotals;

const STATUS_LABEL: Record<string, string> = {
  pending: 'Placed · awaiting confirmation', confirmed: 'Confirmed', processing: 'Printing', shipped: 'Shipped',
  delivered: 'Delivered', cancelled: 'Cancelled', failed: 'Partner sync failed', refunded: 'Refunded',
};
const STATUS_COLOR: Record<string, string> = {
  pending: '#F59E0B', confirmed: '#7539FF', processing: '#A78BFA', shipped: '#175CD3',
  delivered: '#10B981', cancelled: '#9CA3AF', failed: '#EF4444', refunded: '#5D6772',
};
const METHOD_LABEL: Record<string, string> = { upi: 'UPI', card: 'Card', netbanking: 'Netbanking', wallet: 'Wallet', cod: 'Cash on delivery' };

/** % change, or null when there is nothing to compare against. */
function change(cur: number | null, prev: number | null): number | null {
  if (cur === null || prev === null) return null;
  if (prev === 0) return cur === 0 ? 0 : null;
  return ((cur - prev) / Math.abs(prev)) * 100;
}

function Delta({ cur, prev, betterWhenLower = false, compare }: { cur: number | null; prev: number | null; betterWhenLower?: boolean; compare: boolean }) {
  if (!compare) return null;
  const pct = change(cur, prev);
  if (pct === null) {
    return <span className="text-[12px] text-secondary">{cur && !prev ? 'New this period' : 'No earlier data'}</span>;
  }
  const flat = Math.abs(pct) < 0.05;
  const good = flat ? null : (pct > 0) !== betterWhenLower;
  const Icon = flat ? Minus : pct > 0 ? ArrowUpRight : ArrowDownRight;
  const text = Math.abs(pct) >= 1000 ? '999%+' : `${Math.abs(pct).toFixed(1)}%`;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums',
        good === null ? 'bg-canvas text-secondary' : good ? 'bg-success-bg text-success-text' : 'bg-error-bg text-error-text',
      )}
    >
      <Icon size={13} aria-hidden="true" />
      <span className="sr-only">{flat ? 'No change' : pct > 0 ? 'Up' : 'Down'} </span>
      {text}
    </span>
  );
}

function Kpi({ label, value, hint, k, data, compare, betterWhenLower, format }: {
  label: string; value: string; hint?: string; k: Key; data: ReportOverview; compare: boolean; betterWhenLower?: boolean; format: (v: number) => string;
}) {
  const cur = data.current[k] as number | null;
  const prev = data.prior[k] as number | null;
  return (
    <div className="flex flex-col gap-1.5 rounded-card border border-subtle bg-surface p-4">
      <span className="text-[13px] font-medium text-secondary">{label}</span>
      <span className="tuw-tabular-nums text-[24px] font-semibold leading-tight text-primary">{value}</span>
      <div className="flex flex-wrap items-center gap-2">
        <Delta cur={cur} prev={prev} compare={compare} betterWhenLower={betterWhenLower} />
        {compare && prev !== null && <span className="text-[12px] text-secondary">vs {format(prev)}</span>}
      </div>
      {hint && <span className="text-[12px] text-secondary">{hint}</span>}
    </div>
  );
}

function BarList({ rows, empty }: { rows: Array<{ key: string; label: string; value: number; display: string; sub?: string; color: string }>; empty: string }) {
  const total = rows.reduce((a, r) => a + r.value, 0);
  if (!rows.length || total <= 0) return <p className="m-0 py-6 text-center text-[13px] text-secondary">{empty}</p>;
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {rows.map((r) => {
        const share = (r.value / total) * 100;
        return (
          <li key={r.key}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="flex items-center gap-2 text-primary">
                <span className="inline-block size-2.5 rounded-full" style={{ background: r.color }} aria-hidden="true" />
                {r.label}
              </span>
              <span className="tuw-tabular-nums text-primary">
                <strong className="font-semibold">{r.display}</strong>
                <span className="ml-1.5 text-secondary">{share.toFixed(0)}%</span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-canvas" aria-hidden="true">
              <div className="h-full rounded-full" style={{ width: `${Math.max(2, share)}%`, background: r.color }} />
            </div>
            {r.sub && <div className="mt-1 text-[11px] text-secondary">{r.sub}</div>}
          </li>
        );
      })}
    </ul>
  );
}

export default function OverviewView({ data, compare }: { data: ReportOverview; compare: boolean }) {
  const c = data.current;
  const pct = (v: number) => `${v.toFixed(1)}%`;
  const count = (v: number) => String(Math.round(v));
  const previousLabel = `Previous: ${rangeLabel(data.previous.from, data.previous.to)}`;
  const methodColors = ['#7539FF', '#175CD3', '#10B981', '#F59E0B', '#5D6772'];

  return (
    <div className="flex flex-col gap-4">
      <TabToolbar
        label={`${rangeLabel(data.period.from, data.period.to)}${compare ? ` · compared with ${rangeLabel(data.previous.from, data.previous.to)}` : ''}`}
        filename={`tuw-overview-${data.period.from}_${data.period.to}.csv`}
        sections={[
          { title: 'Key numbers', header: ['Metric', 'This period', 'Previous period'], rows: [
            ['Net revenue (INR)', c.netRevenue.toFixed(2), data.prior.netRevenue.toFixed(2)],
            ['Gross revenue (INR)', c.grossRevenue.toFixed(2), data.prior.grossRevenue.toFixed(2)],
            ['Refunds (INR)', c.refunds.toFixed(2), data.prior.refunds.toFixed(2)],
            ['Paid orders', c.orders, data.prior.orders],
            ['Average order (INR)', c.averageOrder.toFixed(2), data.prior.averageOrder.toFixed(2)],
            ['Visits', c.sessions, data.prior.sessions],
            ['Conversion rate (%)', c.conversion === null ? '' : c.conversion.toFixed(2), data.prior.conversion === null ? '' : data.prior.conversion.toFixed(2)],
            ['New customers', c.newCustomers, data.prior.newCustomers],
            ['Refund rate (%)', c.refundRate.toFixed(2), data.prior.refundRate.toFixed(2)],
          ] },
          { title: 'Net revenue per day', header: ['Date', 'Net revenue (INR)', 'Previous period same day (INR)'], rows: data.sales.map((p) => [p.day, p.value.toFixed(2), p.previous.toFixed(2)]) },
          { title: 'Orders by status', header: ['Status', 'Orders'], rows: data.ordersByStatus.map((r) => [STATUS_LABEL[r.status] ?? r.status, r.count]) },
          { title: 'Payment methods', header: ['Method', 'Payments', 'Amount (INR)'], rows: data.paymentMethods.map((r) => [METHOD_LABEL[r.method] ?? r.method, r.orders, r.amount.toFixed(2)]) },
        ]}
      />
      <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        <Kpi label="Net revenue" value={formatRupees(c.netRevenue)} hint={`${formatRupees(c.grossRevenue)} gross − ${formatRupees(c.refunds)} refunds`} k="netRevenue" data={data} compare={compare} format={formatRupees} />
        <Kpi label="Orders" value={count(c.orders)} hint="Paid orders" k="orders" data={data} compare={compare} format={count} />
        <Kpi label="Average order" value={c.orders ? formatRupees(c.averageOrder) : '—'} k="averageOrder" data={data} compare={compare} format={formatRupees} />
        <Kpi
          label="Conversion rate"
          value={c.conversion === null ? '—' : pct(c.conversion)}
          hint={c.conversion === null ? `Not enough visit data (${c.sessions} ${c.sessions === 1 ? 'visit' : 'visits'} recorded)` : `${c.sessions} visits`}
          k="conversion" data={data} compare={compare} format={pct}
        />
        <Kpi label="New customers" value={count(c.newCustomers)} hint="First paid order in this period" k="newCustomers" data={data} compare={compare} format={count} />
        <Kpi label="Refund rate" value={pct(c.refundRate)} hint="Refunds ÷ gross revenue" k="refundRate" data={data} compare={compare} betterWhenLower format={pct} />
      </section>

      <ContentCard>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="m-0 text-[16px] font-semibold text-primary">Net revenue per day</h2>
          <span className="text-[13px] text-secondary">{rangeLabel(data.period.from, data.period.to)}</span>
        </div>
        <SalesChart points={data.sales} compare={compare} previousLabel={previousLabel} />
      </ContentCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <ContentCard>
          <h2 className="m-0 mb-4 text-[16px] font-semibold text-primary">Orders by status</h2>
          <BarList
            empty="No orders placed in this period."
            rows={data.ordersByStatus.map((r) => ({ key: r.status, label: STATUS_LABEL[r.status] ?? r.status, value: r.count, display: String(r.count), color: STATUS_COLOR[r.status] ?? '#9CA3AF' }))}
          />
        </ContentCard>
        <ContentCard>
          <h2 className="m-0 mb-4 text-[16px] font-semibold text-primary">Payment methods</h2>
          <BarList
            empty="No payments captured in this period."
            rows={data.paymentMethods.map((r, i) => ({
              key: r.method, label: METHOD_LABEL[r.method] ?? r.method, value: r.amount, display: formatRupees(r.amount),
              sub: `${r.orders} ${r.orders === 1 ? 'payment' : 'payments'}`, color: methodColors[i % methodColors.length]!,
            }))}
          />
        </ContentCard>
      </div>
    </div>
  );
}
