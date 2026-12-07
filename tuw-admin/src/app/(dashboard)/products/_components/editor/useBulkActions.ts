'use client';

import React from 'react';
import type { ProductItem } from '@/lib/admin-dto';
import { deleteProductsAction, setProductsStatusAction } from '@/server/catalog-actions';
import { useToast } from '@/components/providers/ToastProvider';
import type { RunSaveGuarded } from './useSaveGuards';
import type { useCatalogFilters } from './useCatalogFilters';

type ShowToast = ReturnType<typeof useToast>['showToast'];

interface BulkActionsDeps {
  products: ProductItem[];
  selectedIds: Set<string>;
  clearSelection: () => void;
  setProducts: React.Dispatch<React.SetStateAction<ProductItem[]>>;
  editingProduct: ProductItem | null;
  dispatchEditor: React.Dispatch<{ type: 'PATCH_EDIT_PRODUCT'; patch: Partial<ProductItem> }>;
  setPublicationFilter: ReturnType<typeof useCatalogFilters>['setPublicationFilter'];
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  can: (permission: string) => boolean;
  refused: (what: string) => void;
  runSaveGuarded: RunSaveGuarded;
  saving: boolean;
  closeEditor: () => void;
  showToast: ShowToast;
}

const EXPORT_HEADERS = [
  'Product ID', 'Name', 'Slug', 'Category', 'Style Code', 'Internal S.No', 'HSN', 'Price', 'Stock', 'Sold', 'Status',
];

function exportRow(p: ProductItem): string[] {
  return [
    p.id,
    `"${p.name}"`,
    p.slug,
    p.category,
    p.styleCode ?? '',
    p.internalSerialNo !== undefined ? String(p.internalSerialNo) : '',
    p.hsnCode ?? '',
    p.price.toFixed(2),
    String(p.stock),
    String(p.soldCount),
    p.publicationStatus,
  ];
}

function handleExportSelected(deps: BulkActionsDeps) {
  const selected = deps.products.filter((p) => deps.selectedIds.has(p.id));
  if (selected.length === 0) return;
  const csvContent = [EXPORT_HEADERS.join(','), ...selected.map((p) => exportRow(p).join(','))].join('\n');
  const url = URL.createObjectURL(new Blob([csvContent], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `tuw_products_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 0);
  deps.showToast({
    type: 'success',
    title: 'Selected products exported',
    description: `${selected.length} product${selected.length === 1 ? '' : 's'} exported to CSV.`,
  });
  deps.clearSelection();
}

interface BulkStatusResult {
  updated: string[];
  refused: Array<{ name: string; reason: string }>;
}

function bulkStatusDescription(doneSize: number, skipped: BulkStatusResult['refused'], label: string): string {
  const lead = `${doneSize} product${doneSize === 1 ? '' : 's'} marked ${label}.`;
  if (skipped.length === 0) return lead;
  const shown = skipped.slice(0, 3).map((x) => `${x.name} (${x.reason})`).join(', ');
  const more = skipped.length > 3 ? ` and ${skipped.length - 3} more` : '';
  return `${lead} Skipped: ${shown}${more}.`;
}

function canChangeStatus(deps: BulkActionsDeps, status: 'published' | 'archived'): boolean {
  return deps.can(status === 'archived' ? 'product.archive' : 'product.update');
}

async function handleBulkStatus(deps: BulkActionsDeps, status: 'published' | 'archived', label: string) {
  const ids = [...deps.selectedIds];
  if (ids.length === 0 || deps.saving) return;
  if (!canChangeStatus(deps, status)) return deps.refused('change product status');
  const result = await deps.runSaveGuarded('bulk-status', () => setProductsStatusAction({ ids, status }), 'Not Updated');
  if (!result) return;
  if (!result.ok) return deps.showToast({ type: 'warning', title: 'Not updated', description: result.error.message });
  const done = new Set(result.data.updated);
  deps.setProducts((list) => list.map((p) => (done.has(p.id) ? { ...p, publicationStatus: status } : p)));
  if (deps.editingProduct && done.has(deps.editingProduct.id)) deps.dispatchEditor({ type: 'PATCH_EDIT_PRODUCT', patch: { publicationStatus: status } });
  deps.setPublicationFilter('all');
  deps.setCurrentPage(1);
  const { refused: skipped } = result.data;
  deps.showToast({
    type: skipped.length ? 'warning' : 'success',
    title: skipped.length ? 'Partly Updated' : 'Bulk Update Applied',
    description: bulkStatusDescription(done.size, skipped, label),
  });
  deps.clearSelection();
}

async function removeProducts(deps: BulkActionsDeps, ids: string[]) {
  if (!deps.can('product.archive')) { deps.refused('delete products'); return false; }
  const result = await deps.runSaveGuarded('bulk-delete', () => deleteProductsAction({ ids }), 'Not Deleted');
  if (!result) return false;
  if (!result.ok) { deps.showToast({ type: 'warning', title: 'Not deleted', description: result.error.message }); return false; }
  const gone = new Set(result.data.deleted);
  deps.setProducts((list) => list.filter((p) => !gone.has(p.id)));
  return true;
}

async function handleBulkDelete(deps: BulkActionsDeps) {
  const ids = [...deps.selectedIds];
  if (ids.length === 0 || deps.saving) return;
  if (!window.confirm(`Delete ${ids.length} product${ids.length === 1 ? '' : 's'} from the catalog? They disappear from the store; past orders keep their records.`)) return;
  if (!(await removeProducts(deps, ids))) return;
  if (deps.editingProduct && deps.selectedIds.has(deps.editingProduct.id)) deps.closeEditor();
  deps.setCurrentPage(1);
  deps.showToast({ type: 'success', title: 'Bulk delete applied', description: `${ids.length} product${ids.length === 1 ? '' : 's'} removed from the catalog.` });
  deps.clearSelection();
}

export function useBulkActions(deps: Omit<BulkActionsDeps, 'showToast'>) {
  const { showToast } = useToast();
  const full: BulkActionsDeps = { ...deps, showToast };
  return {
    handleExportSelected: () => handleExportSelected(full),
    handleBulkStatus: (status: 'published' | 'archived', label: string) => handleBulkStatus(full, status, label),
    removeProducts: (ids: string[]) => removeProducts(full, ids),
    handleBulkDelete: () => handleBulkDelete(full),
  };
}
