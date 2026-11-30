'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { formatRupees } from '@/lib/format';
import { cn } from '@/lib/cn';

const H = 270;
const PAD = { top: 64, right: 4, bottom: 26, left: 48 };

const short = (ymd: string) => new Date(`${ymd}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const weekday = (ymd: string) => new Date(`${ymd}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const compactRupees = (v: number) =>
  v >= 1_00_000 ? `₹${(v / 1_00_000).toFixed(v >= 10_00_000 ? 0 : 1)}L` : v >= 1000 ? `₹${+(v / 1000).toFixed(1)}k` : `₹${Math.round(v)}`;

/** Rounds the chart's top value up to a friendly number. */
function niceMax(v: number): number {
  if (v <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[12px] text-secondary">{label}</div>
      <div className="tuw-tabular-nums mt-0.5 truncate text-[18px] font-semibold text-primary">{value}</div>
      {sub && <div className="mt-0.5 text-[12px] text-secondary">{sub}</div>}
    </div>
  );
}

/**
 * Net revenue per day: a summary row, then one bar per day for this period
 * with the previous period as a faint bar behind it when comparing.
 */
export default function SalesChart({ points, compare, previousLabel }: {
  points: Array<{ day: string; value: number; previous: number }>;
  compare: boolean;
  previousLabel: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  // Draw at the container's real width so text never stretches.
  const boxRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setW(Math.max(280, Math.round(entry!.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = points.length;
  const total = points.reduce((a, p) => a + p.value, 0);
  const prevTotal = points.reduce((a, p) => a + p.previous, 0);
  const best = points.reduce<{ day: string; value: number } | null>((b, p) => (p.value > (b?.value ?? 0) ? p : b), null);
  const salesDays = points.filter((p) => p.value > 0).length;
  const change = compare && prevTotal > 0 ? ((total - prevTotal) / prevTotal) * 100 : null;

  const max = niceMax(Math.max(0, ...points.map((p) => Math.max(p.value, compare ? p.previous : 0))));
  const iw = W - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const slot = iw / Math.max(1, n);
  const bar = Math.max(2, Math.min(28, slot * 0.62));
  const y = (v: number) => PAD.top + ih - (Math.max(0, v) / max) * ih;
  const cx = (i: number) => PAD.left + slot * i + slot / 2;
  const ticks = [0, 0.5, 1].map((f) => f * max);
  // Date labels: as many as fit (~70px each), always the last day, never overlapping.
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 70))));
  const labelled = new Set<number>();
  for (let i = 0; i < n; i += every) labelled.add(i);
  if (n > 1) {
    for (const i of [...labelled]) if (i !== 0 && n - 1 - i < every * 0.7) labelled.delete(i);
    labelled.add(n - 1);
  }
  const empty = total <= 0 && (!compare || prevTotal <= 0);
  const a = active !== null ? points[active] : null;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat
          label="Total"
          value={formatRupees(total)}
          sub={change === null ? (compare ? 'Nothing earlier to compare' : undefined) : (
            <span className={cn('inline-flex items-center gap-0.5 font-semibold', change >= 0 ? 'text-success-text' : 'text-error-text')}>
              {change >= 0 ? <ArrowUpRight size={13} aria-hidden="true" /> : <ArrowDownRight size={13} aria-hidden="true" />}
              {Math.abs(change) >= 1000 ? '999%+' : `${Math.abs(change).toFixed(1)}%`}
              <span className="font-normal text-secondary">&nbsp;vs before</span>
            </span>
          )}
        />
        <Stat label="Best day" value={best ? formatRupees(best.value) : '—'} sub={best ? weekday(best.day) : undefined} />
        <Stat label="Average per day" value={formatRupees(n ? total / n : 0)} />
        <Stat label="Days with sales" value={`${salesDays} of ${n}`} />
      </div>

      <div className="relative" ref={boxRef}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block h-auto w-full"
          role="img"
          aria-label={empty ? 'Net revenue per day: no sales in this period' : `Net revenue per day, ${short(points[0]!.day)} to ${short(points[n - 1]!.day)}, total ${formatRupees(total)}`}
          onMouseLeave={() => setActive(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--tuw-border-subtle, #E9E9E9)" strokeDasharray={t ? '3 4' : undefined} />
              <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--tuw-text-secondary, #5D6772)">{compactRupees(t)}</text>
            </g>
          ))}

          {points.map((p, i) => {
            const on = active === i;
            const x = cx(i) - bar / 2;
            const both = compare && p.previous > 0;
            return (
              <g key={p.day}>
                {on && <rect x={PAD.left + slot * i} y={PAD.top} width={slot} height={ih} rx={4} fill="var(--tuw-bg-selected, #F8F5FF)" />}
                {both && <rect x={x} y={y(p.previous)} width={bar} height={y(0) - y(p.previous)} rx={Math.min(4, bar / 2)} fill="var(--tuw-border-strong, #D1D5DB)" opacity={0.6} />}
                {p.value > 0 ? (
                  <rect
                    x={both ? x + bar * 0.18 : x}
                    y={y(p.value)}
                    width={both ? bar * 0.64 : bar}
                    height={Math.max(2, y(0) - y(p.value))}
                    rx={Math.min(4, bar / 2)}
                    fill="var(--tuw-action-primary, #7539FF)"
                    opacity={active === null || on ? 1 : 0.45}
                  />
                ) : !both ? (
                  <circle cx={cx(i)} cy={y(0) - 1.5} r={1.5} fill="var(--tuw-border-strong, #D1D5DB)" />
                ) : null}
              </g>
            );
          })}

          {[...labelled].map((i) => (
            <text
              key={`l-${i}`}
              x={cx(i)}
              y={H - 6}
              textAnchor={slot < 36 ? (i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle') : 'middle'}
              fontSize="11"
              fill="var(--tuw-text-secondary, #5D6772)"
            >
              {short(points[i]!.day)}
            </text>
          ))}

          {points.map((p, i) => (
            <rect
              key={`hit-${p.day}`}
              x={PAD.left + slot * i}
              y={PAD.top}
              width={slot}
              height={ih}
              fill="transparent"
              tabIndex={0}
              aria-label={`${weekday(p.day)}: ${formatRupees(p.value)}${compare ? `, previous period ${formatRupees(p.previous)}` : ''}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              style={{ outline: 'none' }}
            />
          ))}
        </svg>

        {empty && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[13px] text-secondary">No sales in this period</div>
        )}

        {a && active !== null && (
          <div
            role="status"
            className="pointer-events-none absolute z-[2] -translate-x-1/2 whitespace-nowrap rounded-[8px] bg-primary px-2.5 py-1.5 text-[12px] text-white shadow-lg"
            style={{
              left: `clamp(70px, ${(cx(active) / W) * 100}%, calc(100% - 70px))`,
              top: 0,
            }}
          >
            <div className="opacity-80">{weekday(a.day)}</div>
            <div className="font-semibold tabular-nums">{formatRupees(a.value)}</div>
            {compare && <div className="tabular-nums opacity-80">Before: {formatRupees(a.previous)}</div>}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-4 text-[12px] text-secondary">
        <span className="inline-flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-[3px] bg-action-primary" aria-hidden="true" /> This period</span>
        {compare && <span className="inline-flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-[3px] bg-[#D1D5DB]" aria-hidden="true" /> {previousLabel}</span>}
      </div>
    </div>
  );
}
