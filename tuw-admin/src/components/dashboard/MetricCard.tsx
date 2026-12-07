import React from 'react';
import SurfaceCard from '@/components/ui/SurfaceCard';
import { type SparklineTone } from './Sparkline';
import { KpiChart, type KpiChartKind } from './KpiChart';
import { TrendBadge } from './TrendBadge';

const styles = new Proxy<Record<string, string>>({}, { get: (_t, p) => 'home-' + String(p) });

interface MetricCardProps {
  label: string;
  value: string | number;
  tabular?: boolean;
  delta: string;
  deltaTone?: 'up' | 'down';
  vsText?: string;
  sparkTone: SparklineTone;
  sparkValues?: number[];
  sparkDays?: string[] | undefined;
  chartKind?: KpiChartKind;
  formatValue?: (value: number) => string;
  showTotal?: boolean;
}

export function MetricCard({
  label,
  value,
  tabular = true,
  delta,
  deltaTone = 'up',
  vsText = 'vs yesterday',
  sparkTone,
  sparkValues,
  sparkDays,
  chartKind = 'area',
  formatValue = (v) => String(Math.round(v)),
  showTotal = false,
}: MetricCardProps) {
  return (
    <SurfaceCard padding="20px 24px" gap="8px" hoverable className={styles.kpiCard}>
      <span className={styles.kpiLabel}>{label}</span>
      <span className={tabular ? `${styles.kpiValue} tuw-tabular-nums` : styles.kpiValue}>{value}</span>
      <div className={styles.kpiBottomRow}>
        <TrendBadge value={delta} tone={deltaTone} />
        <span className={styles.trendVs}>{vsText}</span>
      </div>
      <KpiChart
        values={sparkValues ?? []}
        days={sparkDays}
        kind={chartKind}
        format={formatValue}
        label={`${label} per day`}
        tone={sparkTone}
        showTotal={showTotal}
      />
    </SurfaceCard>
  );
}
