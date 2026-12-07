'use client';

import React from 'react';
import { buildVariantSku, deriveVariantPrice, recomputeVariants, roundPrice } from '@tuw/heart/modules/catalog/variants';
import type { ProductVariant } from '@/lib/admin-dto';

interface VariantActionsDeps {
  formPrice: string;
  formCompareError: string | null;
  formAdjustments: Record<string, number>;
  setFormPrice: React.Dispatch<React.SetStateAction<string>>;
  setFormStock: React.Dispatch<React.SetStateAction<string>>;
  setFormCompareError: React.Dispatch<React.SetStateAction<string | null>>;
  setFormVariants: React.Dispatch<React.SetStateAction<ProductVariant[]>>;
  setFormAdjustments: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  setAdjustmentDrafts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setPriceDrafts: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  editingProductId?: string | undefined;
}

function setAdjustment(deps: VariantActionsDeps, key: string, amount: number | null) {
  const nextAdj = { ...deps.formAdjustments };
  if (amount === null) delete nextAdj[key];
  else nextAdj[key] = roundPrice(amount);
  deps.setFormAdjustments(nextAdj);
  deps.setFormVariants((prev) => recomputeVariants(parseFloat(deps.formPrice) || 0, nextAdj, prev));
}

function writeAdjustment(deps: VariantActionsDeps, key: string, raw: string) {
  if (!/^\d*\.?\d*$/.test(raw)) return;
  deps.setAdjustmentDrafts((prev) => {
    const next = { ...prev };
    if (raw === '') delete next[key];
    else next[key] = raw;
    return next;
  });
  if (raw.trim() === '') {
    setAdjustment(deps, key, null);
    return;
  }
  const n = parseFloat(raw);
  if (Number.isFinite(n) && n > 0) setAdjustment(deps, key, n);
}

function clearAdjustmentDraft(deps: VariantActionsDeps, key: string) {
  deps.setAdjustmentDrafts((prev) => {
    const next = { ...prev };
    delete next[key];
    return next;
  });
}

function clearPriceDraft(deps: VariantActionsDeps, id: string) {
  deps.setPriceDrafts((prev) => {
    if (prev[id] === undefined) return prev;
    const next = { ...prev };
    delete next[id];
    return next;
  });
}

function writeBasePrice(deps: VariantActionsDeps, priceStr: string) {
  if (!/^\d*\.?\d*$/.test(priceStr)) return;
  deps.setFormPrice(priceStr);
  if (deps.formCompareError) deps.setFormCompareError(null);
  const n = parseFloat(priceStr);
  if (isNaN(n) || n < 0) return;
  deps.setFormVariants((prev) => recomputeVariants(roundPrice(n), deps.formAdjustments, prev));
}

function writeStockTotal(deps: VariantActionsDeps, stockStr: string) {
  deps.setFormStock(stockStr);
  const total = parseInt(stockStr, 10);
  if (isNaN(total) || total < 0) return;
  deps.setFormVariants((prev) => {
    if (prev.length === 0) return prev;
    const base = Math.floor(total / prev.length);
    let remainder = total % prev.length;
    return prev.map((v) => {
      const add = remainder > 0 ? 1 : 0;
      if (remainder > 0) remainder -= 1;
      return { ...v, stock: base + add };
    });
  });
}

function rebuildMatrix(deps: VariantActionsDeps, colors: string[], sizes: string[], basePrice: number, productId: string) {
  deps.setFormVariants((prev) => {
    const byKey = new Map(prev.map((v) => [`${v.color}|${v.size}`, v]));
    const out: ProductVariant[] = [];
    colors.forEach((color, ci) => {
      sizes.forEach((size) => {
        const kept = byKey.get(`${color}|${size}`);
        if (kept) {
          out.push(
            kept.priceOverridden
              ? kept
              : { ...kept, price: deriveVariantPrice(basePrice, deps.formAdjustments, color, size) }
          );
        } else {
          out.push({
            id: `tmp-${ci}-${size}`,
            color,
            size,
            sku: buildVariantSku(productId, ci, size),
            price: deriveVariantPrice(basePrice, deps.formAdjustments, color, size),
            stock: 0,
          });
        }
      });
    });
    return out;
  });
}

function updateVariant(deps: VariantActionsDeps, id: string, patch: Partial<ProductVariant>) {
  deps.setFormVariants((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
}

function addVariant(deps: VariantActionsDeps) {
  const basePrice = parseFloat(deps.formPrice) || 0;
  deps.setFormVariants((prev) => [
    ...prev,
    { id: `tmp-${Date.now()}`, color: '', size: '', sku: '', price: basePrice, stock: 0 },
  ]);
}

interface TouchContext {
  colors: string[];
  editingProductId?: string | undefined;
  formPrice: string;
  formAdjustments: Record<string, number>;
}

function touchOneVariant(v: ProductVariant, patch: Partial<ProductVariant>, ctx: TouchContext): ProductVariant {
  const next = { ...v, ...patch };
  if (!v.id.startsWith('tmp-') || (patch.color === undefined && patch.size === undefined)) return next;
  const known = ctx.colors.includes(next.color);
  next.sku = next.color && next.size
    ? buildVariantSku(ctx.editingProductId ?? 'PRD', known ? ctx.colors.indexOf(next.color) : ctx.colors.length, next.size)
    : '';
  if (!next.priceOverridden) {
    next.price = deriveVariantPrice(parseFloat(ctx.formPrice) || 0, ctx.formAdjustments, next.color, next.size);
  }
  return next;
}

function touchVariant(deps: VariantActionsDeps, id: string, patch: Partial<ProductVariant>) {
  deps.setFormVariants((prev) => {
    const colors = [...new Set(prev.map((v) => v.color).filter(Boolean))];
    const ctx: TouchContext = { colors, editingProductId: deps.editingProductId, formPrice: deps.formPrice, formAdjustments: deps.formAdjustments };
    return prev.map((v) => (v.id !== id ? v : touchOneVariant(v, patch, ctx)));
  });
}

function removeVariant(deps: VariantActionsDeps, id: string) {
  deps.setFormVariants((prev) => prev.filter((v) => v.id !== id));
}

export function useVariantActions(deps: VariantActionsDeps) {
  return {
    setAdjustment: (key: string, amount: number | null) => setAdjustment(deps, key, amount),
    writeAdjustment: (key: string, raw: string) => writeAdjustment(deps, key, raw),
    clearAdjustmentDraft: (key: string) => clearAdjustmentDraft(deps, key),
    clearPriceDraft: (id: string) => clearPriceDraft(deps, id),
    writeBasePrice: (priceStr: string) => writeBasePrice(deps, priceStr),
    writeStockTotal: (stockStr: string) => writeStockTotal(deps, stockStr),
    rebuildMatrix: (colors: string[], sizes: string[], basePrice: number, productId: string) => rebuildMatrix(deps, colors, sizes, basePrice, productId),
    updateVariant: (id: string, patch: Partial<ProductVariant>) => updateVariant(deps, id, patch),
    addVariant: () => addVariant(deps),
    touchVariant: (id: string, patch: Partial<ProductVariant>) => touchVariant(deps, id, patch),
    removeVariant: (id: string) => removeVariant(deps, id),
  };
}
