'use client';

import React, { useState, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CalendarRange } from 'lucide-react';
import { Button, Switch } from '@/components/ui';
import { cn } from '@/lib/cn';
import { RANGE_PRESETS, rangeLabel, type RangeKey, type ReportTab } from '../_lib/period';

const TABS: { key: ReportTab; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'sales', label: 'Sales' },
  { key: 'customers', label: 'Customers' },
  { key: 'operations', label: 'Operations' },
  { key: 'traffic', label: 'Traffic' },
  { key: 'search', label: 'Search' },
];

/** Date range presets, a custom range, the compare toggle and the report tabs — all kept in the URL. */
export default function ReportControls({ range, from, to, compare, tab, today }: {
  range: RangeKey; from: string; to: string; compare: boolean; tab: ReportTab; today: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [customOpen, setCustomOpen] = useState(range === 'custom');
  const [customFrom, setCustomFrom] = useState(from);
  const [customTo, setCustomTo] = useState(to);

  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) if (v === null) next.delete(k); else next.set(k, v);
    startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  const pill = (active: boolean) =>
    cn(
      'rounded-control border px-3 py-1.5 text-[13px] font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-action-primary',
      active ? 'border-action-primary bg-selected text-action-primary' : 'border-subtle bg-surface text-secondary hover:text-primary',
    );

  return (
    <div className="flex flex-col gap-3" aria-busy={pending}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Date range" className="flex flex-wrap items-center gap-1.5">
          {RANGE_PRESETS.map((p) => (
            <button key={p.key} type="button" aria-pressed={range === p.key} className={pill(range === p.key)} onClick={() => { setCustomOpen(false); go({ range: p.key, from: null, to: null }); }}>
              {p.label}
            </button>
          ))}
          <button type="button" aria-pressed={range === 'custom'} aria-expanded={customOpen} className={cn(pill(range === 'custom'), 'inline-flex items-center gap-1.5')} onClick={() => setCustomOpen((v) => !v)}>
            <CalendarRange size={14} aria-hidden="true" /> Custom
          </button>
          <span className="ml-1 text-[13px] text-secondary" aria-live="polite">{pending ? 'Updating…' : rangeLabel(from, to)}</span>
        </div>
        {tab === 'overview' && <Switch checked={compare} onChange={(v) => go({ compare: v ? null : '0' })} label="Compare with previous period" />}
      </div>

      {customOpen && (
        <form
          className="flex flex-wrap items-end gap-2 rounded-card border border-subtle bg-surface p-3"
          onSubmit={(e) => { e.preventDefault(); go({ range: 'custom', from: customFrom, to: customTo }); }}
        >
          <label className="flex flex-col gap-1 text-[12px] text-secondary">
            From
            <input type="date" required max={today} value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="rounded-control border border-subtle px-2.5 py-1.5 text-[13px] text-primary" />
          </label>
          <label className="flex flex-col gap-1 text-[12px] text-secondary">
            To
            <input type="date" required max={today} min={customFrom} value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="rounded-control border border-subtle px-2.5 py-1.5 text-[13px] text-primary" />
          </label>
          <Button type="submit" variant="primary" size="sm" disabled={!customFrom || !customTo}>Apply</Button>
        </form>
      )}

      <nav aria-label="Report sections" className="flex gap-1 overflow-x-auto border-b border-subtle">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            aria-current={tab === t.key ? 'page' : undefined}
            onClick={() => go({ tab: t.key === 'overview' ? null : t.key })}
            className={cn(
              '-mb-px shrink-0 cursor-pointer whitespace-nowrap border-b-2 px-3.5 py-2 text-[14px] font-medium transition-colors',
              tab === t.key ? 'border-action-primary text-action-primary' : 'border-transparent text-secondary hover:text-primary',
            )}
          >
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
