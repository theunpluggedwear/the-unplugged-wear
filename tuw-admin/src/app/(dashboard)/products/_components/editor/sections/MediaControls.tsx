'use client';

import { ChevronDown, Focus, Images, LayoutGrid, Plus, Upload } from 'lucide-react';
import { Button, DrawerSection, DropdownMenu, Input, Switch, ViewToggle } from '@/components/ui';
import type { PhotoSettings } from '@/lib/admin-dto';

export function PanelHeader({ onAddMedia }: { onAddMedia: () => void }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-[12px]">
        <span className="text-[14px] font-semibold text-primary">
          Uploaded Assets
        </span>
        <Button variant="secondary" size="sm" icon={<Plus size={14} />} onClick={onAddMedia}>
          Add Media
        </Button>
      </div>
      <p className="text-[13px] text-secondary mt-[4px] mr-0 mb-0 ml-0">
        Drag or click to reorder. Set the primary cover photo for your storefront.
      </p>
    </div>
  );
}

interface DropzoneProps {
  dragActive: boolean;
  onDragActiveChange: (active: boolean) => void;
  onFiles: (files: FileList | null) => void;
  onUploadClick: () => void;
}

export function Dropzone({ dragActive, onDragActiveChange, onFiles, onUploadClick }: DropzoneProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Upload photos"
      className="tuw-stat-hover"
      onClick={onUploadClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onUploadClick();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        onDragActiveChange(true);
      }}
      onDragLeave={() => onDragActiveChange(false)}
      onDrop={(e) => {
        e.preventDefault();
        onDragActiveChange(false);
        onFiles(e.dataTransfer.files);
      }}
      style={{
        border: `1px dashed ${dragActive ? 'var(--tuw-action-primary, #7539FF)' : 'var(--tuw-border-control, #D1D5DB)'}`,
        borderRadius: 12,
        padding: 24,
        textAlign: 'center',
        cursor: 'pointer',
        backgroundColor: dragActive ? 'var(--tuw-bg-selected, #F8F5FF)' : 'transparent',
      }}
    >
      <span className="inline-flex text-action-primary">
        <Upload size={20} />
      </span>
      <div className="text-[14px] font-semibold text-primary mt-[8px]">
        Click to upload photos, or drag files here
      </div>
      <div className="text-[12px] text-secondary mt-[4px]">
        PNG, JPG, or WEBP (Max 25MB each)
      </div>
    </div>
  );
}

interface PresentationSectionProps {
  photo: PhotoSettings;
  onLayoutChange: (layout: PhotoSettings['layout']) => void;
  onRatioChange: (ratio: PhotoSettings['ratio']) => void;
  onShowPhotosChange: (show: boolean) => void;
}

export function PresentationSection({ photo, onLayoutChange, onRatioChange, onShowPhotosChange }: PresentationSectionProps) {
  return (
    <DrawerSection title="Presentation" titleGap={10}>
      <div className="flex flex-col gap-[12px]">
        <ViewToggle
          ariaLabel="Gallery layout"
          variant="labeled"
          options={[
            { value: 'grid', label: 'Grid', icon: <LayoutGrid size={16} /> },
            { value: 'carousel', label: 'Carousel', icon: <Images size={16} /> },
            { value: 'spotlight', label: 'Spotlight', icon: <Focus size={16} /> },
          ]}
          value={photo.layout}
          onChange={(v) => onLayoutChange(v as PhotoSettings['layout'])}
        />
        <DropdownMenu
          ariaLabel="Gallery aspect ratio"
          trigger={
            <span
              role="button"
              tabIndex={0}
              aria-label={`Gallery ratio, currently ${photo.ratio}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') e.currentTarget.click();
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                width: '100%',
                height: 40,
                padding: '0 12px',
                fontSize: 13,
                fontWeight: 500,
                fontFamily: 'var(--font-main)',
                borderRadius: 8,
                border: '1px solid var(--tuw-border-control, #D1D5DB)',
                backgroundColor: 'var(--tuw-bg-surface, #FFFFFF)',
                color: 'var(--tuw-text-primary, #262626)',
                cursor: 'pointer',
                userSelect: 'none',
              }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                Ratio {photo.ratio}
              </span>
              <ChevronDown size={14} color="var(--tuw-text-secondary, #5D6772)" />
            </span>
          }
          items={[
            { value: '1:1', label: 'Square 1:1' },
            { value: '4:3', label: 'Classic 4:3' },
            { value: '16:9', label: 'Wide 16:9' },
          ]}
          selectedValue={photo.ratio}
          onSelect={(v) => onRatioChange(v as PhotoSettings['ratio'])}
        />
        <Switch
          label="Show photos on storefront"
          description="Hidden galleries keep their assets in the draft"
          checked={photo.showPhotos}
          onChange={onShowPhotosChange}
        />
      </div>
    </DrawerSection>
  );
}

interface AddUrlRowProps {
  value: string;
  onChange: (value: string) => void;
  onAdd: () => void;
}

export function AddUrlRow({ value, onChange, onAdd }: AddUrlRowProps) {
  return (
    <div className="flex gap-[8px]">
      <div className="flex-1">
        <Input
          aria-label="Image URL to add"
          placeholder="Paste image URL, then Add"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      <Button variant="secondary" size="md" onClick={onAdd}>
        Add
      </Button>
    </div>
  );
}
