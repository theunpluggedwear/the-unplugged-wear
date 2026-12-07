'use client';

import React from 'react';
import { GripVertical, Trash2 } from 'lucide-react';
import { Carousel, ImageWithFallback, MediaFrame, SurfaceCard, UpliftSurface } from '@/components/ui';
import type { PhotoSettings } from '@/lib/admin-dto';

type ImageEntry = { id: string; src: string; name: string; persisted: boolean };
type Slide = { type: 'image'; src: string; alt: string };

export function StageHeader({ count, clampedIndex }: { count: number; clampedIndex: number }) {
  return (
    <div className="flex items-center justify-between gap-[12px]">
      <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.04em', color: 'var(--tuw-text-secondary, #5D6772)' }}>
        MEDIA STAGE & LIVE PREVIEW
      </span>
      <span className="text-[12px] text-secondary">
        {count > 0 ? `${clampedIndex + 1} of ${count} assets` : 'No assets'}
      </span>
    </div>
  );
}

interface StageCarouselProps {
  showPhotos: boolean;
  layout: PhotoSettings['layout'];
  slides: Slide[];
  clampedIndex: number;
  aspect: string;
  onIndexChange: (index: number) => void;
}

export function StageCarousel({ showPhotos, layout, slides, clampedIndex, aspect, onIndexChange }: StageCarouselProps) {
  if (!showPhotos) {
    return (
      <div className="text-[13px] text-secondary py-[12px] px-0">
        Gallery hidden — shoppers see no photos until Show photos is on.
      </div>
    );
  }
  if (slides.length === 0) {
    return (
      <div className="text-[13px] text-secondary py-[12px] px-0">
        No gallery images yet — add a URL below or upload photos.
      </div>
    );
  }
  if (layout === 'grid') {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }} role="listbox" aria-label="Customer gallery grid preview">
        {slides.map((s, i) => (
          <button
            key={`${s.type}-${s.src}-${i}`}
            type="button"
            role="option"
            aria-selected={i === clampedIndex}
            aria-label={`Preview asset ${i + 1} of ${slides.length}`}
            onClick={() => onIndexChange(i)}
            style={{
              position: 'relative',
              padding: 0,
              borderRadius: 8,
              overflow: 'hidden',
              border: i === clampedIndex
                ? '2px solid var(--tuw-action-primary, #7539FF)'
                : '1px solid var(--tuw-border-subtle, #E5E7EB)',
              backgroundColor: 'var(--tuw-bg-canvas, #F7F8F9)',
              cursor: 'pointer',
              aspectRatio: aspect,
            }}
          >
            <ImageWithFallback
              src={s.src}
              alt={`Gallery image ${i + 1}`}
              optimized
              fill
              sizes="200px"
              fallbackTone="neutral"
              style={{ objectFit: 'cover' }}
            />
          </button>
        ))}
      </div>
    );
  }
  return (
    <Carousel
      ariaLabel="Customer gallery preview"
      variant={layout === 'spotlight' ? 'dots' : 'filmstrip'}
      aspect={aspect}
      slides={slides}
      index={clampedIndex}
      onIndexChange={onIndexChange}
    />
  );
}

interface AssetCardProps {
  image: ImageEntry;
  idx: number;
  mode: 'row' | 'card';
  draggingId: string | null;
  dragIdRef: React.RefObject<string | null>;
  assetSrc: (url: string) => string;
  onDragChange: (id: string | null) => void;
  onMove: (dragId: string, targetId: string) => void;
  onSetCover: (id: string) => void;
  onRemove: (id: string) => void;
}

const coverBadgeStyle: React.CSSProperties = {
  fontSize: 10, fontWeight: 700, letterSpacing: '0.04em', color: '#FFFFFF',
  backgroundColor: 'var(--tuw-action-primary, #7539FF)', borderRadius: 4, padding: '2px 6px', flexShrink: 0,
};

function AssetBadges({ image, idx, onSetCover }: { image: ImageEntry; idx: number; onSetCover: (id: string) => void }) {
  if (idx === 0) return <span style={coverBadgeStyle}>COVER</span>;
  return (
    <>
      {!image.persisted ? (
        <span className="text-[10px] font-bold text-warning-text bg-warning-bg rounded-[4px] py-[2px] px-[6px] shrink-0">
          Preview only
        </span>
      ) : null}
      {image.persisted ? (
        <button
          type="button"
          onClick={() => onSetCover(image.id)}
          style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600, color: 'var(--tuw-text-primary, #262626)', padding: '4px 2px', flexShrink: 0 }}
        >
          Set Cover
        </button>
      ) : null}
    </>
  );
}

function AssetRemoveButton({ image, onRemove }: { image: ImageEntry; onRemove: (id: string) => void }) {
  return (
    <UpliftSurface active width={28} height={28} className="tuw-danger-hover" style={{ flexShrink: 0, color: 'var(--tuw-text-secondary, #5D6772)' }}>
      <button
        type="button"
        aria-label={`Remove ${image.name}`}
        onClick={() => onRemove(image.id)}
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: 0, display: 'inline-flex' }}
      >
        <Trash2 size={14} />
      </button>
    </UpliftSurface>
  );
}

function dragHandlers(props: AssetCardProps) {
  return {
    onDragStart: (e: React.DragEvent) => {
      props.dragIdRef.current = props.image.id;
      props.onDragChange(props.image.id);
      e.dataTransfer.effectAllowed = 'move';
    },
    onDragEnd: () => props.onDragChange(null),
    onDragOver: (e: React.DragEvent) => e.preventDefault(),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      if (props.dragIdRef.current) {
        props.onMove(props.dragIdRef.current, props.image.id);
        props.dragIdRef.current = null;
      }
      props.onDragChange(null);
    },
  };
}

export function AssetRowCard(props: AssetCardProps) {
  const { image, idx, assetSrc } = props;
  return (
    <SurfaceCard
      direction="row"
      padding="10px"
      gap="12px"
      hoverable
      className={idx === 0 || props.draggingId === image.id ? 'tuw-stat-active' : ''}
      draggable
      {...dragHandlers(props)}
      style={{ alignItems: 'center' }}
    >
      <span style={{ cursor: 'grab', display: 'inline-flex', color: 'var(--tuw-text-secondary, #5D6772)' }} aria-hidden="true">
        <GripVertical size={14} />
      </span>
      <MediaFrame height={40} width={40} radius={8} style={{ flexShrink: 0 }}>
        <ImageWithFallback src={assetSrc(image.src)} alt="" optimized fill sizes="40px" fallbackTone="neutral" style={{ objectFit: 'cover' }} />
      </MediaFrame>
      <div className="flex-1 min-w-0">
        <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--tuw-text-primary, #262626)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {image.name}
        </div>
        <div style={{ fontSize: 12, color: 'var(--tuw-text-secondary, #5D6772)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {image.src}
        </div>
      </div>
      <AssetBadges image={image} idx={idx} onSetCover={props.onSetCover} />
      <AssetRemoveButton image={image} onRemove={props.onRemove} />
    </SurfaceCard>
  );
}

export function AssetGridCard(props: AssetCardProps) {
  const { image, idx, assetSrc } = props;
  return (
    <SurfaceCard
      direction="row"
      padding="10px"
      gap="12px"
      hoverable
      className={idx === 0 || props.draggingId === image.id ? 'tuw-stat-active' : ''}
      draggable
      {...dragHandlers(props)}
      style={{ alignItems: 'center', minWidth: 0 }}
    >
      <MediaFrame height={72} width={72} radius={8} style={{ flexShrink: 0 }}>
        <ImageWithFallback src={assetSrc(image.src)} alt="" optimized fill sizes="72px" fallbackTone="neutral" style={{ objectFit: 'cover' }} />
      </MediaFrame>
      <div className="flex-1 min-w-0">
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--tuw-text-primary, #262626)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {image.name}
        </div>
        <div style={{ fontSize: 12, color: 'var(--tuw-text-secondary, #5D6772)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {image.src}
        </div>
        <div className="flex items-center gap-[6px] flex-wrap mt-[4px]">
          <AssetBadges image={image} idx={idx} onSetCover={props.onSetCover} />
        </div>
      </div>
      <AssetRemoveButton image={image} onRemove={props.onRemove} />
    </SurfaceCard>
  );
}
