'use client';

import { useEffect, useRef, useState } from 'react';
import type React from 'react';
import type { SizeChart } from '@tuw/heart/modules/catalog';
import { saveSizeChartAction, deleteSizeChartAction } from '@/server/catalog-actions';
import { useToast } from '@/components/providers/ToastProvider';
import { parseChartCell } from './productEditorUtils';

type ShowToast = ReturnType<typeof useToast>['showToast'];
type ChartTimers = Map<string, { timer: ReturnType<typeof setTimeout>; commit: () => void }>;

interface SizeChartsDeps {
  charts: SizeChart[];
  setCharts: React.Dispatch<React.SetStateAction<SizeChart[]>>;
  timers: { current: ChartTimers };
  showToast: ShowToast;
}

function persistChart(deps: SizeChartsDeps, chart: SizeChart, delay = 0) {
  const pending = deps.timers.current.get(chart.id);
  if (pending) clearTimeout(pending.timer);
  const commit = () => {
    deps.timers.current.delete(chart.id);
    if (chart.rows.some((r) => Object.values(r.measures).some((v) => parseChartCell(v) === null))) return;
    const rows = chart.rows.map((r) => ({ ...r, measures: Object.fromEntries(Object.entries(r.measures).map(([k, v]) => [k, parseChartCell(v)!])) }));
    void saveSizeChartAction({ id: chart.id, name: chart.name, columns: chart.columns, rows }).then((r) => {
      if (!r.ok) deps.showToast({ type: 'warning', title: 'Size chart not saved', description: r.error.message });
    });
  };
  deps.timers.current.set(chart.id, { timer: setTimeout(commit, delay), commit });
}

function updateChart(deps: SizeChartsDeps, chartId: string, change: (c: SizeChart) => SizeChart, delay = 0) {
  const chart = deps.charts.find((c) => c.id === chartId);
  if (!chart) return false;
  const next = change(chart);
  deps.setCharts((list) => list.map((c) => (c.id === chartId ? next : c)));
  persistChart(deps, next, delay);
  return true;
}

function createSizeChart(deps: SizeChartsDeps, name: string) {
  const trimmed = name.trim();
  if (!trimmed) return false;
  if (deps.charts.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
    deps.showToast({ type: 'warning', title: 'Duplicate chart', description: `"${trimmed}" already exists.` });
    return false;
  }
  void saveSizeChartAction({ name: trimmed, columns: [], rows: [] }).then((r) => {
    if (r.ok) deps.setCharts(r.data);
    else deps.showToast({ type: 'warning', title: 'Size chart not saved', description: r.error.message });
  });
  return true;
}

function deleteSizeChart(deps: SizeChartsDeps, id: string) {
  void deleteSizeChartAction({ id }).then((r) => {
    if (r.ok) deps.setCharts(r.data);
    else deps.showToast({ type: 'warning', title: 'Not deleted', description: r.error.message });
  });
}

function addSizeChartRow(deps: SizeChartsDeps, chartId: string, size: string) {
  const trimmed = size.trim();
  const chart = deps.charts.find((c) => c.id === chartId);
  if (!trimmed || !chart) return false;
  if (chart.rows.some((r) => r.size.toLowerCase() === trimmed.toLowerCase())) {
    deps.showToast({ type: 'warning', title: 'Duplicate size', description: `"${trimmed}" is already in ${chart.name}.` });
    return false;
  }
  const blank = Object.fromEntries(chart.columns.map((k) => [k, 0]));
  return updateChart(deps, chartId, (c) => ({ ...c, rows: [...c.rows, { size: trimmed, measures: blank }] }));
}

function addSizeChartColumn(deps: SizeChartsDeps, chartId: string, column: string) {
  const name = column.trim();
  const chart = deps.charts.find((c) => c.id === chartId);
  if (!name || !chart) return false;
  if (chart.columns.some((c) => c.toLowerCase() === name.toLowerCase())) {
    deps.showToast({ type: 'warning', title: 'Duplicate column', description: `"${name}" is already in ${chart.name}.` });
    return false;
  }
  return updateChart(deps, chartId, (c) => ({ ...c, columns: [...c.columns, name], rows: c.rows.map((r) => ({ ...r, measures: { ...r.measures, [name]: 0 } })) }));
}

export function useSizeCharts(initialSizeCharts: SizeChart[]) {
  const { showToast } = useToast();
  const [sizeCharts, setSizeCharts] = useState<SizeChart[]>(initialSizeCharts);
  const [chartColDrafts, setChartColDrafts] = useState<Record<string, string>>({});
  const timers = useRef<ChartTimers>(new Map());

  useEffect(() => () => {
    timers.current.forEach(({ timer }) => clearTimeout(timer));
    timers.current.clear();
  }, []);

  const flushChartTimers = () => {
    timers.current.forEach(({ timer, commit }) => {
      clearTimeout(timer);
      commit();
    });
    timers.current.clear();
  };

  const deps: SizeChartsDeps = { charts: sizeCharts, setCharts: setSizeCharts, timers, showToast };
  return {
    sizeCharts,
    chartColDrafts,
    setChartColDrafts,
    flushChartTimers,
    createSizeChart: (name: string) => createSizeChart(deps, name),
    deleteSizeChart: (id: string) => deleteSizeChart(deps, id),
    addSizeChartRow: (chartId: string, size: string) => addSizeChartRow(deps, chartId, size),
    removeSizeChartRow: (chartId: string, size: string) =>
      updateChart(deps, chartId, (c) => ({ ...c, rows: c.rows.filter((r) => r.size !== size) })),
    addSizeChartColumn: (chartId: string, column: string) => addSizeChartColumn(deps, chartId, column),
    patchSizeChartCell: (chartId: string, size: string, key: string, raw: string) =>
      updateChart(deps, chartId, (c) => ({ ...c, rows: c.rows.map((r) => (r.size === size ? { ...r, measures: { ...r.measures, [key]: raw } } : r)) }), 700),
  };
}
