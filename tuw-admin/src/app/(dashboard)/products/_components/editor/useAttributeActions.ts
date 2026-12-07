'use client';

import React, { useState } from 'react';
import type { LibraryAttribute } from '@tuw/heart/modules/catalog';
import { normalizeAttributeDisplayType } from '@tuw/heart/modules/catalog/rules';
import { pruneAdjustments } from '@tuw/heart/modules/catalog/variants';
import type { ProductAttribute, ProductDiscount } from '@/lib/admin-dto';
import { useToast } from '@/components/providers/ToastProvider';
import { colorsSizesOf } from './productEditorUtils';

type ShowToast = ReturnType<typeof useToast>['showToast'];

interface AttributeActionsDeps {
  initialLibrary: LibraryAttribute[];
  libraryAttributes: LibraryAttribute[];
  setLibraryAttributes: React.Dispatch<React.SetStateAction<LibraryAttribute[]>>;
  formAttributes: ProductAttribute[];
  setFormAttributes: React.Dispatch<React.SetStateAction<ProductAttribute[]>>;
  attrDrafts: Record<string, string>;
  setAttrDrafts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  newAttrName: string;
  setNewAttrName: React.Dispatch<React.SetStateAction<string>>;
  formAdjustments: Record<string, number>;
  setFormAdjustments: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  setFormDiscounts: React.Dispatch<React.SetStateAction<ProductDiscount[]>>;
  addDiscountRef: React.RefObject<HTMLDivElement | null>;
  formPrice: string;
  editingProductId?: string | undefined;
  rebuildMatrix: (colors: string[], sizes: string[], basePrice: number, productId: string) => void;
  showToast: ShowToast;
}

function createLibraryAttribute(deps: AttributeActionsDeps, name: string): string {
  const id = `new:${name}`;
  deps.setLibraryAttributes((list) => [...list, { id, name, slug: '', values: [], swatchHex: {}, displayType: 'pill', enabled: true, showOnPdp: true, showOnCheckout: false, showOnAdmin: true, productCount: 0, core: false }]);
  return id;
}

function addLibraryValue(deps: AttributeActionsDeps, id: string, value: string) {
  deps.setLibraryAttributes((list) => list.map((a) => (a.id === id ? { ...a, values: [...a.values, value] } : a)));
}

function rebuildMatrixIfAxis(deps: AttributeActionsDeps, name: string, next: ProductAttribute[]) {
  if (name !== 'Color' && name !== 'Size') return;
  const { colors, sizes } = colorsSizesOf(next);
  deps.rebuildMatrix(colors, sizes, parseFloat(deps.formPrice) || 0, deps.editingProductId ?? 'PRD');
}

function syncCommittedValue(deps: AttributeActionsDeps, attr: ProductAttribute, value: string) {
  if (!attr.libraryId) return;
  const lib = deps.libraryAttributes.find((l) => l.id === attr.libraryId);
  const known = (lib?.values ?? []).some((x) => x.toLowerCase() === value.toLowerCase());
  if (!known) addLibraryValue(deps, attr.libraryId, value);
}

function commitAttrValue(deps: AttributeActionsDeps, name: string, v: string): boolean {
  const value = v.trim();
  if (!value) return false;
  const attr = deps.formAttributes.find((a) => a.name === name);
  if (!attr) return false;
  if (attr.values.some((x) => x.toLowerCase() === value.toLowerCase())) {
    deps.showToast({ type: 'warning', title: 'Duplicate value', description: `"${value}" is already a ${name} value.` });
    return false;
  }
  const next = deps.formAttributes.map((a) => (a.name === name ? { ...a, values: [...a.values, value] } : a));
  deps.setFormAttributes(next);
  syncCommittedValue(deps, attr, value);
  rebuildMatrixIfAxis(deps, name, next);
  return true;
}

function addAttrValue(deps: AttributeActionsDeps, name: string) {
  const v = (deps.attrDrafts[name] ?? '').trim();
  if (!v) return;
  if (commitAttrValue(deps, name, v)) {
    deps.setAttrDrafts((prev) => ({ ...prev, [name]: '' }));
  }
}

function removeAttrValue(deps: AttributeActionsDeps, name: string, value: string) {
  const next = deps.formAttributes.map((a) =>
    a.name === name ? { ...a, values: a.values.filter((x) => x !== value) } : a
  );
  deps.setFormAttributes(next);
  const pruned = pruneAdjustments(deps.formAdjustments, next);
  deps.setFormAdjustments(pruned.next);
  if (pruned.dropped.length > 0) {
    deps.showToast({
      type: 'info',
      title: 'Price adjustment cleared',
      description: `The per-value adjustment for "${value}" was removed with the value.`,
    });
  }
  rebuildMatrixIfAxis(deps, name, next);
}

function addAttribute(deps: AttributeActionsDeps) {
  const name = deps.newAttrName.trim();
  if (!name) return;
  if (deps.formAttributes.some((a) => a.name.toLowerCase() === name.toLowerCase())) {
    deps.showToast({ type: 'warning', title: 'Duplicate attribute', description: `"${name}" already exists.` });
    return;
  }
  const lib = deps.libraryAttributes.find((l) => l.name.toLowerCase() === name.toLowerCase());
  const linkedId = lib?.id ?? createLibraryAttribute(deps, name);
  if (!linkedId) return;
  deps.setFormAttributes((prev) => [...prev, { name, values: [], builtin: false, displayType: 'pill', swatchHex: {}, libraryId: linkedId }]);
  deps.setNewAttrName('');
  if (!lib) {
    deps.showToast({ type: 'info', title: 'New library attribute', description: `"${name}" joins the attribute library when you save this product.` });
  }
}

function removeAttribute(deps: AttributeActionsDeps, name: string) {
  deps.setFormAttributes((prev) => prev.filter((a) => a.name !== name));
}

function linkFromLibrary(deps: AttributeActionsDeps, libId: string) {
  const lib = deps.libraryAttributes.find((a) => a.id === libId);
  if (!lib) return;
  const existing = deps.formAttributes.find((a) => a.name.toLowerCase() === lib.name.toLowerCase());
  if (existing) {
    if (!existing.libraryId) {
      deps.setFormAttributes((prev) =>
        prev.map((a) => (a.name.toLowerCase() === lib.name.toLowerCase() ? { ...a, libraryId: lib.id } : a))
      );
    }
    deps.showToast({ type: 'info', title: 'Already linked', description: `"${lib.name}" is already on this product.` });
    return;
  }
  deps.setFormAttributes((prev) => [
    ...prev,
    { name: lib.name, values: [...lib.values], builtin: false, displayType: lib.displayType, swatchHex: {}, libraryId: lib.id },
  ]);
  deps.showToast({ type: 'success', title: 'Linked from library', description: `"${lib.name}" linked with ${lib.values.length} values.` });
}

function addDiscount(deps: AttributeActionsDeps) {
  deps.setFormDiscounts((prev) => [
    ...prev,
    { id: `tmp-d-${Date.now()}`, discountType: 'percent', value: 10, startsAt: '', endsAt: '', isActive: true },
  ]);
}

function patchDiscount(deps: AttributeActionsDeps, id: string, patch: Partial<ProductDiscount>) {
  deps.setFormDiscounts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
}

function removeDiscount(deps: AttributeActionsDeps, id: string) {
  deps.setFormDiscounts((prev) => prev.filter((d) => d.id !== id));
  requestAnimationFrame(() => {
    deps.addDiscountRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
  });
}

function setSwatchHex(deps: AttributeActionsDeps, name: string, value: string, hex: string) {
  deps.setFormAttributes((prev) =>
    prev.map((a) => (a.name === name ? { ...a, swatchHex: { ...a.swatchHex, [value]: hex } } : a))
  );
}

function libraryOf(libraryAttributes: LibraryAttribute[], attr: ProductAttribute) {
  return (
    libraryAttributes.find((l) => l.id === attr.libraryId) ??
    libraryAttributes.find((l) => l.name.toLowerCase() === attr.name.toLowerCase())
  );
}

function showsOnPdp(libraryAttributes: LibraryAttribute[], attr: ProductAttribute) {
  const lib = libraryOf(libraryAttributes, attr);
  return lib ? lib.showOnPdp : attr.name !== 'Placements';
}

function attributeDisplayType(libraryAttributes: LibraryAttribute[], attr: ProductAttribute) {
  return normalizeAttributeDisplayType(libraryOf(libraryAttributes, attr)?.displayType);
}

function attributeSurfaces(libraryAttributes: LibraryAttribute[], attr: ProductAttribute): string[] {
  const lib = libraryOf(libraryAttributes, attr);
  if (!lib) return [];
  return [
    lib.showOnPdp ? 'PDP' : null,
    lib.showOnCheckout ? 'Checkout' : null,
    lib.showOnAdmin ? 'Admin' : null,
  ].filter((surface): surface is string => surface !== null);
}

function attributeMeta(libraryAttributes: LibraryAttribute[], attr: ProductAttribute, internal: boolean) {
  const lib = libraryOf(libraryAttributes, attr);
  const valueLabel = `${attr.values.length} value${attr.values.length === 1 ? '' : 's'}`;
  const surfaces = attributeSurfaces(libraryAttributes, attr);
  if (internal) {
    return `${valueLabel} · ${surfaces.length > 0 ? surfaces.join(' · ') : 'Internal'} · ${lib ? 'Linked' : 'Unlinked'}`;
  }
  return `${valueLabel} · ${surfaces.length > 0 ? surfaces.join(' · ') : 'PDP'} · ${lib ? 'Linked' : 'Unlinked'}`;
}

export function useAttributeActions(deps: Omit<AttributeActionsDeps, 'libraryAttributes' | 'setLibraryAttributes' | 'showToast'> & { initialLibrary: LibraryAttribute[] }) {
  const { showToast } = useToast();
  const [libraryAttributes, setLibraryAttributes] = useState<LibraryAttribute[]>(deps.initialLibrary);
  const full: AttributeActionsDeps = { ...deps, libraryAttributes, setLibraryAttributes, showToast };
  const storefrontAttributes = deps.formAttributes.filter((attr) => showsOnPdp(libraryAttributes, attr));
  const internalAttributes = deps.formAttributes.filter((attr) => !showsOnPdp(libraryAttributes, attr));
  return {
    libraryAttributes,
    addAttrValue: (name: string) => addAttrValue(full, name),
    commitAttrValue: (name: string, v: string) => commitAttrValue(full, name, v),
    removeAttrValue: (name: string, value: string) => removeAttrValue(full, name, value),
    addAttribute: () => addAttribute(full),
    removeAttribute: (name: string) => removeAttribute(full, name),
    linkFromLibrary: (libId: string) => linkFromLibrary(full, libId),
    setSwatchHex: (name: string, value: string, hex: string) => setSwatchHex(full, name, value, hex),
    addDiscount: () => addDiscount(full),
    patchDiscount: (id: string, patch: Partial<ProductDiscount>) => patchDiscount(full, id, patch),
    removeDiscount: (id: string) => removeDiscount(full, id),
    libraryOf: (attr: ProductAttribute) => libraryOf(libraryAttributes, attr),
    storefrontAttributes,
    internalAttributes,
    attributeDisplayType: (attr: ProductAttribute) => attributeDisplayType(libraryAttributes, attr),
    attributeMeta: (attr: ProductAttribute, internal: boolean) => attributeMeta(libraryAttributes, attr, internal),
  };
}
