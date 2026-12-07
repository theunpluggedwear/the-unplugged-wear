'use client';

import React, { useRef } from 'react';
import { useRouter } from 'next/navigation';
import { importListingAction } from '@/server/catalog-actions';
import { groupImportRows, parseQikinkListing } from '@tuw/heart/modules/catalog/planner';
import { useToast } from '@/components/providers/ToastProvider';
import { importReducer, initialImportState, isImporting, importPreviewOf } from './importMachine';
import type { ImportPreview } from './sections/types';


type ShowToast = ReturnType<typeof useToast>['showToast'];

interface ImportExportDeps {
  can: (permission: string) => boolean;
  refused: (what: string) => void;
  withGuard: <T>(setFlag: (value: boolean) => void, run: () => Promise<T>, failureTitle: string) => Promise<T | null>;
  showToast: ShowToast;
  setImportPreview: (next: React.SetStateAction<ImportPreview | null>) => void;
  setImporting: (busy: boolean) => void;
  importPreview: ImportPreview | null;
  importing: boolean;
  importCancelledRef: React.RefObject<boolean>;
  csvInputRef: React.RefObject<HTMLInputElement | null>;
  refresh: () => void;
}

interface CsvState {
  rows: string[][];
  row: string[];
  cell: string;
}

function consumeQuoted(text: string, start: number, state: CsvState): number {
  for (let j = start; j < text.length; j += 1) {
    const ch = text[j];
    if (ch !== '"') {
      state.cell += ch;
      continue;
    }
    if (text[j + 1] === '"') {
      state.cell += '"';
      j += 1;
      continue;
    }
    return j + 1;
  }
  return text.length;
}

export function parseCsv(text: string): string[][] {
  const state: CsvState = { rows: [], row: [], cell: '' };
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      i = consumeQuoted(text, i + 1, state) - 1;
    } else if (ch === ',') {
      state.row.push(state.cell);
      state.cell = '';
    } else if (ch === '\n') {
      state.row.push(state.cell);
      state.rows.push(state.row);
      state.row = [];
      state.cell = '';
    } else if (ch !== '\r') {
      state.cell += ch;
    }
  }
  if (state.cell !== '' || state.row.length > 0) {
    state.row.push(state.cell);
    state.rows.push(state.row);
  }
  return state.rows.filter((r) => r.some((c) => c.trim() !== ''));
}

interface ListingColumns {
  cSerial: number;
  cSizes: number;
  cColors: number;
  cWeight: number;
  cShip: number;
  cPrice: number;
  cPlace: number;
  cDims: number;
  cTax: number;
  cGender: number;
  cHsn: number;
  cCategory: number;
  cStyle: number;
}

function findListingColumns(headers: string[]): ListingColumns {
  const col = (names: string[]) => {
    for (const n of names) {
      const i = headers.indexOf(n);
      if (i >= 0) return i;
    }
    return -1;
  };
  return {
    cStyle: col(['style']),
    cSerial: col(['s.no', 's no', 'serial no', 'serial number', 'sno']),
    cSizes: col(['sizes', 'size']),
    cColors: col(['colors', 'color']),
    cWeight: col(['weight']),
    cShip: col(['shipping weight', 'ship weight']),
    cPrice: col(['base price', 'price']),
    cPlace: col(['placements', 'placement']),
    cDims: col(['package dimensions (lxbxh)', 'package dimensions', 'dimensions', 'package dimension']),
    cTax: col(['tax rate', 'tax']),
    cGender: col(['gender']),
    cHsn: col(['hsn', 'hsn code', 'hsn/sac']),
    cCategory: col(['category', 'product category']),
  };
}

function buildListingRows(grid: string[][], headerRowIndex: number, cols: ListingColumns) {
  const sheetRows: number[] = [];
  const listing = grid.slice(headerRowIndex + 1).map((cells, i) => {
    sheetRows.push(headerRowIndex + i + 2);
    const get = (c: number) => (c >= 0 ? (cells[c] ?? '').trim() : '');
    return {
      qikinkId: get(cols.cSerial), gender: get(cols.cGender), style: get(cols.cStyle), sizes: get(cols.cSizes),
      colors: get(cols.cColors), placements: get(cols.cPlace), basePriceINR: get(cols.cPrice),
      weightGrams: get(cols.cWeight), shippingWeightGrams: get(cols.cShip), packageDimensionsCm: get(cols.cDims),
      taxRatePercent: get(cols.cTax), hsn: get(cols.cHsn), category: get(cols.cCategory),
    };
  });
  return { listing, sheetRows };
}

function handleImportFile(deps: ImportExportDeps, file: File | undefined) {
  if (!file) return;
  if (!/\.csv$/i.test(file.name)) {
    deps.showToast({
      type: 'info',
      title: 'Save as CSV first',
      description: 'Binary .xls workbooks cannot be parsed — re-save the sheet as CSV and drop it here.',
    });
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const grid = parseCsv(typeof reader.result === 'string' ? reader.result : '');
    if (grid.length < 2) {
      deps.showToast({ type: 'warning', title: 'Empty sheet', description: `"${file.name}" has no data rows.` });
      return;
    }
    const headerRowIndex = grid.findIndex((cells) => {
      const normalized = cells.map((cell) => cell.trim().toLowerCase());
      return (
        normalized.includes('style') &&
        normalized.some((cell) => ['sizes', 'size', 'base price', 'price'].includes(cell))
      );
    });
    const headerRow = grid[headerRowIndex];
    if (headerRowIndex < 0 || !headerRow) {
      deps.showToast({
        type: 'warning',
        title: 'Header row not found',
        description: 'Expected a Style column plus sizes or Base Price. Re-save the Final Listing sheet as CSV.',
      });
      return;
    }
    const headers = headerRow.map((h) => h.trim().toLowerCase());
    const cols = findListingColumns(headers);
    const { listing, sheetRows } = buildListingRows(grid, headerRowIndex, cols);
    const parsed = parseQikinkListing(listing);
    const grouped = groupImportRows(parsed.rows);
    deps.setImportPreview({
      fileName: file.name,
      groups: grouped.groups,
      listing,
      errors: [...parsed.issues, ...grouped.issues].map((issue) => ({ row: sheetRows[issue.row - 1] ?? issue.row, message: issue.message })),
      hasCategoryColumn: cols.cCategory >= 0,
    });
  };
  reader.readAsText(file);
}

function showImportResult(
  deps: ImportExportDeps,
  data: { created: number; updated: number; failedRows: number }
) {
  deps.setImportPreview(null);
  if (deps.csvInputRef.current) deps.csvInputRef.current.value = '';
  const { created, updated, failedRows } = data;
  deps.showToast({
    type: failedRows ? 'warning' : 'success',
    title: failedRows ? 'Import Partly Done' : 'Import Staged',
    description: `${created} new draft${created === 1 ? '' : 's'}, ${updated} already in the catalog${failedRows ? `, ${failedRows} row${failedRows === 1 ? '' : 's'} refused` : ''}. Review prices and publish each from the catalog.`,
  });
  deps.refresh();
}

async function applyImport(deps: ImportExportDeps) {
  if (!deps.importPreview || deps.importPreview.groups.length === 0 || deps.importing) return;
  if (!deps.can('product.import')) return deps.refused('import products');
  const result = await deps.withGuard(deps.setImporting, () => importListingAction({
    rows: deps.importPreview!.listing,
  }), 'Import Failed');
  if (deps.importCancelledRef.current) return;
  if (!result) return;
  if (!result.ok) return deps.showToast({ type: 'warning', title: 'Import failed', description: result.error.message });
  showImportResult(deps, result.data);
}

export function useImportExport(deps: {
  can: (permission: string) => boolean;
  refused: (what: string) => void;
  withGuard: ImportExportDeps['withGuard'];
}) {
  const { showToast } = useToast();
  const router = useRouter();
  const [importState, dispatchImport] = React.useReducer(importReducer, initialImportState);
  const importPreview = importPreviewOf(importState);
  const importing = isImporting(importState);
  const importCancelledRef = useRef(false);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const setImportPreview = (next: React.SetStateAction<ImportPreview | null>) => {
    const value = typeof next === 'function' ? next(importPreview) : next;
    if (value === null) {
      if (importing) importCancelledRef.current = true;
      dispatchImport({ type: 'CANCEL' });
      return;
    }
    importCancelledRef.current = false;
    dispatchImport({ type: 'SHOW_PREVIEW', preview: value });
  };

  const setImporting = (busy: boolean) => {
    dispatchImport({ type: busy ? 'START_IMPORT' : 'FINISH_IMPORT' });
  };

  const full: ImportExportDeps = {
    can: deps.can,
    refused: deps.refused,
    withGuard: deps.withGuard,
    showToast,
    setImportPreview,
    setImporting,
    importPreview,
    importing,
    importCancelledRef,
    csvInputRef,
    refresh: () => router.refresh(),
  };

  return {
    importPreview,
    importing,
    importVariantTotal: importPreview?.groups.reduce((total, group) => total + group.variants.length, 0) ?? 0,
    csvInputRef,
    setImportPreview,
    handleImportFile: (file: File | undefined) => handleImportFile(full, file),
    applyImport: () => applyImport(full),
  };
}
