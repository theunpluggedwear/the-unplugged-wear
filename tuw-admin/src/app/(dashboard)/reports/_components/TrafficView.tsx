'use client';

import { rangeLabel } from '../_lib/period';

import React from 'react';
import Link from 'next/link';
import { EyeOff } from 'lucide-react';
import type { ReportTrafficPeriod } from '@tuw/heart/modules/analytics';
import { KpiChart } from '@/components/dashboard/KpiChart';
import { ReportCard, ShareBars, Tile, TabToolbar } from './ReportBits';

function seconds(s: number | null): string {
  if (s === null) return '—';
  if (s < 60) return `${Math.round(s)} s`;
  const m = Math.floor(s / 60);
  return `${m} min ${Math.round(s % 60)} s`;
}

/** Steps from visit to payment, each bar sized against the first step. */
function Funnel({ steps, reliable }: { steps: Array<{ step: string; count: number }>; reliable: boolean }) {
  // Normally sized against visits; when visits weren't tracked, against the biggest step so bars stay honest.
  const first = reliable ? (steps[0]?.count ?? 0) : Math.max(0, ...steps.map((s) => s.count));
  return (
    <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
      {steps.map((s, i) => {
        const prev = i ? steps[i - 1]!.count : null;
        const width = first > 0 ? Math.min(100, (s.count / first) * 100) : 0;
        return (
          <li key={s.step} className="grid grid-cols-[140px_1fr_auto] items-center gap-3 text-[13px] max-sm:grid-cols-[110px_1fr_auto]">
            <span className="text-primary">{s.step}</span>
            <span className="h-7 overflow-hidden rounded-[6px] bg-canvas" aria-hidden="true">
              <span className="block h-full rounded-[6px] bg-action-primary" style={{ width: `${Math.max(s.count ? 2 : 0, width)}%`, opacity: 1 - i * 0.13 }} />
            </span>
            <span className="tuw-tabular-nums w-[92px] text-right">
              <strong className="font-semibold text-primary">{s.count}</strong>
              {reliable && prev ? <span className="ml-1.5 text-secondary">{((s.count / prev) * 100).toFixed(0)}%</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function TrafficView({ data, period }: { data: ReportTrafficPeriod; period: { from: string; to: string } }) {
  const t = data.totals;
  const reliable = t.sessions >= (data.funnel[3]?.count ?? 0) && t.sessions > 0;

  return (
    <div className="flex flex-col gap-4">
      <TabToolbar label={rangeLabel(period.from, period.to)} filename={`tuw-traffic-${period.from}_${period.to}.csv`} sections={[
        { title: 'Visits per day', header: ['Date', 'Visits', 'Page views'], rows: data.daily.map((d) => [d.day, d.sessions, d.pageViews]) },
        { title: 'Funnel', header: ['Step', 'Count'], rows: data.funnel.map((f) => [f.step, f.count]) },
        { title: 'Sources', header: ['Source', 'Page views'], rows: data.referrers.map((r) => [r.source, r.views]) },
        { title: 'Devices', header: ['Device', 'Visits'], rows: data.devices.map((r) => [r.device, r.sessions]) },
        { title: 'Landing pages', header: ['Page', 'Visits'], rows: data.landingPages.map((r) => [r.page, r.sessions]) },
        { title: 'Most viewed pages', header: ['Page', 'Views'], rows: data.topPages.map((r) => [r.page, r.views]) },
        { title: 'Most viewed products', header: ['Product', 'Views', 'Units sold'], rows: data.productViews.map((r) => [r.name, r.views, r.sold]) },
      ]} />
      {!data.trackingEnabled && (
        <div role="status" className="flex flex-wrap items-start gap-3 rounded-card border border-warning-text/25 bg-warning-bg p-4 text-[13px] text-warning-text">
          <EyeOff size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <strong className="font-semibold">Storefront analytics is off.</strong> The store isn’t recording visits, page views or product views, so these numbers stay empty.
            Orders, payments and searches are still counted.
          </div>
          <Link href="/settings/general" className="shrink-0 font-semibold text-warning-text underline underline-offset-2">Turn on in Settings</Link>
        </div>
      )}

      <section aria-label="Traffic totals" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Tile label="Visits" value={String(t.sessions)} />
        <Tile label="Visitors" value={String(t.visitors)} hint="Distinct people or devices" />
        <Tile label="Page views" value={String(t.pageViews)} />
        <Tile label="Pages per visit" value={t.pagesPerSession === null ? '—' : t.pagesPerSession.toFixed(1)} />
        <Tile label="Average visit" value={seconds(t.avgSeconds)} />
      </section>

      <ReportCard title="Visits per day">
        <KpiChart
          values={data.daily.map((d) => d.sessions)}
          days={data.daily.map((d) => d.day)}
          kind="bar"
          label="Visits per day"
          format={(v) => `${v} ${v === 1 ? 'visit' : 'visits'}`}
          showTotal
        />
      </ReportCard>

      <ReportCard
        title="From visit to payment"
        hint={reliable ? 'Each step as a share of the step before it' : 'Visits weren’t recorded for this period, so step-to-step rates aren’t shown'}
      >
        <Funnel steps={data.funnel} reliable={reliable} />
      </ReportCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReportCard title="Where visitors come from">
          <ShareBars empty="No visits recorded in this period." rows={data.referrers.map((r) => ({ key: r.source, label: r.source, value: r.views, display: `${r.views}` }))} />
        </ReportCard>
        <ReportCard title="Devices">
          <ShareBars empty="No visits recorded in this period." rows={data.devices.map((r) => ({ key: r.device, label: r.device, value: r.sessions, display: `${r.sessions}` }))} />
        </ReportCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReportCard title="Landing pages" hint="First page of each visit">
          <ShareBars empty="No visits recorded in this period." rows={data.landingPages.map((r) => ({ key: r.page, label: <span className="font-mono text-[12px]">{r.page}</span>, value: r.sessions, display: `${r.sessions}` }))} />
        </ReportCard>
        <ReportCard title="Most viewed pages">
          <ShareBars empty="No page views recorded in this period." rows={data.topPages.map((r) => ({ key: r.page, label: <span className="font-mono text-[12px]">{r.page}</span>, value: r.views, display: `${r.views}` }))} />
        </ReportCard>
      </div>

      <ReportCard title="Most viewed products" hint="Views and units sold in the same period">
        <ShareBars
          empty="No product views recorded in this period."
          rows={data.productViews.map((r) => ({
            key: r.productId, label: r.name, value: r.views, display: `${r.views} views`,
            sub: `${r.sold} sold${r.views ? ` · ${((r.sold / r.views) * 100).toFixed(1)}% of views` : ''}`,
          }))}
        />
      </ReportCard>
    </div>
  );
}
