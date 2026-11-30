'use client';

import { rangeLabel } from '../_lib/period';

import React from 'react';
import { SearchX } from 'lucide-react';
import type { ReportSearch } from '@tuw/heart/modules/analytics';
import { Table, TableBody, TableCell, TableEmptyRow, TableHead, TableHeader, TableRow } from '@/components/ui';
import { ReportCard, Tile, TabToolbar } from './ReportBits';

const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export default function SearchView({ data, period }: { data: ReportSearch; period: { from: string; to: string } }) {
  const t = data.totals;
  const max = Math.max(1, ...data.topTerms.map((r) => r.searches));

  return (
    <div className="flex flex-col gap-4">
      <TabToolbar label={rangeLabel(period.from, period.to)} filename={`tuw-search-${period.from}_${period.to}.csv`} sections={[
        { title: 'Top searches', header: ['Term', 'Searches', 'Average results', 'Clicks'], rows: data.topTerms.map((r) => [r.term, r.searches, r.avgResults.toFixed(1), r.clicks]) },
        { title: 'Searches with no results', header: ['Term', 'Searches', 'Last searched'], rows: data.zeroResultTerms.map((r) => [r.term, r.searches, r.lastAt.slice(0, 10)]) },
      ]} />
      <section aria-label="Search totals" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Searches" value={String(t.searches)} />
        <Tile label="Different terms" value={String(t.uniqueTerms)} />
        <Tile label="No results" value={String(t.zeroResults)} hint={t.searches ? `${((t.zeroResults / t.searches) * 100).toFixed(0)}% of searches` : undefined} />
        <Tile label="Clicked a result" value={t.clickRate === null ? '—' : `${t.clickRate.toFixed(0)}%`} hint="Searches followed by a product click" />
      </section>

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <ReportCard title="Top searches">
          <Table label="Top searches" minWidth={420}>
            <TableHeader>
              <TableRow hoverable={false}>
                <TableHead>Term</TableHead>
                <TableHead style={{ textAlign: 'right' }}>Searches</TableHead>
                <TableHead style={{ textAlign: 'right' }}>Avg results</TableHead>
                <TableHead style={{ textAlign: 'right' }}>Clicks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.topTerms.length === 0 ? (
                <TableEmptyRow colSpan={4} title="No searches in this period" description="Searches from the storefront search box appear here." />
              ) : data.topTerms.map((r) => (
                <TableRow key={r.term} hoverable={false}>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <span className="font-medium text-primary">“{r.term}”</span>
                      <span className="h-1.5 overflow-hidden rounded-full bg-canvas" aria-hidden="true">
                        <span className="block h-full rounded-full bg-action-primary" style={{ width: `${(r.searches / max) * 100}%` }} />
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="tabular-nums" style={{ textAlign: 'right', fontWeight: 600 }}>{r.searches}</TableCell>
                  <TableCell className="tabular-nums" style={{ textAlign: 'right' }}>
                    {r.avgResults === 0 ? <span className="text-error-text">0</span> : r.avgResults.toFixed(r.avgResults < 10 ? 1 : 0)}
                  </TableCell>
                  <TableCell className="tabular-nums" style={{ textAlign: 'right' }}>{r.clicks}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ReportCard>

        <ReportCard title="Searches with no results" hint="What shoppers wanted and didn’t find — ideas for new products or better names">
          {data.zeroResultTerms.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center text-[13px] text-secondary">
              <SearchX size={22} aria-hidden="true" />
              Every search found something in this period.
            </div>
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {data.zeroResultTerms.map((r, i) => (
                <li key={r.term} className={`flex items-center justify-between gap-3 py-2.5 text-[13px] ${i ? 'border-t border-subtle' : ''}`}>
                  <span className="font-medium text-primary">“{r.term}”</span>
                  <span className="shrink-0 text-secondary">
                    <strong className="font-semibold text-primary tabular-nums">{r.searches}×</strong> · last {day(r.lastAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </ReportCard>
      </div>
    </div>
  );
}
