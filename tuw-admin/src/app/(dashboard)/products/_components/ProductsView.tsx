'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Trash2 } from 'lucide-react';
import { Badge, Button, Drawer, Tabs } from '@/components/ui';
import { useToast } from '@/components/providers/ToastProvider';
import { resolveVariants, deriveVariantPrice, minFromPrice, pruneAdjustments } from '@tuw/heart/modules/catalog/variants';
import type { LibraryAttribute, SizeChart } from '@tuw/heart/modules/catalog';
import type { ProductItem, ProductAttribute, StockMovement } from '@/lib/admin-dto';
import PartnerSkuPanel from './PartnerSkuPanel';
import { getProductAction } from '@/server/catalog-actions';
import { UNCATEGORIZED_CATEGORY } from '@tuw/heart/modules/catalog/rules';
import { baseName } from './editor/productEditorUtils';
import { useProductEditorDraft } from './editor/useProductEditorDraft';
import { useSizeCharts } from './editor/useSizeCharts';
import { useProductImages } from './editor/useProductImages';
import { useVariantActions } from './editor/useVariantActions';
import { useAttributeActions } from './editor/useAttributeActions';
import { useSaveGuards } from './editor/useSaveGuards';
import { useProductSave } from './editor/useProductSave';
import { useImportExport } from './editor/useImportExport';
import { useBulkActions } from './editor/useBulkActions';
import CatalogList from './editor/CatalogList';
import { useCatalogFilters } from './editor/useCatalogFilters';
import type { EditorVm } from './editor/sections/types';
import GeneralTab from './editor/sections/GeneralTab';
import AttributeRow from './editor/sections/AttributeRow';
import { AssetGridCard, AssetRowCard, StageCarousel, StageHeader } from './editor/sections/MediaStage';
import { AddUrlRow, Dropzone, PanelHeader, PresentationSection } from './editor/sections/MediaControls';
import MediaTab from './editor/sections/MediaTab';
import VariantsTab from './editor/sections/VariantsTab';
import SpecsTab from './editor/sections/SpecsTab';
import ImportPreviewModal from './editor/sections/ImportPreviewModal';
import {
  editorReducer, initialEditorState, isEditorOpen, editorProduct, editorIsCreating, editorOpeningId,
} from './editor/editorMachine';
import { cardForField } from './editor/cards';
import type { CardKey } from './editor/cards';






export default function ProductsView({ initialProducts, categories, perms, storefrontOrigin, initialLibrary, initialSizeCharts, openId }: { initialProducts: ProductItem[]; categories: string[]; perms: string[]; storefrontOrigin: string; initialLibrary: LibraryAttribute[]; initialSizeCharts: SizeChart[]; openId?: string | undefined }) {
  
  const assetSrc = (url: string) => (url.startsWith('/') ? `${storefrontOrigin}${url}` : url);
  
  const { showToast } = useToast();
  const [products, setProducts] = useState<ProductItem[]>(initialProducts);
  useEffect(() => setProducts(initialProducts), [initialProducts]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const { saving, withGuard, runSaveGuarded } = useSaveGuards();
  const [editorState, dispatchEditor] = React.useReducer(editorReducer, initialEditorState);
  const editorSequenceRef = useRef(0);
  const editingProduct = editorProduct(editorState);
  const isCreating = editorIsCreating(editorState);
  const openingId = editorOpeningId(editorState);

  
  
  const {
    sizeCharts, chartColDrafts, setChartColDrafts, flushChartTimers,
    createSizeChart, deleteSizeChart, addSizeChartRow, removeSizeChartRow,
    addSizeChartColumn, patchSizeChartCell,
  } = useSizeCharts(initialSizeCharts);
  const can = (permission: string) => perms.includes(permission);
  const libId = (name: string) => initialLibrary.find((l) => l.name.toLowerCase() === name.toLowerCase())?.id;
  const refused = (what: string) => showToast({ type: 'warning', title: 'Action restricted', description: `You do not have permission to ${what}.` });
  
  
  const catalogVm = useCatalogFilters(products, categories);
  const {
    categoryOptions, selectedCat, setSelectedCat, publicationFilter, setPublicationFilter,
    stockFilter, setStockFilter, searchTerm, setSearchTerm, view,
    selectedIds, currentPage, setCurrentPage, pageSize, setPageSize,
    filteredProducts, paginatedProducts, totalPages, allPageSelected, somePageSelected,
    lowStockCount, outOfStockCount, draftCount, filtersClear,
    changeView, toggleId, togglePage, clearSelection,
    clearProductFilters, toggleStockFilter, togglePublicationFilter, kpiKeyDown,
  } = catalogVm;

  
  const draftVm = useProductEditorDraft(categories[0] ?? UNCATEGORIZED_CATEGORY);
  const {
    formName, setFormName, setFormSlug, setFormCategory,
    formPrice, setFormPrice, setFormComparePrice,
    formCompareError, setFormCompareError, setFormStock,
    setFormStyleCode, setFormSerialNo,
    setFormWeight, setFormShipWeight, setFormDims,
    setFormGender, setFormTax, setFormHsn,
    setFormDiscounts, formAttributes, setFormAttributes,
    attrDrafts, setAttrDrafts, newAttrName, setNewAttrName,
    setFormSizeChartId, setFormPartner,
    setFormExchangePolicy, setFormProductKind,
    setFormLowStock, setFormStatus, setFormDescription,
    setBasicCardOpen, setPricingCardOpen,
    setDiscountsCardOpen, setFulfillmentCardOpen,
    setAttributesCardOpen,
    setSpecsDisplayCardOpen, setSpecsClothingCardOpen,
    setSpecsSizeChartCardOpen, setSpecsMonogramCardOpen,
    setMediaGalleryCardOpen, setMediaPresentationCardOpen,
    setVariantsMatrixCardOpen, setVariantsPricingCardOpen,
    setVariantsStockCardOpen, resetCards,
    formPhoto, setFormPhoto, addImageUrl, setAddImageUrl, photoInputRef,
    formImages, setFormImages, stageIndex, setStageIndex,
    setMediaWide, setMediaCards,
    dragActive, setDragActive, draggingId, setDraggingId, mediaWrapRef, dragIdRef,
    setFormFabricGsm, setFormCut, setFormModelDims,
    setFormCare, setFormMonogramEnabled,
    setFormMonogramChars, setFormMonogramUpcharge,
    visibleSections, setVisibleSections,
    formVariants, setFormVariants, formAdjustments, setFormAdjustments,
    setAdjustmentDrafts, setPriceDrafts,
  } = draftVm;
  const {
    releaseUploadPreviews, setCoverImage, moveImageTo, removeImage, addImageUrlEntry, handlePickedFiles,
  } = useProductImages({ formImages, setFormImages, addImageUrl, setAddImageUrl });
  const addDiscountRef = useRef<HTMLDivElement>(null);
  const {
    writeAdjustment, clearAdjustmentDraft, clearPriceDraft, writeBasePrice, writeStockTotal,
    rebuildMatrix, updateVariant, addVariant, touchVariant, removeVariant,
  } = useVariantActions({
    formPrice, formCompareError, formAdjustments, setFormPrice, setFormStock, setFormCompareError,
    setFormVariants, setFormAdjustments, setAdjustmentDrafts, setPriceDrafts, editingProductId: editingProduct?.id,
  });
  const {
    libraryAttributes, addAttrValue, commitAttrValue, removeAttrValue, addAttribute, removeAttribute,
    linkFromLibrary, setSwatchHex, addDiscount, patchDiscount, removeDiscount,
    storefrontAttributes, internalAttributes, attributeDisplayType, attributeMeta, libraryOf,
  } = useAttributeActions({
    initialLibrary, formAttributes, setFormAttributes, attrDrafts, setAttrDrafts,
    newAttrName, setNewAttrName, formAdjustments, setFormAdjustments,
    setFormDiscounts, addDiscountRef, formPrice,
    editingProductId: editingProduct?.id, rebuildMatrix,
  });
  const attrValues = (name: string) => formAttributes.find((a) => a.name === name)?.values ?? [];
  const colorValues = attrValues('Color');
  const sizeValues = attrValues('Size');
  
  const chartColumns = (chart: SizeChart) => chart.columns;

  

  const openCreateDrawer = () => {
    if (!can('product.create')) return refused('create products');
    releaseUploadPreviews();
    editorSequenceRef.current += 1;
    dispatchEditor({ type: 'OPEN_CREATE' });
    resetCards();
    setProductTab('general');
    setDrawerView('compact');
    autoExpandedRef.current = false;
    setStageIndex(0);
    setFormName('');
    setFormSlug('');
    setFormCategory(categories[0] ?? UNCATEGORIZED_CATEGORY);
    setFormPrice('48.00');
    setFormComparePrice('');
    setFormCompareError(null);
    setFormStock('25');
    setFormStyleCode('');
    setFormSerialNo('');
    setFormWeight('');
    setFormShipWeight('');
    setFormDims('');
    setFormGender('');
    setFormTax('');
    setFormHsn('');
    setFormDiscounts([]);
    setFormSizeChartId('');
    setFormAttributes([
      { name: 'Color', values: ['Black', 'Chalk White', 'Olive'], builtin: true, displayType: 'swatch', swatchHex: {}, libraryId: libId('Color') },
      { name: 'Size', values: ['S', 'M', 'L', 'XL'], builtin: true, displayType: 'pill', swatchHex: {}, libraryId: libId('Size') },
      { name: 'Placements', values: ['Front'], builtin: true, displayType: 'radio', swatchHex: {}, libraryId: libId('Placements') },
    ]);
    setFormPartner('Qikink Direct API');
    setFormExchangePolicy('exchangeable'); // new products start as clothing; set Defects only for printed objects
    setFormProductKind('physical');
    setFormLowStock('');
    setFormStatus('published');
    setFormDescription('Pre-shrunk premium heavyweight combed cotton with reinforced seams.');
    setFormPhoto({ layout: 'carousel', ratio: '4:3', showPhotos: true });
    setFormImages([]);
    setAddImageUrl('');
    setFormVariants([]);
    setFormAdjustments({});
    setAdjustmentDrafts({});
    setPriceDrafts({});
    setFormFabricGsm('');
    setFormCut('');
    setFormModelDims('');
    setFormCare('');
    setFormMonogramEnabled(false);
    setFormMonogramChars('3');
    setFormMonogramUpcharge('12.00');
  };

  
  const [productTab, setProductTab] = useState<'general' | 'media' | 'variants' | 'specs' | 'partner'>('general');
  
  const photoAspect = formPhoto.ratio === '1:1' ? '1 / 1' : formPhoto.ratio === '16:9' ? '16 / 9' : '4 / 3';


  
  
  React.useEffect(() => {
    const el = mediaWrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0;
      setMediaWide(w >= 700);
      setMediaCards(w >= 1000);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [productTab]);

  
  
  
  
  const [drawerView, setDrawerView] = useState<'compact' | 'matrix' | 'full'>('compact');
  const autoExpandedRef = useRef(false);
  const prevTab = useRef<'general' | 'media' | 'variants' | 'specs' | 'partner'>('general');
  React.useEffect(() => {
    const entered = prevTab.current !== 'variants' && productTab === 'variants';
    prevTab.current = productTab;
    if (entered && drawerView === 'compact' && !autoExpandedRef.current) {
      autoExpandedRef.current = true;
      setDrawerView('matrix');
    }
  }, [productTab, drawerView]);

  
  
  const closeEditor = () => {
    flushChartTimers();
    releaseUploadPreviews();
    editorSequenceRef.current += 1;
    dispatchEditor({ type: 'CLOSE' });
    resetCards();
    setDrawerView('compact');
    autoExpandedRef.current = false;
  };

  
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem('tuw_admin_v2_product_editor');
      if (raw) {
        const saved = JSON.parse(raw) as { monogram?: boolean };
        if (typeof saved.monogram === 'boolean') setVisibleSections({ monogram: saved.monogram });
      }
    } catch {
      
    }
  }, []);
  React.useEffect(() => {
    try {
      localStorage.setItem('tuw_admin_v2_product_editor', JSON.stringify(visibleSections));
    } catch {
      
    }
  }, [visibleSections]);
  
  
  const renderAttributeRow = (attr: ProductAttribute, internal = false) => (
    <AttributeRow
      key={attr.name}
      attr={attr}
      internal={internal}
      displayType={attributeDisplayType(attr)}
      meta={attributeMeta(attr, internal)}
      hasLibrary={Boolean(libraryOf(attr))}
      libraryValues={libraryOf(attr)?.values ?? []}
      draftValue={attrDrafts[attr.name] ?? ''}
      onDraftChange={(value) => setAttrDrafts((prev) => ({ ...prev, [attr.name]: value }))}
      onAddValue={() => addAttrValue(attr.name)}
      onCommitValue={(value) => { commitAttrValue(attr.name, value); }}
      onRemoveValue={(value) => removeAttrValue(attr.name, value)}
      onRemoveAttribute={() => removeAttribute(attr.name)}
      onSetSwatchHex={(value, hex) => setSwatchHex(attr.name, value, hex)}
    />
  );

  const openEditDrawer = async (summary: ProductItem) => {
    if (!can('product.update')) return refused('edit products');
    if (openingId) return;
    
    
    const sequence = ++editorSequenceRef.current;
    dispatchEditor({ type: 'OPEN_EDIT_START', id: summary.id, sequence });
    try {
      const result = await getProductAction({ id: summary.id });
      if (!result.ok) {
        showToast({ type: 'warning', title: 'Could not open product', description: result.error.message });
        dispatchEditor({ type: 'OPEN_EDIT_FAIL', sequence });
        return;
      }
      const { movements, ...detail } = result.data;
      const loaded = detail as unknown as ProductItem;
      setStockMovements(movements as StockMovement[]);
      loadEditDrawer(loaded);
      dispatchEditor({ type: 'OPEN_EDIT_DONE', product: loaded, sequence });
    } catch {
      showToast({ type: 'warning', title: 'Could not open product', description: 'The request failed. Please try again.' });
      dispatchEditor({ type: 'OPEN_EDIT_FAIL', sequence });
    }
  };

  
  const openedFromLink = useRef<string | null>(null);
  useEffect(() => {
    if (!openId || openedFromLink.current === openId) return;
    openedFromLink.current = openId;
    const summary = initialProducts.find((p) => p.id === openId);
    if (summary) void openEditDrawer(summary);
    
  }, [openId]);

  const loadEditDrawer = (product: ProductItem) => {
    
    
    releaseUploadPreviews();
    resetCards();
    setProductTab('general');
    setFormCompareError(null);
    setDrawerView('compact');
    autoExpandedRef.current = false;
    setStageIndex(0);
    setFormPhoto(product.photoSettings ?? { layout: 'carousel', ratio: '4:3', showPhotos: true });
    setFormImages(
      product.images.map((src, i) => ({ id: `g-${i}`, src, name: baseName(src), persisted: true }))
    );
    setAddImageUrl('');
    setFormFabricGsm(product.fabricGsm || '');
    setFormCut(product.cut || '');
    setFormModelDims(product.modelDims || '');
    setFormCare(product.care || '');
    setFormMonogramEnabled(product.monogram?.enabled || false);
    setFormMonogramChars(String(product.monogram?.maxChars ?? 3));
    setFormMonogramUpcharge(product.monogram ? product.monogram.upcharge.toFixed(2) : '12.00');

    
    
    
    
    
    
    const savedAttributes: ProductAttribute[] = (product.attributes ?? []).map((a) => {
      
      
      const lib = libraryAttributes.find((l) => l.name.toLowerCase() === a.name.toLowerCase());
      const copy = { ...a } as ProductAttribute & { visibleOn?: unknown };
      delete copy.visibleOn;
      return {
        ...copy,
        libraryId: a.libraryId ?? lib?.id,
        values: [...a.values],
        swatchHex: { ...(a.swatchHex ?? {}) },
      };
    });
    const builtinAttributes: ProductAttribute[] = [
      { name: 'Color', values: [...product.colors], builtin: true, displayType: 'swatch', swatchHex: {}, libraryId: libId('Color') },
      { name: 'Size', values: [...product.sizes], builtin: true, displayType: 'pill', swatchHex: {}, libraryId: libId('Size') },
      { name: 'Placements', values: [], builtin: true, displayType: 'radio', swatchHex: {}, libraryId: libId('Placements') },
    ];
    const loadedAttributes: ProductAttribute[] = [
      ...builtinAttributes.map((base) => {
        const saved = savedAttributes.find(
          (a) => a.name.toLowerCase() === base.name.toLowerCase()
        );
        return saved ? { ...base, ...saved } : base;
      }),
      ...savedAttributes.filter(
        (a) =>
          !builtinAttributes.some(
            (base) => base.name.toLowerCase() === a.name.toLowerCase()
          )
      ),
    ];

    
    
    
    const basePrice = product.basePrice ?? product.price;
    const loadedAdjustments = pruneAdjustments(product.priceAdjustments, loadedAttributes).next;
    setFormAdjustments(loadedAdjustments);
    setAdjustmentDrafts({});
    setPriceDrafts({});
    setFormVariants(
      resolveVariants(product).map((v) =>
        v.priceOverridden !== undefined
          ? v
          : deriveVariantPrice(basePrice, loadedAdjustments, v.color, v.size) === v.price
            ? v
            : { ...v, priceOverridden: true }
      )
    );
    setFormName(product.name);
    setFormSlug(product.slug);
    setFormCategory(product.category);
    setFormPrice(product.price.toFixed(2));
    setFormComparePrice(product.compareAtPrice ? product.compareAtPrice.toFixed(2) : '');
    setFormStock(String(product.stock));
    setFormStyleCode(product.styleCode || '');
    setFormSerialNo(product.internalSerialNo !== undefined ? String(product.internalSerialNo) : '');
    setFormWeight(product.weight || '');
    setFormShipWeight(product.shippingWeight || '');
    setFormDims(product.dimensions || '');
    setFormGender(product.gender || '');
    setFormTax(product.taxRate !== undefined ? String(product.taxRate) : '');
    setFormHsn(product.hsnCode || '');
    setFormDiscounts((product.discounts ?? []).map((d) => ({ ...d })));
    setFormSizeChartId(product.sizeChartId ?? '');
    setFormAttributes(loadedAttributes);
    setFormPartner(product.partner);
    setFormExchangePolicy(product.exchangePolicy ?? 'defects_only');
    setFormProductKind(product.productKind ?? 'physical');
    setFormLowStock(product.lowStockThreshold !== undefined ? String(product.lowStockThreshold) : '');
    setFormStatus(product.publicationStatus);
    setFormDescription(product.description);
  };

  
  const cardOpeners: Record<CardKey, (open: boolean) => void> = {
    basic: setBasicCardOpen,
    pricing: setPricingCardOpen,
    discounts: setDiscountsCardOpen,
    fulfillment: setFulfillmentCardOpen,
    attributes: setAttributesCardOpen,
    specsDisplay: setSpecsDisplayCardOpen,
    specsClothing: setSpecsClothingCardOpen,
    specsSizeChart: setSpecsSizeChartCardOpen,
    specsMonogram: setSpecsMonogramCardOpen,
    mediaGallery: setMediaGalleryCardOpen,
    mediaPresentation: setMediaPresentationCardOpen,
    variantsMatrix: setVariantsMatrixCardOpen,
    variantsPricing: setVariantsPricingCardOpen,
    variantsStock: setVariantsStockCardOpen,
  };

  const revealField = (field: string) => {
    const base = field.split(/[.[]/)[0] || field;
    const { tab, card } = cardForField(base);
    setProductTab(tab);
    if (card) cardOpeners[card](true);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const anchor = document.querySelector<HTMLElement>(`[data-field="${base}"]`);
      if (!anchor) return;
      anchor.scrollIntoView({ block: 'center' });
      const focusable = anchor.matches('input, select, textarea, button')
        ? anchor
        : anchor.querySelector<HTMLElement>('input, select, textarea, button, [tabindex="0"]');
      focusable?.focus();
    }));
  };
  const { handleEditSubmit } = useProductSave({
    draft: draftVm, editingProduct, isCreating, saving, runSaveGuarded, revealField, closeEditor,
    setProducts, colorValues, sizeValues,
  });

  const variantLowest = formVariants.length > 0 ? minFromPrice(formVariants) : null;
  const variantSpread = formVariants.length > 1 && new Set(formVariants.map((v) => v.price)).size > 1;

  

  
  

  
  
  
  
  const {
    importPreview, importing, importVariantTotal, csvInputRef, setImportPreview, handleImportFile, applyImport,
  } = useImportExport({ can, refused, withGuard });
  const gallerySlides: Array<{ type: 'image'; src: string; alt: string }> = formImages.map((im) => ({
    type: 'image' as const,
    src: assetSrc(im.src),
    alt: formName || 'Product image',
  }));

  
  const { handleExportSelected, handleBulkStatus, removeProducts, handleBulkDelete } = useBulkActions({
    products, selectedIds, clearSelection, setProducts, editingProduct, dispatchEditor, setPublicationFilter,
    setCurrentPage, can, refused, runSaveGuarded, saving, closeEditor,
  });
  const stageIndexClamped = Math.min(stageIndex, Math.max(0, gallerySlides.length - 1));
  const assetCardProps = {
    draggingId, dragIdRef, assetSrc,
    onDragChange: setDraggingId, onMove: moveImageTo, onSetCover: setCoverImage, onRemove: removeImage,
  };
  const stageHeader = <StageHeader count={gallerySlides.length} clampedIndex={stageIndexClamped} />;
  const stageCarousel = (
    <StageCarousel
      showPhotos={formPhoto.showPhotos} layout={formPhoto.layout} slides={gallerySlides}
      clampedIndex={stageIndexClamped} aspect={photoAspect} onIndexChange={setStageIndex}
    />
  );
  const assetRows = formImages.map((image, idx) => (
    <AssetRowCard key={image.id} image={image} idx={idx} mode="row" {...assetCardProps} />
  ));
  const assetCards = (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
      {formImages.map((image, idx) => (
        <AssetGridCard key={image.id} image={image} idx={idx} mode="card" {...assetCardProps} />
      ))}
    </div>
  );
  const panelHeader = <PanelHeader onAddMedia={() => photoInputRef.current?.click()} />;
  const dropzone = (
    <Dropzone
      dragActive={dragActive} onDragActiveChange={setDragActive}
      onFiles={handlePickedFiles} onUploadClick={() => photoInputRef.current?.click()}
    />
  );
  const presentationSection = (
    <PresentationSection
      photo={formPhoto}
      onLayoutChange={(layout) => setFormPhoto((prev) => ({ ...prev, layout }))}
      onRatioChange={(ratio) => setFormPhoto((prev) => ({ ...prev, ratio }))}
      onShowPhotosChange={(showPhotos) => setFormPhoto((prev) => ({ ...prev, showPhotos }))}
    />
  );
  const addUrlRow = <AddUrlRow value={addImageUrl} onChange={setAddImageUrl} onAdd={addImageUrlEntry} />;

  const vm: EditorVm = {
    ...draftVm,
    ...catalogVm,
    showToast, drawerView, editingProduct, libraryAttributes, sizeCharts,
    stockMovements, products, chartColDrafts, setChartColDrafts,
    addDiscountRef, handleEditSubmit, writeBasePrice, writeStockTotal,
    addAttribute, linkFromLibrary, addDiscount, patchDiscount, removeDiscount,
    storefrontAttributes, internalAttributes, renderAttributeRow,
    stageHeader, stageCarousel, panelHeader, assetRows, assetCards,
    addUrlRow, dropzone, presentationSection, handlePickedFiles,
    addVariant, updateVariant, touchVariant, removeVariant,
    clearAdjustmentDraft, clearPriceDraft, writeAdjustment,
    variantLowest, variantSpread, chartColumns, createSizeChart,
    deleteSizeChart, addSizeChartRow, removeSizeChartRow,
    addSizeChartColumn, patchSizeChartCell,
    importPreview, setImportPreview, importing, importVariantTotal, applyImport,
  };

  return (
    <>
      <CatalogList
        can={can}
        refused={refused}
        csvInputRef={csvInputRef}
        handleImportFile={handleImportFile}
        openCreateDrawer={openCreateDrawer}
        products={products}
        filtersClear={filtersClear}
        lowStockCount={lowStockCount}
        draftCount={draftCount}
        outOfStockCount={outOfStockCount}
        stockFilter={stockFilter}
        publicationFilter={publicationFilter}
        setPublicationFilter={setPublicationFilter}
        clearProductFilters={clearProductFilters}
        kpiKeyDown={kpiKeyDown}
        toggleStockFilter={toggleStockFilter}
        togglePublicationFilter={togglePublicationFilter}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        selectedCat={selectedCat}
        categoryOptions={categoryOptions}
        setSelectedCat={setSelectedCat}
        view={view}
        changeView={changeView}
        filteredProducts={filteredProducts}
        paginatedProducts={paginatedProducts}
        assetSrc={assetSrc}
        openingId={openingId}
        openEditDrawer={openEditDrawer}
        selectedIds={selectedIds}
        allPageSelected={allPageSelected}
        somePageSelected={somePageSelected}
        togglePage={togglePage}
        handleExportSelected={handleExportSelected}
        handleBulkStatus={handleBulkStatus}
        handleBulkDelete={handleBulkDelete}
        toggleId={toggleId}
        currentPage={currentPage}
        totalPages={totalPages}
        pageSize={pageSize}
        setCurrentPage={setCurrentPage}
        setPageSize={setPageSize}
      />

      {}
      <Drawer
        isOpen={isEditorOpen(editorState)}
        onClose={closeEditor}
        title={editingProduct ? `Manage ${editingProduct.name}` : 'Add product'}
        subtitle={
          editingProduct ? (
            <span className="text-[13px] text-secondary">
              {`ID: ${editingProduct.id} · ${editingProduct.partner} · `}
              <Badge
                variant={
                  editingProduct.publicationStatus === 'published'
                    ? 'success'
                    : editingProduct.publicationStatus === 'draft'
                      ? 'warning'
                      : 'neutral'
                }
              >
                {editingProduct.publicationStatus === 'published' ? 'Live' : editingProduct.publicationStatus}
              </Badge>
            </span>
          ) : (
            'New catalog entry'
          )
        }
        expandable
        bodyTone={productTab === 'general' || productTab === 'specs' ? 'canvas' : 'surface'}
        view={drawerView}
        onViewChange={setDrawerView}
        headerExtra={
          <Tabs
            variant="underline"
            ariaLabel="Product editor sections"
            tabs={
              isCreating
                ? [
                    { id: 'general', label: 'General' },
                    { id: 'media', label: 'Media', badge: formImages.length },
                  ]
                : [
                    { id: 'general', label: 'General' },
                    { id: 'media', label: 'Media', badge: formImages.length },
                    { id: 'variants', label: 'Variants & Stock', badge: formVariants.length },
                    { id: 'specs', label: 'Clothing Specs' },
                    { id: 'partner', label: 'Partner SKUs' },
                  ]
            }
            activeTab={productTab}
            onChange={(id) => setProductTab(id as typeof productTab)}
          />
        }
        footer={
          isCreating ? (
            <div className="flex justify-end gap-[10px] w-full">
              <Button variant="secondary" size="sm" onClick={closeEditor}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={handleEditSubmit}>
                Create product
              </Button>
            </div>
          ) : (
          editingProduct && (
            <div className="flex justify-between w-full">
              <Button
                variant="danger"
                size="sm"
                icon={<Trash2 size={14} />}
                disabled={saving}
                onClick={() => {
                  if (saving) return;
                  if (window.confirm(`Delete "${editingProduct.name}" from the catalog? It disappears from the store; past orders keep their records.`)) {
                    void removeProducts([editingProduct.id]).then((ok) => {
                      if (!ok) return;
                      showToast({ type: 'info', title: 'Product deleted', description: `"${editingProduct.name}" was removed from the catalog.` });
                      closeEditor();
                    });
                  }
                }}
              >
                Delete
              </Button>
              <div className="flex gap-[10px]">
                <Button variant="secondary" size="sm" onClick={closeEditor}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" onClick={handleEditSubmit} disabled={saving}>
                  {saving ? 'Saving…' : 'Save changes'}
                </Button>
              </div>
            </div>
          )
          )
        }
      >
        {(editingProduct || isCreating) && (
          productTab === 'partner' && editingProduct ? (
            <PartnerSkuPanel productId={editingProduct.id} />
          ) : productTab === 'general' ? (
          <GeneralTab vm={vm} />
          ) : productTab === 'media' ? (
          <MediaTab vm={vm} />
          ) : productTab === 'variants' ? (
          <VariantsTab vm={vm} />
          ) : productTab === 'specs' ? (
          <SpecsTab vm={vm} />
          ) : null
        )}
      </Drawer>

      {}
      <ImportPreviewModal vm={vm} />
    </>
  );
}
