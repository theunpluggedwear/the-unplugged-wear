'use client';

import React from 'react';
import {
  Badge,
  Button,
  Drawer,
  DrawerSection,
  EmptyState,
  HeroCard,
  ImageWithFallback,
  ItemsRow,
  KeyValueList,
} from '@/components/ui';
import { Edit3, Layers } from 'lucide-react';
import type { CollectionItem, ProductItem } from '@/lib/admin-dto';
import { collectionCount, resolveCollectionProducts } from '@tuw/heart/modules/catalog/rules';
import { MONO_ID_STYLE } from '@/lib/format';

export interface CollectionDetailDrawerProps {
  collection: CollectionItem | null;
  products: ProductItem[];
  canEdit: boolean;
  onClose: () => void;
  onEdit: (id: string) => void;
}

function visibilityBadge(visibility: CollectionItem['visibility']) {
  if (visibility === 'published') return <Badge variant="success">Published</Badge>;
  if (visibility === 'scheduled') return <Badge variant="info">Scheduled</Badge>;
  return <Badge variant="neutral">Draft</Badge>;
}

export default function CollectionDetailDrawer({
  collection,
  products,
  canEdit,
  onClose,
  onEdit,
}: CollectionDetailDrawerProps) {
  const resolved = collection ? resolveCollectionProducts(collection, products) : [];

  return (
    <Drawer
      isOpen={Boolean(collection)}
      onClose={onClose}
      title={collection ? collection.name : 'Collection Detail'}
      subtitle={collection ? `${collection.season} · /${collection.slug}` : ''}
      footer={
        collection ? (
          <>
            <Button variant="secondary" size="md" onClick={onClose}>
              Close
            </Button>
            {canEdit && (
              <Button
                variant="primary"
                size="md"
                icon={<Edit3 size={16} />}
                onClick={() => onEdit(collection.id)}
              >
                Edit Collection
              </Button>
            )}
          </>
        ) : undefined
      }
    >
      {collection && (
        <div className="flex flex-col gap-[20px]">
          <HeroCard>
            <div>
              <div className="text-[13px] text-secondary">
                Editorial Overview
              </div>
              {collection.description ? (
                <p
                  className="text-[14px] text-primary mt-[4px] leading-[1.5]"
                >
                  {collection.description}
                </p>
              ) : (
                <p
                  className="text-[13px] text-secondary mt-[4px] leading-[1.5]"
                >
                  No editorial description yet. Use Edit to add one.
                </p>
              )}
            </div>
          </HeroCard>

          <DrawerSection
            title={`Included Products (${collectionCount(collection)})`}
            titleGap={10}
          >
            {resolved.length > 0 ? (
              <div className="flex flex-col gap-[8px]">
                {resolved.map((product, index) => (
                  <ItemsRow
                    key={product.id}
                    pad={10}
                    left={
                      <div
                        className="flex items-center gap-[10px] min-w-0"
                      >
                        <span
                          style={{
                            width: 20,
                            flexShrink: 0,
                            fontSize: 11,
                            fontVariantNumeric: 'tabular-nums',
                            color: 'var(--tuw-text-tertiary, #9CA3AF)',
                          }}
                        >
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <div
                          className="w-[36px] h-[36px] shrink-0 overflow-hidden rounded-[8px] border border-subtle"
                        >
                          <ImageWithFallback
                            src={product.images[0]}
                            alt={product.name}
                            fallbackText=""
                            style={{
                              width: '100%',
                              height: '100%',
                              objectFit: 'cover',
                              minHeight: 36,
                              padding: 0,
                            }}
                          />
                        </div>
                        <div className="flex flex-col gap-[2px] min-w-0">
                          <span
                            style={{
                              fontSize: 14,
                              fontWeight: 600,
                              color: 'var(--tuw-text-primary, #262626)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {product.name}
                          </span>
                          <span
                            className="text-[12px] text-secondary"
                          >
                            {product.category}
                          </span>
                        </div>
                      </div>
                    }
                    right={
                      <div
                        className="font-semibold text-[14px] tabular-nums"
                      >
                        ₹{product.price.toFixed(2)}
                      </div>
                    }
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Layers size={20} />}
                title="No products linked yet"
                description="Curate this collection by adding products from your catalog."
                actionText={canEdit ? 'Add products' : undefined}
                onAction={canEdit ? () => onEdit(collection.id) : undefined}
                style={{ padding: '28px 16px' }}
              />
            )}
          </DrawerSection>

          <DrawerSection title="Collection metadata" titleGap={10}>
            <KeyValueList
              divided
              items={[
                { label: 'Season', value: collection.season },
                {
                  label: 'Slug',
                  value: (
                    <span style={MONO_ID_STYLE}>/{collection.slug}</span>
                  ),
                },
                { label: 'Visibility', value: visibilityBadge(collection.visibility) },
                { label: 'Last updated', value: collection.updatedAt },
                { label: 'Products', value: `${collectionCount(collection)} items` },
              ]}
            />
          </DrawerSection>
        </div>
      )}
    </Drawer>
  );
}
