'use client';

import { ChevronDown, Trash2, X } from 'lucide-react';
import { Badge, Button, DropdownMenu, IconButton, Input } from '@/components/ui';
import { attributeDisplayLabel, normalizeAttributeDisplayType } from '@tuw/heart/modules/catalog/rules';
import type { ProductAttribute } from '@/lib/admin-dto';
import { attributeChipStyle, attributeMetaStyle, flatGroupStyle } from './constants';

type DisplayType = ReturnType<typeof normalizeAttributeDisplayType>;

interface AttributeChipProps {
  attr: ProductAttribute;
  value: string;
  internal: boolean;
  displayType: DisplayType;
  onRemoveValue: (value: string) => void;
  onSetSwatchHex: (value: string, hex: string) => void;
}

function AttributeChip({ attr, value, internal, displayType, onRemoveValue, onSetSwatchHex }: AttributeChipProps) {
  return (
    <span style={attributeChipStyle}>
      {!internal && displayType === 'swatch' ? (
        <input
          type="color"
          className="tuw-color-swatch"
          aria-label={`Swatch color for ${value}`}
          title={`Pick the PDP swatch color for ${value}`}
          value={attr.swatchHex[value] ?? '#D1D5DB'}
          onChange={(e) => onSetSwatchHex(value, e.target.value)}
          style={{ flexShrink: 0 }}
        />
      ) : null}
      {!internal && displayType === 'radio' ? (
        <span
          aria-hidden="true"
          style={{
            width: 14,
            height: 14,
            borderRadius: '50%',
            border: '2px solid var(--tuw-border-control)',
            boxSizing: 'border-box',
            flexShrink: 0,
          }}
        />
      ) : null}
      <span>{value}</span>
      <IconButton
        label={`Remove ${value} from ${attr.name}`}
        icon={<X size={11} />}
        size="sm"
        variant="ghost"
        className="tuw-danger-hover"
        onClick={() => onRemoveValue(value)}
        style={{ width: 22, height: 22, borderRadius: 999, color: 'var(--tuw-text-secondary)' }}
      />
    </span>
  );
}

function attributeBadge(internal: boolean, hasLibrary: boolean, displayType: DisplayType) {
  if (internal) {
    return hasLibrary ? null : <Badge variant="warning" size="sm">Unlinked</Badge>;
  }
  if (hasLibrary) {
    return <Badge variant="neutral" size="sm">{attributeDisplayLabel(displayType)}</Badge>;
  }
  return <Badge variant="warning" size="sm">Unlinked · {attributeDisplayLabel(displayType)}</Badge>;
}

interface AttributeRowHeaderProps {
  attr: ProductAttribute;
  internal: boolean;
  displayType: DisplayType;
  hasLibrary: boolean;
  onRemoveAttribute: () => void;
}

function AttributeRowHeader({ attr, internal, displayType, hasLibrary, onRemoveAttribute }: AttributeRowHeaderProps) {
  const rowTitleId = `attribute-${attr.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'value'}-title`;
  return (
    <div className="flex items-start justify-between gap-[8px] flex-wrap">
      <div className="flex items-center gap-[8px] flex-wrap min-w-0">
        <span id={rowTitleId} className="text-[14px] leading-[22px] font-semibold text-primary">
          {attr.name}
        </span>
        {attr.builtin ? <Badge variant="info" size="sm">Default</Badge> : null}
      </div>
      <div className="flex items-center gap-[6px] shrink-0">
        {attributeBadge(internal, hasLibrary, displayType)}
        {!attr.builtin ? (
          <IconButton
            label={`Remove attribute ${attr.name}`}
            icon={<Trash2 size={14} />}
            size="sm"
            variant="ghost"
            className="tuw-danger-hover"
            onClick={onRemoveAttribute}
            style={{ color: 'var(--tuw-text-secondary)' }}
          />
        ) : null}
      </div>
    </div>
  );
}

interface AttributeValueAdderProps {
  attr: ProductAttribute;
  missing: string[];
  draftValue: string;
  onDraftChange: (value: string) => void;
  onAddValue: () => void;
  onCommitValue: (value: string) => void;
}

function AttributeValueAdder({ attr, missing, draftValue, onDraftChange, onAddValue, onCommitValue }: AttributeValueAdderProps) {
  return (
    <div className="flex items-center gap-[8px] flex-wrap">
      <div style={{ flex: '1 1 180px', minWidth: 0 }}>
        <Input
          aria-label={`Add ${attr.name} value`}
          placeholder={`Add ${attr.name.toLowerCase()} value…`}
          value={draftValue}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onAddValue();
            }
          }}
        />
      </div>
      <Button
        variant="secondary"
        size="md"
        type="button"
        aria-label={`Add ${attr.name} value`}
        onClick={onAddValue}
        disabled={draftValue.trim() === ''}
      >
        Add
      </Button>
      {missing.length > 0 ? (
        <DropdownMenu
          ariaLabel={`Pick known ${attr.name} value`}
          trigger={
            <Button
              variant="ghost"
              size="sm"
              type="button"
              aria-label={`Choose known ${attr.name} value`}
              icon={<ChevronDown size={14} />}
            >
              Choose known value
            </Button>
          }
          items={missing.map((value) => ({ value, label: value }))}
          onSelect={(value) => onCommitValue(value)}
        />
      ) : null}
    </div>
  );
}

interface AttributeRowProps {
  attr: ProductAttribute;
  internal: boolean;
  displayType: DisplayType;
  meta: string;
  hasLibrary: boolean;
  libraryValues: string[];
  draftValue: string;
  onDraftChange: (value: string) => void;
  onAddValue: () => void;
  onCommitValue: (value: string) => void;
  onRemoveValue: (value: string) => void;
  onRemoveAttribute: () => void;
  onSetSwatchHex: (value: string, hex: string) => void;
}

export default function AttributeRow(props: AttributeRowProps) {
  const { attr, internal, displayType, meta, hasLibrary, draftValue } = props;
  const rowTitleId = `attribute-${attr.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'value'}-title`;
  const known = [...new Set([...props.libraryValues, ...attr.values])];
  const missing = known.filter(
    (value) => !attr.values.some((current) => current.toLowerCase() === value.toLowerCase())
  );

  return (
    <div role="group" aria-labelledby={rowTitleId} style={flatGroupStyle}>
      <AttributeRowHeader attr={attr} internal={internal} displayType={displayType} hasLibrary={hasLibrary} onRemoveAttribute={props.onRemoveAttribute} />
      <span style={attributeMetaStyle}>{meta}</span>
      <div className="flex flex-wrap gap-[6px]">
        {attr.values.length > 0 ? (
          attr.values.map((value) => (
            <AttributeChip
              key={value}
              attr={attr}
              value={value}
              internal={internal}
              displayType={displayType}
              onRemoveValue={props.onRemoveValue}
              onSetSwatchHex={props.onSetSwatchHex}
            />
          ))
        ) : (
          <span className="text-[12px] leading-[18px] text-secondary">
            No values yet
          </span>
        )}
      </div>
      <AttributeValueAdder
        attr={attr}
        missing={missing}
        draftValue={draftValue}
        onDraftChange={props.onDraftChange}
        onAddValue={props.onAddValue}
        onCommitValue={props.onCommitValue}
      />
    </div>
  );
}
