'use client';

import { rangeLabel } from '../_lib/period';

import React from 'react';
import Link from 'next/link';
import { Users } from 'lucide-react';
import type { ReportCustomers } from '@tuw/heart/modules/analytics';
import { Table, TableBody, TableCell, TableEmptyRow, TableHead, TableHeader, TableRow } from '@/components/ui';
import { formatRupees } from '@/lib/format';
import { ReportCard, ShareBars, Tile, TabToolbar } from './ReportBits';

const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Two-part bar comparing new and returning buyers. */
function Split({ a, b, aLabel, bLabel, format }: { a: number; b: number; aLabel: string; bLabel: string; format: (v: number) => string }) {
  const total = a + b;
  const pa = total ? (a / total) * 100 : 0;
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-canvas" role="img" aria-label={`${aLabel} ${format(a)}, ${bLabel} ${format(b)}`}>
        {total > 0 && <div className="h-full bg-action-primary" style={{ width: `${pa}%` }} />}
        {total > 0 && <div className="h-full bg-[#10B981]" style={{ width: `${100 - pa}%` }} />}
      </div>
      <div className="mt-2 flex justify-between gap-3 text-[13px]">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-action-primary" aria-hidden="true" />{aLabel} <strong className="tabular-nums">{format(a)}</strong>{total > 0 && <span className="text-secondary">{pa.toFixed(0)}%</span>}</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#10B981]" aria-hidden="true" />{bLabel} <strong className="tabular-nums">{format(b)}</strong>{total > 0 && <span className="text-secondary">{(100 - pa).toFixed(0)}%</span>}</span>
      </div>
    </div>
  );
}

export default function CustomersReportView({ data, period }: { data: ReportCustomers; period: { from: string; to: string } }) {
  const nv = data.newVsReturning;
  const count = (v: number) => String(v);

  return (
    <div className="flex flex-col gap-4">
      <TabToolbar label={rangeLabel(period.from, period.to)} filename={`tuw-customers-${period.from}_${period.to}.csv`} sections={[
        { title: 'Summary', header: ['Metric', 'Value'], rows: [['Customers who bought', data.buyers], ['New customers', nv.newCustomers], ['Returning customers', nv.returningCustomers], ['New customer revenue (INR)', nv.newRevenue.toFixed(2)], ['Returning customer revenue (INR)', nv.returningRevenue.toFixed(2)], ['Repeat rate (%)', data.repeatRate === null ? '' : data.repeatRate.toFixed(2)]] },
        { title: 'Top customers', header: ['Name', 'Email', 'Orders', 'Spend (INR)', 'Last order'], rows: data.topCustomers.map((c) => [c.name, c.email, c.orders, c.spend.toFixed(2), c.lastOrderAt.slice(0, 10)]) },
        { title: 'Orders by state', header: ['State', 'Orders', 'Revenue (INR)'], rows: data.states.map((r) => [r.state, r.orders, r.revenue.toFixed(2)]) },
        { title: 'Top cities', header: ['City', 'State', 'Orders', 'Revenue (INR)'], rows: data.cities.map((r) => [r.city, r.state, r.orders, r.revenue.toFixed(2)]) },
      ]} />
      <section aria-label="Customer totals" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Customers who bought" value={String(data.buyers)} />
        <Tile label="New customers" value={String(nv.newCustomers)} hint="First paid order in this period" />
        <Tile label="Returning customers" value={String(nv.returningCustomers)} hint="Had bought before this period" />
        <Tile label="Repeat rate" value={data.repeatRate === null ? '—' : `${data.repeatRate.toFixed(0)}%`} hint="Of these buyers, share with 2+ orders ever" />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReportCard title="New vs returning customers">
          {data.buyers === 0 ? (
            <p className="m-0 py-6 text-center text-[13px] text-secondary">Nobody bought in this period.</p>
          ) : (
            <div className="flex flex-col gap-6">
              <div>
                <div className="mb-2 text-[12px] font-medium uppercase tracking-[0.04em] text-secondary">Customers</div>
                <Split a={nv.newCustomers} b={nv.returningCustomers} aLabel="New" bLabel="Returning" format={count} />
              </div>
              <div>
                <div className="mb-2 text-[12px] font-medium uppercase tracking-[0.04em] text-secondary">Revenue</div>
                <Split a={nv.newRevenue} b={nv.returningRevenue} aLabel="New" bLabel="Returning" format={formatRupees} />
              </div>
            </div>
          )}
        </ReportCard>
        <ReportCard title="Orders by state" hint="From delivery addresses">
          <ShareBars empty="No orders in this period." rows={data.states.map((r) => ({ key: r.state, label: r.state, value: r.revenue, display: formatRupees(r.revenue), sub: `${r.orders} ${r.orders === 1 ? 'order' : 'orders'}` }))} />
        </ReportCard>
      </div>

      <ReportCard title="Top customers" hint="By spend in this period">
        <Table label="Top customers" minWidth={560}>
          <TableHeader>
            <TableRow hoverable={false}>
              <TableHead>Customer</TableHead>
              <TableHead style={{ textAlign: 'right' }}>Orders</TableHead>
              <TableHead style={{ textAlign: 'right' }}>Spend</TableHead>
              <TableHead style={{ textAlign: 'right' }}>Last order</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.topCustomers.length === 0 ? (
              <TableEmptyRow colSpan={4} icon={<Users size={22} />} title="No customers in this period" description="Pick a longer range." />
            ) : data.topCustomers.map((c, i) => (
              <TableRow key={c.key} hoverable={false}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <span className="w-5 text-right text-[12px] tabular-nums text-secondary">{i + 1}</span>
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-selected text-[13px] font-semibold text-action-primary" aria-hidden="true">{c.name.slice(0, 1).toUpperCase()}</span>
                    <span className="min-w-0">
                      {c.profileId ? (
                        <Link href={`/customers?customer=${c.profileId}`} className="block truncate font-medium text-primary hover:text-action-primary">{c.name}</Link>
                      ) : (
                        <span className="block truncate font-medium text-primary">{c.name} <span className="text-[11px] font-normal text-secondary">· guest</span></span>
                      )}
                      {c.email && <span className="block truncate text-[12px] text-secondary">{c.email}</span>}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="tabular-nums" style={{ textAlign: 'right' }}>{c.orders}</TableCell>
                <TableCell className="tabular-nums" style={{ textAlign: 'right', fontWeight: 600 }}>{formatRupees(c.spend)}</TableCell>
                <TableCell style={{ textAlign: 'right' }} className="text-secondary">{day(c.lastOrderAt)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ReportCard>

      <ReportCard title="Top cities" hint="From delivery addresses">
        <ShareBars
          empty="No orders in this period."
          rows={data.cities.map((r) => ({ key: `${r.city}-${r.state}`, label: r.state ? `${r.city}, ${r.state}` : r.city, value: r.revenue, display: formatRupees(r.revenue), sub: `${r.orders} ${r.orders === 1 ? 'order' : 'orders'}` }))}
        />
      </ReportCard>
    </div>
  );
}
