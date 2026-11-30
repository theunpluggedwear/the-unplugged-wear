'use client';

import React, { useId, useState } from 'react';

export type KpiChartKind = 'area' | 'bar' | 'line';

interface KpiChartProps {
  /** One value per day, oldest first. */
  values: number[];
  /** IST dates (YYYY-MM-DD) matching `values`. */
  days?: string[];
  kind: KpiChartKind;
  /** Formats a value for the tooltip, e.g. rupees or a count. */
  format: (value: number) => string;
  /** Accessible name, e.g. "Orders per day". */
  label: string;
  tone?: 'up' | 'down';
  /** Sum the period under the chart (makes sense for revenue and orders, not averages or rates). */
  showTotal?: boolean;
}

const W = 300;
const H = 64;
const PAD_TOP = 6;

const dayLabel = (ymd?: string) =>
  ymd ? new Date(`${ymd}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';

/**
 * Small, real chart for a KPI card: bars for counts, an area for money, a line
 * for rates. Hover or focus a day to read its value; an all-zero period says
 * so instead of drawing a made-up curve.
 */
export function KpiChart({ values, days, kind, format, label, tone = 'up', showTotal = false }: KpiChartProps) {
  const gradId = useId();
  const [active, setActive] = useState<number | null>(null);
  const n = values.length;
  const max = Math.max(0, ...values);
  const empty = n === 0 || max <= 0;
  const color = tone === 'down' ? 'var(--tuw-status-danger, #EF4444)' : 'var(--tuw-action-primary, #7539FF)';
  const y = (v: number) => H - ((v / (max || 1)) * (H - PAD_TOP));
  const x = (i: number) => (n <= 1 ? W / 2 : (i * W) / (n - 1));
  const slot = W / Math.max(1, n);

  const linePath = values.map((v, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const total = values.reduce((a, b) => a + b, 0);
  const summary = empty ? `${label}: no activity in this period` : `${label}: ${values.map((v, i) => `${dayLabel(days?.[i])} ${format(v)}`).join(', ')}`;

  const tipIndex = active ?? null;
  const tipLeftPct = tipIndex === null ? 0 : kind === 'bar' ? ((tipIndex + 0.5) * slot * 100) / W : (x(tipIndex) * 100) / W;

  return (
    <div className="home-kpiChart" style={{ position: 'relative' }}>
      {tipIndex !== null && !empty && (
        <div
          role="status"
          className="home-kpiChartTip"
          style={{ left: `clamp(40px, ${tipLeftPct}%, calc(100% - 40px))` }}
        >
          <span>{dayLabel(days?.[tipIndex])}</span>
          <strong className="tuw-tabular-nums">{format(values[tipIndex] ?? 0)}</strong>
        </div>
      )}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={summary}
        style={{ width: '100%', height: 64, display: 'block', overflow: 'visible' }}
        onMouseLeave={() => setActive(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="0" x2={W} y1={H - 0.5} y2={H - 0.5} stroke="var(--tuw-border-subtle, #E9E9E9)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        {empty ? (
          <line x1="0" x2={W} y1={H - 1} y2={H - 1} stroke="var(--tuw-text-tertiary, #9CA3AF)" strokeDasharray="4 4" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        ) : kind === 'bar' ? (
          values.map((v, i) => {
            const h = Math.max(v > 0 ? 3 : 0, H - y(v));
            const bw = Math.max(2, slot * 0.62);
            return (
              <rect
                key={i}
                x={i * slot + (slot - bw) / 2}
                y={H - h}
                width={bw}
                height={h}
                rx={Math.min(3, bw / 2)}
                fill={color}
                opacity={active === null || active === i ? 1 : 0.35}
              />
            );
          })
        ) : (
          <>
            {kind === 'area' && <path d={`${linePath} L ${x(n - 1)} ${H} L ${x(0)} ${H} Z`} fill={`url(#${gradId})`} />}
            <path d={linePath} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </>
        )}
        {!empty && kind !== 'bar' && active !== null && (
          <line x1={x(active)} x2={x(active)} y1={0} y2={H} stroke="var(--tuw-border-strong, #D1D5DB)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        )}
        {/* Hit areas: one per day, for mouse and keyboard. */}
        {!empty && values.map((_, i) => (
          <rect
            key={`hit-${i}`}
            x={i * slot}
            y={0}
            width={slot}
            height={H}
            fill="transparent"
            tabIndex={0}
            aria-label={`${dayLabel(days?.[i])}: ${format(values[i] ?? 0)}`}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            style={{ outline: 'none', cursor: 'default' }}
          />
        ))}
      </svg>
      {!empty && kind !== 'bar' && active !== null && (
        <span
          aria-hidden="true"
          className="home-kpiChartDot"
          style={{ left: `${(x(active) * 100) / W}%`, top: y(values[active] ?? 0) }}
        />
      )}
      <div className="home-kpiChartAxis">
        <span>{dayLabel(days?.[0])}</span>
        <span>{empty ? 'No activity in this period' : showTotal ? `${format(total)} in ${n} days` : `${n} days`}</span>
        <span>{dayLabel(days?.[n - 1])}</span>
      </div>
    </div>
  );
}
