import type { ProductItem, ProductVariant } from '@/lib/admin-dto';
import type { useProductEditorDraft } from './useProductEditorDraft';

type DraftVm = ReturnType<typeof useProductEditorDraft>;

function monogramOf(draft: DraftVm) {
  return draft.formMonogramEnabled
    ? {
        enabled: true,
        maxChars: parseInt(draft.formMonogramChars, 10) || 3,
        upcharge: parseFloat(draft.formMonogramUpcharge) || 0,
      }
    : undefined;
}

function identityFields(draft: DraftVm) {
  return {
    styleCode: draft.formStyleCode.trim() || undefined,
    internalSerialNo: draft.formSerialNo.trim() !== '' ? Number(draft.formSerialNo) : undefined,
    weight: draft.formWeight.trim() || undefined,
    shippingWeight: draft.formShipWeight.trim() || undefined,
    dimensions: draft.formDims.trim() || undefined,
    gender: draft.formGender || undefined,
    hsnCode: draft.formHsn.trim() || undefined,
    sizeChartId: draft.formSizeChartId || undefined,
  };
}

function numericFields(draft: DraftVm) {
  return {
    taxRate: draft.formTax.trim() !== '' && !isNaN(parseFloat(draft.formTax)) ? parseFloat(draft.formTax) : undefined,
    lowStockThreshold: draft.formLowStock === '' ? undefined : Number(draft.formLowStock),
  };
}

function specFields(draft: DraftVm) {
  return {
    fabricGsm: draft.formFabricGsm || undefined,
    cut: draft.formCut || undefined,
    modelDims: draft.formModelDims || undefined,
    care: draft.formCare || undefined,
  };
}

function commonSaveFields(draft: DraftVm) {
  return {
    ...identityFields(draft),
    ...numericFields(draft),
    ...specFields(draft),
    name: draft.formName,
    slug: draft.formSlug,
    category: draft.formCategory,
    description: draft.formDescription,
    exchangePolicy: draft.formExchangePolicy,
    productKind: draft.formProductKind,
    partner: draft.formPartner,
    publicationStatus: draft.formStatus,
    photoSettings: draft.formPhoto,
    discounts: draft.formDiscounts,
    images: draft.formImages.filter((im) => im.persisted).map((im) => im.src),
    attributes: draft.formAttributes,
    monogram: monogramOf(draft),
  };
}

export function buildCreateInput(draft: DraftVm, compareValue: number | undefined, colorValues: string[], sizeValues: string[]) {
  const priceNum = parseFloat(draft.formPrice) || 0;
  return {
    ...commonSaveFields(draft),
    price: priceNum,
    compareAtPrice: compareValue,
    stock: parseInt(draft.formStock, 10) || 0,
    colors: colorValues,
    sizes: sizeValues,
  };
}

interface UpdateInputArgs {
  draft: DraftVm;
  editingProduct: ProductItem;
  baseNum: number;
  minPrice: number;
  compareValue: number | undefined;
  cleanAdjustments: Record<string, number>;
  submitVariants: ProductVariant[];
  colorValues: string[];
  sizeValues: string[];
}

export function buildUpdateInput(args: UpdateInputArgs) {
  const { draft, editingProduct, baseNum, minPrice, compareValue, cleanAdjustments, submitVariants, colorValues, sizeValues } = args;
  return {
    ...commonSaveFields(draft),
    id: editingProduct.id,
    expectedUpdatedAt: editingProduct.updatedAt,
    colors: colorValues,
    sizes: sizeValues,
    stock: submitVariants.reduce((n, v) => n + v.stock, 0),
    price: minPrice,
    basePrice: baseNum,
    priceAdjustments: Object.keys(cleanAdjustments).length > 0 ? cleanAdjustments : undefined,
    compareAtPrice: compareValue,
    variants: submitVariants,
  };
}
