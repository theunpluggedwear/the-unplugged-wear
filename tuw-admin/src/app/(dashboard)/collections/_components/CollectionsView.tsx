'use client';

import React, { useEffect, useState } from 'react';
import {
  ContentCard,
  StatCard,
  Badge,
  Button,
  DropdownMenu,
  IconButton,
  Input,
  Modal,
  Pagination,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  PageHeader,
} from '@/components/ui';
import { Plus, Search, MoreHorizontal } from 'lucide-react';
import { useToast } from '@/components/providers/ToastProvider';
import type { CollectionItem, ProductItem } from '@/lib/admin-dto';
import { deleteCollectionAction, saveCollectionAction } from '@/server/catalog-actions';
import { collectionCount, uniqueSlug } from '@tuw/heart/modules/catalog/rules';
import CollectionFormDrawer, { type CollectionSaveResult } from './collections/CollectionFormDrawer';
import CollectionDetailDrawer from './collections/CollectionDetailDrawer';
import { MONO_ID_STYLE } from '@/lib/format';



export default function CollectionsView({ initialCollections, products, canManage }: { initialCollections: CollectionItem[]; products: ProductItem[]; canManage: boolean }) {
  const { showToast } = useToast();
  const [collections, setCollections] = useState(initialCollections);
  useEffect(() => setCollections(initialCollections), [initialCollections]);
  const storefrontNote = (storefront: { ok: true } | { ok: false; reason: string }) =>
    storefront.ok ? 'The storefront is up to date.' : `${storefront.reason} Shoppers will see it within the hour.`;

  const save = async (id: string | undefined, payload: Omit<CollectionItem, 'id' | 'updatedAt'>): Promise<CollectionSaveResult> => {
    const result = await saveCollectionAction({ id, collection: payload });
    if (!result.ok) return { ok: false, message: result.error.message, field: result.error.details[0]?.field };
    setCollections(result.data.collections as CollectionItem[]);
    showToast({ type: 'success', title: id ? 'Collection Updated' : 'Collection Created', description: `"${payload.name}" was saved. ${storefrontNote(result.data.storefront)}` });
    return { ok: true };
  };

  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);

  
  
  const [selectedColId, setSelectedColId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [returnToDetailId, setReturnToDetailId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CollectionItem | null>(null);

  const selectedCol = selectedColId
    ? (collections.find((c) => c.id === selectedColId) ?? null)
    : null;
  const editingCol = editingId ? (collections.find((c) => c.id === editingId) ?? null) : null;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  const filtered = collections.filter(
    (c) =>
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.slug.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.season.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const openCreate = () => {
    if (!canManage) return;
    setEditingId(null);
    setReturnToDetailId(null);
    setFormOpen(true);
  };

  const openEdit = (id: string, fromDetail = false) => {
    if (!canManage) return;
    setReturnToDetailId(fromDetail ? id : null);
    setSelectedColId(null);
    setEditingId(id);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
  };

  const handleSaved = (id: string) => {
    
    if (returnToDetailId === id) setSelectedColId(id);
    setReturnToDetailId(null);
  };

  const handleDuplicate = async (col: CollectionItem) => {
    if (!canManage) return;
    const name = `${col.name} (Copy)`;
    const copied = await save(undefined, {
      name,
      slug: uniqueSlug(name, collections),
      season: col.season,
      visibility: 'draft',
      description: col.description,
      productIds: [...col.productIds],
    });
    if (!copied.ok) showToast({ type: 'warning', title: 'Not duplicated', description: copied.message });
  };

  const handleRowAction = (col: CollectionItem, action: string) => {
    if (action === 'view') setSelectedColId(col.id);
    else if (action === 'edit') openEdit(col.id);
    else if (action === 'duplicate') void handleDuplicate(col);
    else if (action === 'delete') setDeleteTarget(col);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const result = await deleteCollectionAction({ id: deleteTarget.id });
    if (!result.ok) {
      showToast({ type: 'warning', title: 'Not deleted', description: result.error.message });
      return;
    }
    setCollections(result.data.collections as CollectionItem[]);
    if (selectedColId === deleteTarget.id) setSelectedColId(null);
    showToast({ type: 'info', title: 'Collection deleted', description: `"${deleteTarget.name}" was removed. ${storefrontNote(result.data.storefront)}` });
    setDeleteTarget(null);
  };

  const actionItems = canManage
    ? [
        { value: 'view', label: 'View details' },
        { value: 'edit', label: 'Edit collection' },
        { value: 'duplicate', label: 'Duplicate' },
        { value: 'delete', label: 'Delete collection', danger: true },
      ]
    : [{ value: 'view', label: 'View details' }];

  return (
    <>
      <PageHeader
        title="Collections"
        actions={
          <Button
            variant="primary"
            size="md"
            icon={<Plus size={16} />}
            disabled={!canManage}
            title={canManage ? undefined : 'You do not have permission to manage collections'}
            onClick={openCreate}
          >
            Create Collection
          </Button>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
        <StatCard label="Active collections" value={`${collections.length} Series`} subtitle="Organized lookbooks" trendType="neutral" hoverable />
        <StatCard label="Live on storefront" value={String(collections.filter((c) => c.visibility === 'published').length)} trend="Published & visible" trendType="up" hoverable />
        <StatCard label="Scheduled releases" value={String(collections.filter((c) => c.visibility === 'scheduled').length)} subtitle="Upcoming drops" trendType="neutral" hoverable />
        <StatCard label="Draft formats" value={String(collections.filter((c) => c.visibility === 'draft').length)} subtitle="In curation" trendType="neutral" hoverable />
      </div>

      <ContentCard>
        <div className="flex justify-between items-center flex-wrap gap-[16px] mb-[20px]">
          <div className="max-w-[360px] w-full">
            <Input
              placeholder="Search collections..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              prefixIcon={<Search size={16} />}
            />
          </div>
        </div>

        <Table label="Collections">
          <TableHeader style={{ borderBottom: '1px solid var(--tuw-border-subtle, #E2E4E6)' }}>
            <TableRow hoverable={false}>
              <TableHead style={{ padding: '12px 16px' }}>Collection</TableHead>
              <TableHead style={{ padding: '12px 16px' }}>Slug</TableHead>
              <TableHead style={{ padding: '12px 16px' }}>Products</TableHead>
              <TableHead style={{ padding: '12px 16px' }}>Season</TableHead>
              <TableHead style={{ padding: '12px 16px' }}>Status</TableHead>
              <TableHead style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginated.map((item) => (
              <TableRow
                key={item.id}
                onClick={() => setSelectedColId(item.id)}
                style={{ borderBottom: '1px solid var(--tuw-border-subtle, #E2E4E6)', cursor: 'pointer' }}
              >
                <TableCell style={{ padding: '14px 16px', fontSize: 14, fontWeight: 600, color: 'var(--tuw-text-primary, #262626)' }}>
                  {item.name}
                </TableCell>
                <TableCell style={{ ...MONO_ID_STYLE, padding: '14px 16px', fontSize: 13 }}>
                  /{item.slug}
                </TableCell>
                <TableCell style={{ padding: '14px 16px', fontSize: 14, color: 'var(--tuw-text-primary, #262626)' }}>
                  {collectionCount(item)} items
                </TableCell>
                <TableCell style={{ padding: '14px 16px', fontSize: 13, color: 'var(--tuw-text-secondary, #5D6772)' }}>
                  {item.season}
                </TableCell>
                <TableCell style={{ padding: '14px 16px' }}>
                  {item.visibility === 'published' && <Badge variant="success">Published</Badge>}
                  {item.visibility === 'scheduled' && <Badge variant="info">Scheduled</Badge>}
                  {item.visibility === 'draft' && <Badge variant="neutral">Draft</Badge>}
                </TableCell>
                <TableCell style={{ padding: '14px 16px', textAlign: 'right' }}>
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{ display: 'inline-flex', justifyContent: 'flex-end' }}
                  >
                    <DropdownMenu
                      trigger={
                        <IconButton
                          label={`Actions for ${item.name}`}
                          icon={<MoreHorizontal size={18} />}
                          size="sm"
                        />
                      }
                      items={actionItems}
                      onSelect={(action) => handleRowAction(item, action)}
                      ariaLabel={`Actions for ${item.name}`}
                      align="right"
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          totalItems={filtered.length}
          pageSize={pageSize}
          pageSizeOptions={[5, 10, 20]}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setCurrentPage(1);
          }}
        />
      </ContentCard>

      <CollectionDetailDrawer
        collection={selectedCol}
        products={products}
        canEdit={canManage}
        onClose={() => setSelectedColId(null)}
        onEdit={(id) => openEdit(id, true)}
      />

      <CollectionFormDrawer
        isOpen={formOpen}
        collection={editingCol}
        collections={collections}
        products={products}
        onSave={save}
        onClose={closeForm}
        onSaved={handleSaved}
      />

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete collection?"
        subtitle={deleteTarget ? deleteTarget.name : ''}
        footer={
          <>
            <Button variant="secondary" size="md" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" size="md" onClick={confirmDelete}>
              Delete collection
            </Button>
          </>
        }
      >
        <p className="text-[14px] leading-[1.6] text-secondary m-0">
          This removes <strong className="text-primary">{deleteTarget?.name}</strong> from
          the store. Products stay in the catalog. This can&apos;t be undone.
        </p>
      </Modal>
    </>
  );
}
