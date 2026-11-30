/** Report date ranges. All dates are IST calendar days (YYYY-MM-DD), inclusive. */
export type RangeKey = '7d' | '30d' | '90d' | 'month' | 'custom';
export type ReportTab = 'overview' | 'sales' | 'customers' | 'operations' | 'traffic' | 'search';

export const RANGE_PRESETS: { key: Exclude<RangeKey, 'custom'>; label: string }[] = [
  { key: '7d', label: '7 days' },
  { key: '30d', label: '30 days' },
  { key: '90d', label: '90 days' },
  { key: 'month', label: 'This month' },
];

const DAY = 86_400_000;
const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const isYmd = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

export function todayIst(now = Date.now()): string {
  return ymd(now + 5.5 * 3600_000);
}

export interface ResolvedRange {
  key: RangeKey;
  from: string;
  to: string;
  compare: boolean;
  tab: ReportTab;
}

/** Reads ?range, ?from, ?to, ?compare, ?tab. Defaults: last 30 days, compare on, Overview. */
export function resolveRange(params: Record<string, string | undefined>, now = Date.now()): ResolvedRange {
  const today = todayIst(now);
  const t = Date.parse(`${today}T00:00:00Z`);
  const tab: ReportTab = (['sales', 'customers', 'operations', 'traffic', 'search'] as const).find((t) => t === params.tab) ?? 'overview';
  const compare = params.compare !== '0';
  const key = (['7d', '30d', '90d', 'month', 'custom'] as const).find((k) => k === params.range) ?? '30d';
  if (key === 'custom' && isYmd(params.from) && isYmd(params.to)) {
    let [from, to] = params.from <= params.to ? [params.from, params.to] : [params.to, params.from];
    if (to > today) to = today;
    if (from > to) from = to;
    // At most a year at a time.
    if (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`) > 365 * DAY) from = ymd(Date.parse(`${to}T00:00:00Z`) - 365 * DAY);
    return { key, from, to, compare, tab };
  }
  if (key === 'month') return { key, from: `${today.slice(0, 8)}01`, to: today, compare, tab };
  const days = key === '7d' ? 7 : key === '90d' ? 90 : 30;
  return { key: key === 'custom' ? '30d' : key, from: ymd(t - (days - 1) * DAY), to: today, compare, tab };
}

export function rangeLabel(from: string, to: string): string {
  const f = (d: string, year: boolean) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) });
  return from === to ? f(from, true) : `${f(from, from.slice(0, 4) !== to.slice(0, 4))} – ${f(to, true)}`;
}
