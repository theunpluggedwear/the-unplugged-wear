'use client';

import React from 'react';
import { ContentCard } from '@/components/ui';

/** Card with a title row, used by every report tab. */
export function ReportCard({ title, hint, action, children }: { title: string; hint?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <ContentCard>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="m-0 text-[16px] font-semibold text-primary">{title}</h2>
          {hint && <p className="m-0 mt-0.5 text-[12px] text-secondary">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </ContentCard>
  );
}

/** Small number tile for the top of a tab. */
export function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-card border border-subtle bg-surface p-4">
      <span className="text-[13px] font-medium text-secondary">{label}</span>
      <span className="tuw-tabular-nums text-[22px] font-semibold leading-tight text-primary">{value}</span>
      {hint && <span className="text-[12px] text-secondary">{hint}</span>}
    </div>
  );
}

export const PALETTE = ['#7539FF', '#175CD3', '#10B981', '#F59E0B', '#EC4899', '#0EA5E9', '#84CC16', '#5D6772'];

/** Horizontal share bars: label, value and % of the total. */
export function ShareBars({ rows, empty }: {
  rows: Array<{ key: string; label: React.ReactNode; value: number; display: string; sub?: string; color?: string }>;
  empty: string;
}) {
  const total = rows.reduce((a, r) => a + r.value, 0);
  if (!rows.length || total <= 0) return <p className="m-0 py-6 text-center text-[13px] text-secondary">{empty}</p>;
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {rows.map((r, i) => {
        const share = (r.value / total) * 100;
        const color = r.color ?? PALETTE[i % PALETTE.length]!;
        return (
          <li key={r.key}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="flex min-w-0 items-center gap-2 text-primary">
                <span className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />
                <span className="truncate">{r.label}</span>
              </span>
              <span className="tuw-tabular-nums shrink-0 text-primary">
                <strong className="font-semibold">{r.display}</strong>
                <span className="ml-1.5 text-secondary">{share.toFixed(0)}%</span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-canvas" aria-hidden="true">
              <div className="h-full rounded-full" style={{ width: `${Math.max(2, share)}%`, background: color }} />
            </div>
            {r.sub && <div className="mt-1 text-[11px] text-secondary">{r.sub}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/** Vertical bars for small ordered categories (e.g. sizes XS → XXL). */
export function ColumnBars({ rows, empty, unit }: { rows: Array<{ key: string; label: string; value: number }>; empty: string; unit: string }) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  if (!rows.length || max <= 0) return <p className="m-0 py-6 text-center text-[13px] text-secondary">{empty}</p>;
  return (
    <div className="flex h-[180px] items-end gap-2" role="list">
      {rows.map((r) => (
        <div key={r.key} role="listitem" aria-label={`${r.label}: ${r.value} ${unit}`} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
          <span className="tuw-tabular-nums text-[12px] font-semibold text-primary">{r.value}</span>
          <div className="flex h-[130px] w-full max-w-[48px] items-end">
            <div className="w-full rounded-t-[6px] bg-action-primary" style={{ height: `${Math.max(4, (r.value / max) * 100)}%` }} />
          </div>
          <span className="truncate text-[12px] text-secondary">{r.label}</span>
        </div>
      ))}
    </div>
  );
}

export type CsvSection = { title: string; header: string[]; rows: Array<Array<string | number | null | undefined>> };

const csvCell = (v: string | number | null | undefined) => {
  const s = v === null || v === undefined ? '' : String(v);
  // Quote when needed; neutralise spreadsheet formulas.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** Downloads every section of a report tab as one CSV, sections separated by a blank line. */
export function ExportCsvButton({ filename, sections }: { filename: string; sections: CsvSection[] }) {
  const download = () => {
    const lines: string[] = [];
    for (const s of sections) {
      if (lines.length) lines.push('');
      lines.push(csvCell(s.title));
      lines.push(s.header.map(csvCell).join(','));
      for (const r of s.rows) lines.push(r.map(csvCell).join(','));
    }
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <button
      type="button"
      onClick={download}
      className="inline-flex items-center gap-1.5 rounded-control border border-subtle bg-surface px-3 py-1.5 text-[13px] font-medium text-primary transition-colors hover:border-action-primary hover:text-action-primary focus-visible:outline-2 focus-visible:outline-action-primary cursor-pointer"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></svg>
      Download CSV
    </button>
  );
}

/** Row above a tab's content: what period it covers, and the CSV download. */
export function TabToolbar({ label, filename, sections }: { label: string; filename: string; sections: CsvSection[] }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-[13px] text-secondary">{label}</span>
      <ExportCsvButton filename={filename} sections={sections} />
    </div>
  );
}
