'use client';

import React from 'react';
import { parseCompareAtPrice } from '@tuw/heart/modules/catalog/rules';
import { resolveVariants, recomputeVariants, minFromPrice, pruneAdjustments, roundPrice } from '@tuw/heart/modules/catalog/variants';
import { isValidHsnCode } from '@tuw/heart/modules/catalog/planner';
import type { ProductItem } from '@/lib/admin-dto';
import { createProductAction, updateProductAction } from '@/server/catalog-actions';
import { useToast } from '@/components/providers/ToastProvider';
import { storefrontNote, variantDraftError } from './productEditorUtils';
import { buildCreateInput, buildUpdateInput } from './savePayloads';
import type { RunSaveGuarded } from './useSaveGuards';
import type { useProductEditorDraft } from './useProductEditorDraft';

type ShowToast = ReturnType<typeof useToast>['showToast'];
type DraftVm = ReturnType<typeof useProductEditorDraft>;

interface ProductSaveDeps {
  draft: DraftVm;
  editingProduct: ProductItem | null;
  isCreating: boolean;
  saving: boolean;
  runSaveGuarded: RunSaveGuarded;
  revealField: (field: string) => void;
  closeEditor: () => void;
  setProducts: React.Dispatch<React.SetStateAction<ProductItem[]>>;
  colorValues: string[];
  sizeValues: string[];
  showToast: ShowToast;
}

function showSaveError(deps: ProductSaveDeps, error: { message: string; details: { field?: string | undefined }[] }) {
  const fieldName = error.details[0]?.field ?? '';
  if (fieldName) deps.revealField(fieldName);
  deps.showToast({ type: 'warning', title: 'Not saved', description: error.message });
}

function warnDroppedPreviews(deps: ProductSaveDeps) {
  const droppedCount = deps.draft.formImages.filter((im) => !im.persisted).length;
  if (droppedCount > 0) {
    deps.showToast({
      type: 'info',
      title: 'Session previews dropped',
      description: `${droppedCount} uploaded preview${droppedCount === 1 ? '' : 's'} can't persist as files — add URLs to keep them.`,
    });
  }
}

async function submitCreate(deps: ProductSaveDeps) {
  const priceNum = parseFloat(deps.draft.formPrice) || 0;
  const compare = parseCompareAtPrice(deps.draft.formComparePrice, priceNum);
  if (compare.error) {
    deps.draft.setFormCompareError(compare.error);
    deps.revealField('compareAtPrice');
    deps.showToast({ type: 'warning', title: 'Check compare-at price', description: compare.error });
    return;
  }
  deps.draft.setFormCompareError(null);
  const created = await deps.runSaveGuarded('create', () =>
    createProductAction(buildCreateInput(deps.draft, compare.value, deps.colorValues, deps.sizeValues)), 'Not Created');
  if (!created) return;
  if (!created.ok) return showSaveError(deps, created.error);
  deps.setProducts((list) => [created.data.product as unknown as ProductItem, ...list]);
  deps.showToast({ type: 'success', title: 'Product created', description: `"${created.data.product.name}" was saved. ${created.data.product.publicationStatus === 'published' ? storefrontNote(created.data.storefront) : 'It stays hidden until published.'}` });
  warnDroppedPreviews(deps);
  deps.closeEditor();
}

interface PreparedUpdate {
  baseNum: number;
  minPrice: number;
  compareValue: number | undefined;
  cleanAdjustments: Record<string, number>;
  submitVariants: ReturnType<typeof recomputeVariants>;
}

function prepareUpdate(deps: ProductSaveDeps, current: ProductItem): PreparedUpdate | null {
  const parsedBase = parseFloat(deps.draft.formPrice);
  const baseNum = roundPrice(
    !isNaN(parsedBase) && parsedBase >= 0 ? parsedBase : current.basePrice ?? current.price
  );
  const draftError = variantDraftError(deps.draft.formVariants);
  if (draftError) {
    deps.showToast({ type: 'warning', title: 'Check variants', description: draftError });
    deps.revealField('variants');
    return null;
  }
  const draftVariants = deps.draft.formVariants.length > 0 ? deps.draft.formVariants : resolveVariants(current);
  const submitVariants = recomputeVariants(baseNum, deps.draft.formAdjustments, draftVariants).map((v) => {
    const { priceOverridden, ...rest } = v;
    return priceOverridden ? { ...rest, priceOverridden: true as const } : rest;
  });
  const minPrice = submitVariants.length > 0 ? minFromPrice(submitVariants) : baseNum;
  const compare = parseCompareAtPrice(deps.draft.formComparePrice, minPrice);
  if (compare.error) {
    deps.draft.setFormCompareError(compare.error);
    deps.revealField('compareAtPrice');
    deps.showToast({ type: 'warning', title: 'Check compare-at price', description: compare.error });
    return null;
  }
  deps.draft.setFormCompareError(null);
  const cleanAdjustments = pruneAdjustments(deps.draft.formAdjustments, deps.draft.formAttributes).next;
  return { baseNum, minPrice, compareValue: compare.value, cleanAdjustments, submitVariants };
}

async function submitUpdate(deps: ProductSaveDeps, current: ProductItem) {
  const prepared = prepareUpdate(deps, current);
  if (!prepared) return;
  const { baseNum, minPrice, compareValue, cleanAdjustments, submitVariants } = prepared;
  const updated = await deps.runSaveGuarded('update', () =>
    updateProductAction(buildUpdateInput({
      draft: deps.draft, editingProduct: current, baseNum, minPrice, compareValue,
      cleanAdjustments, submitVariants, colorValues: deps.colorValues, sizeValues: deps.sizeValues,
    })), 'Not Saved');
  if (!updated) return;
  if (!updated.ok) return showSaveError(deps, updated.error);
  deps.setProducts((list) => list.map((p) => (p.id === current.id ? (updated.data.product as unknown as ProductItem) : p)));
  deps.showToast({ type: 'success', title: 'Product updated', description: `Changes saved. ${storefrontNote(updated.data.storefront)}` });
  warnDroppedPreviews(deps);
  deps.closeEditor();
}

async function handleEditSubmit(deps: ProductSaveDeps, e: React.FormEvent) {
  e.preventDefault();
  if (deps.saving) return;
  if (!isValidHsnCode(deps.draft.formHsn)) {
    deps.revealField('hsnCode');
    deps.showToast({
      type: 'warning',
      title: 'Check HSN code',
      description: 'HSN/SAC must be 4–8 digits, or left blank.',
    });
    return;
  }
  if (deps.isCreating) {
    await submitCreate(deps);
    return;
  }
  if (!deps.editingProduct) return;
  await submitUpdate(deps, deps.editingProduct);
}

export function useProductSave(deps: Omit<ProductSaveDeps, 'showToast'>) {
  const { showToast } = useToast();
  const full: ProductSaveDeps = { ...deps, showToast };
  return {
    handleEditSubmit: (e: React.FormEvent) => handleEditSubmit(full, e),
    showSaveError: (error: { message: string; details: { field?: string | undefined }[] }) => showSaveError(full, error),
  };
}
