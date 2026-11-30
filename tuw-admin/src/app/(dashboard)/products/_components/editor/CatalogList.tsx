'use client';

import React from 'react';
import { Plus, Library, Tag, CheckCircle2, Upload, Search, ChevronDown, LayoutGrid, List, Edit3, Download, Archive, Trash2, SearchX } from 'lucide-react';
import { PageHeader, LinkButton, Button, Input, StatCard, FilterPills, DropdownMenu, ViewToggle, ContentCard, Badge, ImageWithFallback, Checkbox, Table, TableHeader, TableRow, TableCell, TableHead, TableBody, Pagination, TableEmptyRow, EmptyState } from '@/components/ui';
import type { ProductItem } from '@/lib/admin-dto';

const styles = new Proxy<Record<string, string>>({}, { get: (_t, p) => 'sub-' + String(p) });

type PublicationFilter = 'all' | 'published' | 'draft' | 'archived';
type StockFilter = 'all' | 'low' | 'out';
type ViewMode = 'grid' | 'table';

export interface CatalogListProps {
  can: (permission: string) => boolean;
  refused: (what: string) => void;
  csvInputRef: React.RefObject<HTMLInputElement | null>;
  handleImportFile: (file: File | undefined) => void;
  openCreateDrawer: () => void;
  products: ProductItem[];
  filtersClear: boolean;
  lowStockCount: number;
  draftCount: number;
  outOfStockCount: number;
  stockFilter: StockFilter;
  publicationFilter: PublicationFilter;
  setPublicationFilter: React.Dispatch<React.SetStateAction<PublicationFilter>>;
  clearProductFilters: () => void;
  kpiKeyDown: (handler: () => void) => (e: React.KeyboardEvent) => void;
  toggleStockFilter: (v: 'low' | 'out') => void;
  togglePublicationFilter: (v: PublicationFilter) => void;
  searchTerm: string;
  setSearchTerm: React.Dispatch<React.SetStateAction<string>>;
  selectedCat: string;
  categoryOptions: Array<{ value: string; label: string }>;
  setSelectedCat: React.Dispatch<React.SetStateAction<string>>;
  view: ViewMode;
  changeView: (v: ViewMode) => void;
  filteredProducts: ProductItem[];
  paginatedProducts: ProductItem[];
  assetSrc: (url: string) => string;
  openingId: string | null;
  openEditDrawer: (p: ProductItem) => void;
  selectedIds: Set<string>;
  allPageSelected: boolean;
  somePageSelected: boolean;
  togglePage: () => void;
  handleExportSelected: () => void;
  handleBulkStatus: (status: 'published' | 'archived', label: string) => void;
  handleBulkDelete: () => void;
  toggleId: (id: string) => void;
  currentPage: number;
  totalPages: number;
  pageSize: number;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  setPageSize: React.Dispatch<React.SetStateAction<number>>;
}

export default function CatalogList(props: CatalogListProps) {
  const {
    can,
    refused,
    csvInputRef,
    handleImportFile,
    openCreateDrawer,
    products,
    filtersClear,
    lowStockCount,
    draftCount,
    outOfStockCount,
    stockFilter,
    publicationFilter,
    setPublicationFilter,
    clearProductFilters,
    kpiKeyDown,
    toggleStockFilter,
    togglePublicationFilter,
    searchTerm,
    setSearchTerm,
    selectedCat,
    categoryOptions,
    setSelectedCat,
    view,
    changeView,
    filteredProducts,
    paginatedProducts,
    assetSrc,
    openingId,
    openEditDrawer,
    selectedIds,
    allPageSelected,
    somePageSelected,
    togglePage,
    handleExportSelected,
    handleBulkStatus,
    handleBulkDelete,
    toggleId,
    currentPage,
    totalPages,
    pageSize,
    setCurrentPage,
    setPageSize,
  } = props;

  return (
    <>
      <PageHeader
        title="Products"
        actions={
          <div className="flex items-center gap-[8px] flex-wrap">
            <LinkButton
              href="/settings/attributes"
              variant="secondary"
              size="md"
              icon={<Library size={16} />}
            >
              <span>Attribute Library</span>
            </LinkButton>
            <LinkButton href="/products/categories" variant="secondary" size="md" icon={<Tag size={16} />}>
              Categories
            </LinkButton>
            <LinkButton href="/products/reviews" variant="secondary" size="md" icon={<CheckCircle2 size={16} />}>
              Reviews
            </LinkButton>
            <Button
              variant="secondary"
              size="md"
              icon={<Upload size={16} />}
              onClick={() => {
                if (!can('product.import')) return refused('import products');
                csvInputRef.current?.click();
              }}
            >
              <span>Import Products</span>
            </Button>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv"
              aria-label="Import products CSV"
              style={{ display: 'none' }}
              onChange={(e) => {
                handleImportFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <Button
              variant="primary"
              size="md"
              icon={<Plus size={16} />}
              onClick={openCreateDrawer}
            >
              <span>Add product</span>
            </Button>
          </div>
        }
      />

      {}
      <div className={styles.statGrid}>
        <StatCard
          label="Total products"
          value={String(products.length)}
          trend="In the database"
          trendType="up"
          hoverable
          role="button"
          tabIndex={0}
          aria-pressed={filtersClear}
          aria-label="Show all products"
          className={filtersClear ? 'tuw-stat-active' : ''}
          style={{ cursor: 'pointer' }}
          onClick={clearProductFilters}
          onKeyDown={kpiKeyDown(clearProductFilters)}
        />
        <StatCard
          label="Low stock alerts"
          value={String(lowStockCount)}
          subtitle="At or below each product's alert level"
          trendType={lowStockCount > 0 ? 'down' : 'up'}
          hoverable
          role="button"
          tabIndex={0}
          aria-pressed={stockFilter === 'low'}
          aria-label="Filter low-stock products"
          className={stockFilter === 'low' ? 'tuw-stat-active' : ''}
          style={{ cursor: 'pointer' }}
          onClick={() => toggleStockFilter('low')}
          onKeyDown={kpiKeyDown(() => toggleStockFilter('low'))}
        />
        <StatCard
          label="Drafts in review"
          value={String(draftCount)}
          subtitle="Unpublished items"
          trendType="neutral"
          hoverable
          role="button"
          tabIndex={0}
          aria-pressed={publicationFilter === 'draft'}
          aria-label="Filter draft products"
          className={publicationFilter === 'draft' ? 'tuw-stat-active' : ''}
          style={{ cursor: 'pointer' }}
          onClick={() => togglePublicationFilter('draft')}
          onKeyDown={kpiKeyDown(() => togglePublicationFilter('draft'))}
        />
        <StatCard
          label="Out of stock"
          value={String(outOfStockCount)}
          subtitle={outOfStockCount > 0 ? 'Backorder only' : 'Fully stocked'}
          trendType={outOfStockCount > 0 ? 'down' : 'up'}
          hoverable
          role="button"
          tabIndex={0}
          aria-pressed={stockFilter === 'out'}
          aria-label="Filter out-of-stock products"
          className={stockFilter === 'out' ? 'tuw-stat-active' : ''}
          style={{ cursor: 'pointer' }}
          onClick={() => toggleStockFilter('out')}
          onKeyDown={kpiKeyDown(() => toggleStockFilter('out'))}
        />
      </div>

      {}
      <ContentCard>
        <div className="flex flex-col gap-[16px] mb-[20px]">
          <div className="flex justify-between items-center flex-wrap gap-[12px]">
            {}
            <div className="flex gap-[6px] items-center">
              <span className="text-[12px] font-semibold text-secondary uppercase">
                Status:
              </span>
              <FilterPills
                variant="pills"
                ariaLabel="Publication status filter"
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'published', label: 'Published' },
                  { value: 'draft', label: 'Draft' },
                  { value: 'archived', label: 'Archived' },
                ]}
                value={publicationFilter}
                onChange={(v) => setPublicationFilter(v as typeof publicationFilter)}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'nowrap', flexShrink: 0, gap: 12 }}>
              <div className="max-w-[300px] w-full">
                <Input
                  placeholder="Search products by title, category, or slug..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  prefixIcon={<Search size={16} />}
                />
              </div>
              <DropdownMenu
                ariaLabel="Product category filter"
                trigger={
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label={`Product category, currently ${selectedCat === 'All' ? 'All Categories' : selectedCat}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') e.currentTarget.click();
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      height: '44px',
                      padding: '0 12px',
                      fontSize: '13px',
                      fontWeight: 500,
                      fontFamily: 'var(--font-main)',
                      borderRadius: 'var(--tuw-radius-control, 8px)',
                      border: '1px solid var(--tuw-border-control, #D1D5DB)',
                      backgroundColor: 'var(--tuw-bg-surface, #FFFFFF)',
                      color: 'var(--tuw-text-primary, #262626)',
                      cursor: 'pointer',
                      userSelect: 'none',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <Tag size={14} color="var(--tuw-text-secondary, #5D6772)" />
                    {selectedCat === 'All' ? 'All Categories' : selectedCat}
                    <ChevronDown size={14} color="var(--tuw-text-secondary, #5D6772)" />
                  </span>
                }
                items={[
                  { value: 'All', label: 'All Categories' },
                  ...categoryOptions,
                ]}
                selectedValue={selectedCat}
                onSelect={(v) => setSelectedCat(v)}
              />
              <div aria-hidden="true" style={{ width: 1, height: 24, backgroundColor: 'var(--tuw-border-subtle, #E5E7EB)' }} />
              <ViewToggle
                ariaLabel="Product catalog view"
                options={[
                  { value: 'grid', label: 'Grid view', icon: <LayoutGrid size={16} /> },
                  { value: 'table', label: 'Table view', icon: <List size={16} /> },
                ]}
                value={view}
                onChange={(v) => changeView(v as typeof view)}
              />
            </div>
          </div>
        </div>

        {view === 'grid' ? (
        
        <div className={styles.cardGrid}>
          {filteredProducts.length === 0 ? (
            <div style={{ gridColumn: '1 / -1' }}>
              <EmptyState icon={<SearchX size={22} />} title={products.length ? 'No products match' : 'No products yet'} description={products.length ? 'Try a different search or clear the filters.' : 'Add your first product to start selling.'} />
            </div>
          ) : (
            paginatedProducts.map((p) => (
              <div key={p.id} className={`${styles.productCatalogCard} tuw-stat-hover`}>
                <div
                  className={styles.productThumbFrame}
                  style={{
                    background: 'var(--tuw-bg-canvas, #F7F8F9)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  {p.images[0] ? (
                    <ImageWithFallback
                      src={assetSrc(p.images[0])}
                      alt={p.name}
                      optimized
                      fill
                      sizes="(max-width: 768px) 100vw, 320px"
                      fallbackTone="neutral"
                      style={{ objectFit: 'cover' }}
                    />
                  ) : (
                    <span className="text-[13px] font-semibold text-secondary">
                      {p.name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div style={{ position: 'absolute', top: 10, right: 10, zIndex: 2 }}>
                    <Badge
                      variant={
                        p.publicationStatus === 'published'
                          ? 'success'
                          : p.publicationStatus === 'draft'
                          ? 'warning'
                          : 'neutral'
                      }
                    >
                      {p.publicationStatus}
                    </Badge>
                  </div>
                </div>

                <div className="flex justify-between items-start mt-[12px]">
                  <div>
                    <span className="text-[15px] font-semibold text-primary block">
                      {p.name}
                    </span>
                    <span className="text-[12px] text-secondary">
                      {p.category} · {p.partner}
                    </span>
                  </div>
                  <Badge variant={p.madeToOrder || p.stock > (p.lowStockAt ?? 10) ? 'success' : p.stock > 0 ? 'warning' : 'danger'}>
                    {p.madeToOrder ? 'Made to order' : p.stock > (p.lowStockAt ?? 10) ? `${p.stock} in stock` : p.stock > 0 ? `Low: ${p.stock}` : 'Out of stock'}
                  </Badge>
                </div>

                <div className="flex gap-[6px] flex-wrap mt-[8px]">
                  {p.sizes.map((s) => (
                    <span key={s} className="text-[11px] py-[2px] px-[6px] bg-canvas rounded-[4px] text-secondary">
                      {s}
                    </span>
                  ))}
                </div>

                <div className="flex justify-between items-center mt-[14px] pt-[10px] border-t border-subtle">
                  <div>
                    <span className="tuw-tabular-nums" style={{ fontSize: '18px', fontWeight: 600, color: 'var(--tuw-text-primary, #262626)' }}>
                      {p.priceSpread && (
                        <span className="text-[12px] font-normal text-secondary mr-[5px]">From</span>
                      )}
                      ₹{p.price.toFixed(2)}
                    </span>
                    {p.compareAtPrice && p.compareAtPrice > p.price && (
                      <span className="tuw-tabular-nums" style={{ fontSize: '13px', color: 'var(--tuw-text-secondary, #5D6772)', textDecoration: 'line-through', marginLeft: 6 }}>
                        ₹{p.compareAtPrice.toFixed(2)}
                      </span>
                    )}
                  </div>

                  <Button variant="secondary" size="sm" icon={<Edit3 size={14} />} disabled={openingId === p.id} aria-busy={openingId === p.id} onClick={() => void openEditDrawer(p)}>
                    Manage
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
        ) : (
        
        <Table label="Products" minWidth={860} style={{ tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: 44 }} />
            <col style={{ width: '34%' }} />
            <col style={{ width: '11%' }} />
            <col style={{ width: '14.5%' }} />
            <col style={{ width: '13%' }} />
            <col style={{ width: '12.5%' }} />
            <col style={{ width: '15%' }} />
          </colgroup>
          <TableHeader>
            {selectedIds.size > 0 ? (
            <TableRow hoverable={false}>
              <TableCell colSpan={7} style={{ padding: '6px 16px' }}>
                <div className="flex items-center gap-[12px] flex-wrap">
                  <Checkbox
                    bare
                    aria-label="Select all products on this page"
                    checked={allPageSelected}
                    indeterminate={!allPageSelected && somePageSelected}
                    onChange={togglePage}
                  />
                  <span className="text-[13px] font-semibold text-primary">
                    {selectedIds.size} selected
                  </span>
                  <Button variant="secondary" size="sm" icon={<Download size={14} />} onClick={handleExportSelected}>
                    Export selected
                  </Button>
                  <Button variant="primary" size="sm" icon={<CheckCircle2 size={14} />} onClick={() => handleBulkStatus('published', 'Published')}>
                    Publish
                  </Button>
                  <Button variant="secondary" size="sm" icon={<Archive size={14} />} onClick={() => handleBulkStatus('archived', 'Archived')}>
                    Archive
                  </Button>
                  <Button variant="danger" size="sm" icon={<Trash2 size={14} />} onClick={handleBulkDelete}>
                    Delete
                  </Button>
                </div>
              </TableCell>
            </TableRow>
            ) : (
            <TableRow hoverable={false}>
              <TableHead style={{ padding: '12px 16px', width: 44 }}>
                <Checkbox
                  bare
                  aria-label="Select all products on this page"
                  checked={allPageSelected}
                  indeterminate={!allPageSelected && somePageSelected}
                  onChange={togglePage}
                />
              </TableHead>
              <TableHead style={{ padding: '12px 16px' }}>Product</TableHead>
              <TableHead style={{ padding: '12px 16px' }}>Category</TableHead>
              <TableHead style={{ padding: '12px 16px', textAlign: 'right' }}>Price</TableHead>
              <TableHead style={{ padding: '12px 16px' }}>Stock / Sold</TableHead>
              <TableHead style={{ padding: '12px 16px' }}>Status</TableHead>
              <TableHead style={{ padding: '12px 16px', textAlign: 'right' }}>Action</TableHead>
            </TableRow>
            )}
          </TableHeader>
          <TableBody>
            {filteredProducts.length === 0 ? (
              <TableEmptyRow colSpan={7} filtered={products.length > 0} title="No products yet" description="Add your first product to start selling." filteredTitle="No products match" />
            ) : (
              paginatedProducts.map((p) => (
                <TableRow
                  key={p.id}
                  onClick={() => void openEditDrawer(p)}
                  style={{ cursor: 'pointer', backgroundColor: selectedIds.has(p.id) ? 'var(--tuw-bg-canvas, #F7F8F9)' : 'transparent' }}
                >
                  <TableCell style={{ padding: '14px 16px' }}>
                    <Checkbox
                      bare
                      aria-label={`Select product ${p.name}`}
                      checked={selectedIds.has(p.id)}
                      onChange={() => toggleId(p.id)}
                    />
                  </TableCell>
                  <TableCell style={{ padding: '14px 16px' }}>
                    <div className="flex items-center gap-[12px]">
                      <div className="w-[40px] h-[40px] rounded-[8px] overflow-hidden relative shrink-0 bg-canvas flex items-center justify-center border border-subtle">
                        {p.images[0] ? (
                          <ImageWithFallback src={assetSrc(p.images[0])} alt={p.name} optimized fill sizes="80px" fallbackTone="neutral" style={{ objectFit: 'cover' }} />
                        ) : (
                          <span className="text-[12px] font-semibold text-secondary">
                            {p.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="text-[14px] font-medium text-primary">
                          {p.name}
                        </div>
                        <div className="text-[12px] text-secondary">
                          {p.slug}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell style={{ padding: '14px 16px', fontSize: 14, color: 'var(--tuw-text-primary, #262626)' }}>
                    {p.category}
                  </TableCell>
                  <TableCell className="tuw-tabular-nums" style={{ padding: '14px 16px', fontSize: 14, fontWeight: 600, color: 'var(--tuw-text-primary, #262626)', textAlign: 'right' }}>
                    {
}
                    {p.priceSpread && (
                      <span className="text-[12px] font-normal text-secondary mr-[4px]">From</span>
                    )}
                    ₹{p.price.toFixed(2)}
                    {p.compareAtPrice && p.compareAtPrice > p.price && (
                      <span style={{ fontSize: 12, color: 'var(--tuw-text-secondary, #5D6772)', textDecoration: 'line-through', marginLeft: 6, fontWeight: 400 }}>
                        ₹{p.compareAtPrice.toFixed(2)}
                      </span>
                    )}
                  </TableCell>
                  <TableCell style={{ padding: '14px 16px' }}>
                    <div style={{ fontSize: 14, fontWeight: 500, color: p.madeToOrder ? 'var(--tuw-text-primary, #262626)' : p.stock === 0 ? 'var(--tuw-text-error, #C91818)' : p.stock <= 10 ? 'var(--tuw-text-warning, #856300)' : 'var(--tuw-text-primary, #262626)' }}>
                      {p.madeToOrder ? 'Made to order' : `${p.stock} in stock`}
                    </div>
                    <div className="tuw-tabular-nums" style={{ fontSize: 12, color: 'var(--tuw-text-secondary, #5D6772)' }}>
                      {p.soldCount} sold
                    </div>
                  </TableCell>
                  <TableCell style={{ padding: '14px 16px' }}>
                    <Badge
                      variant={
                        p.publicationStatus === 'published'
                          ? 'success'
                          : p.publicationStatus === 'draft'
                          ? 'warning'
                          : 'neutral'
                      }
                    >
                      {p.publicationStatus}
                    </Badge>
                  </TableCell>
                  <TableCell style={{ padding: '14px 16px', textAlign: 'right' }}>
                    <Button variant="secondary" size="sm" icon={<Edit3 size={14} />} disabled={openingId === p.id} aria-busy={openingId === p.id} onClick={(e) => { e.stopPropagation(); void openEditDrawer(p); }}>
                      Manage
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        )}

        {filteredProducts.length > 0 && (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            totalItems={filteredProducts.length}
            pageSize={pageSize}
            pageSizeOptions={[6, 12, 24]}
            onPageSizeChange={(newSize) => {
              setPageSize(newSize);
              setCurrentPage(1);
            }}
          />
        )}
      </ContentCard>
    </>
  );
}