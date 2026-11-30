'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ContentCard, SurfaceCard, Badge, Button, Input, Table, TableHeader, TableBody, TableRow, TableHead, TableCell, PageHeader, Switch, UpliftSurface, DropdownMenu } from '@/components/ui';
import { Plus, Trash2, ArrowLeft, ChevronDown, X } from 'lucide-react';
import { useToast } from '@/components/providers/ToastProvider';
import type { LibraryAttribute } from '@tuw/heart/modules/catalog';
import { addAttributeValueAction, createAttributeAction, deleteAttributeAction, removeAttributeValueAction, updateAttributeAction } from '@/server/catalog-actions';
import {
  ATTRIBUTE_DISPLAY_OPTIONS,
  attributeDisplayLabel,
  type AttributeDisplayType,
} from '@tuw/heart/modules/catalog/rules';

const previewChipStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '3px 9px',
  borderRadius: 999,
  border: '1px solid var(--tuw-border-subtle, #E5E7EB)',
  backgroundColor: 'var(--tuw-bg-canvas, #F7F8F9)',
  fontSize: 12,
  fontWeight: 500,
  color: 'var(--tuw-text-primary, #262626)',
};

function ValuePreview({ attr, value }: { attr: LibraryAttribute; value: string }) {
  if (attr.displayType === 'swatch') {
    return (
      <span style={previewChipStyle}>
        <span
          aria-hidden="true"
          style={{
            width: 14,
            height: 14,
            borderRadius: '50%',
            backgroundColor: '#D1D5DB',
            border: '1px solid var(--tuw-border-control, #D1D5DB)',
            flexShrink: 0,
          }}
        />
        {value}
      </span>
    );
  }
  if (attr.displayType === 'radio') {
    return (
      <span style={previewChipStyle}>
        <span
          aria-hidden="true"
          style={{
            width: 14,
            height: 14,
            borderRadius: '50%',
            border: '2px solid var(--tuw-border-control, #9CA3AF)',
            boxSizing: 'border-box',
            flexShrink: 0,
          }}
        />
        {value}
      </span>
    );
  }
  return (
    <Badge variant="neutral" size="sm">
      {value}
    </Badge>
  );
}




export default function AttributesView({ initialLibrary, canManage }: { initialLibrary: LibraryAttribute[]; canManage: boolean }) {
  const { showToast } = useToast();
  const [libraryAttributes, setLibrary] = useState(initialLibrary);
  const [busy, setBusy] = useState(false);

  
  const apply = async (work: () => Promise<{ ok: true; data: LibraryAttribute[] } | { ok: false; error: { message: string } }>): Promise<boolean> => {
    if (!canManage) {
      showToast({ type: 'warning', title: 'Action restricted', description: 'You do not have permission to change the attribute library.' });
      return false;
    }
    if (busy) return false;
    setBusy(true);
    try {
      const result = await work();
      if (!result.ok) {
        showToast({ type: 'warning', title: 'Not saved', description: result.error.message });
        return false;
      }
      setLibrary(result.data);
      return true;
    } catch {
      showToast({ type: 'warning', title: 'Not saved', description: 'The request failed. Please try again.' });
      return false;
    } finally {
      setBusy(false);
    }
  };
  const createLibraryAttribute = (name: string, displayType: AttributeDisplayType) => name.trim() ? apply(() => createAttributeAction({ name, displayType })) : Promise.resolve(false);
  const deleteLibraryAttribute = (id: string) => void apply(() => deleteAttributeAction({ id }));
  const toggleLibraryAttribute = (id: string) => void apply(() => updateAttributeAction({ id, enabled: !libraryAttributes.find((a) => a.id === id)?.enabled }));
  const setLibraryDisplayType = (id: string, displayType: AttributeDisplayType) => void apply(() => updateAttributeAction({ id, displayType }));
  const setLibraryVisibility = (id: string, surface: 'pdp' | 'checkout' | 'admin', on: boolean) =>
    void apply(() => updateAttributeAction({ id, ...(surface === 'pdp' ? { showOnPdp: on } : surface === 'checkout' ? { showOnCheckout: on } : { showOnAdmin: on }) }));
  const addLibraryValue = (id: string, value: string) => value.trim() ? apply(() => addAttributeValueAction({ id, value })) : Promise.resolve(false);
  const removeLibraryValue = (id: string, value: string) => void apply(() => removeAttributeValueAction({ id, value }));
  const [searchTerm, setSearchTerm] = useState('');
  const [newAttrName, setNewAttrName] = useState('');
  const [newAttrType, setNewAttrType] = useState<AttributeDisplayType>('pill');
  const [valueDrafts, setValueDrafts] = useState<Record<string, string>>({});

  const filtered = libraryAttributes.filter((a) =>
    a.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <>
      <PageHeader
        title="Attribute library"
        eyebrow={
          <Link href="/settings" style={{ color: 'var(--tuw-text-secondary, #5D6772)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4, fontSize: 13 }}>
            <ArrowLeft size={14} /> Back to Settings
          </Link>
        }
      />

      <ContentCard>
        <div className="flex flex-col gap-[16px]">
          <div className="flex gap-[8px] flex-wrap">
            <div style={{ flex: '2 1 220px' }}>
              <Input
                aria-label="Search attributes"
                placeholder="Search attributes…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div style={{ flex: '2 1 220px' }}>
              <Input
                aria-label="New attribute name"
                placeholder="New attribute, e.g. Fit"
                value={newAttrName}
                onChange={(e) => setNewAttrName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void createLibraryAttribute(newAttrName, newAttrType).then((ok) => { if (ok) setNewAttrName(''); });
                  }
                }}
              />
            </div>
            <div style={{ flex: '1 1 160px' }}>
              <DropdownMenu
                ariaLabel="New attribute display"
                trigger={
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label={`New attribute display, currently ${attributeDisplayLabel(newAttrType)}`}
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
                    <span>{attributeDisplayLabel(newAttrType)}</span>
                    <ChevronDown size={14} color="var(--tuw-text-secondary, #5D6772)" />
                  </span>
                }
                items={ATTRIBUTE_DISPLAY_OPTIONS.map((option) => ({ ...option }))}
                selectedValue={newAttrType}
                onSelect={(v) => setNewAttrType(v as AttributeDisplayType)}
              />
            </div>
            <Button
              variant="primary"
              size="md"
              icon={<Plus size={16} />}
              type="button"
              disabled={newAttrName.trim() === ''}
              onClick={() => {
                void createLibraryAttribute(newAttrName, newAttrType).then((ok) => { if (ok) setNewAttrName(''); });
              }}
            >
              Add Attribute
            </Button>
          </div>

          <p className="text-[13px] text-secondary m-0">
            Starter values products copy from. Disabled attributes hide from the product picker.
            Visibility and PDP showcase apply to every product using the attribute; deletes are
            blocked while any product uses the name or value.
          </p>

          {filtered.length === 0 ? (
            <div className="text-[14px] text-secondary text-center py-[32px] px-0">
              No attributes match — adjust search or add one above.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 12 }}>
              {filtered.map((attr) => (
                <SurfaceCard key={attr.id} padding="12px" gap="10px" style={{ opacity: attr.enabled ? 1 : 0.65 }}>
                  <div className="flex items-center justify-between gap-[12px]">
                    <span className="inline-flex items-center gap-[8px] text-[14px] font-semibold text-primary">
                      {attr.name}
                      <Badge variant="info" size="sm">{attributeDisplayLabel(attr.displayType)}</Badge>
                      {!attr.enabled ? (
                        <Badge variant="neutral" size="sm">Disabled</Badge>
                      ) : null}
                    </span>
                    <span className="inline-flex items-center gap-[8px] shrink-0">
                      <Switch
                        label=""
                        ariaLabel={`Toggle ${attr.name} availability for product drafts`}
                        checked={attr.enabled}
                        onChange={() => toggleLibraryAttribute(attr.id)}
                      />
                      <UpliftSurface active width={28} height={28} className="tuw-danger-hover" style={{ color: 'var(--tuw-text-secondary, #5D6772)' }}>
                        <button
                          type="button"
                          aria-label={`Delete attribute ${attr.name}`}
                          onClick={() => deleteLibraryAttribute(attr.id)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: 0, display: 'inline-flex' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </UpliftSurface>
                    </span>
                  </div>
                  <div className="flex flex-col gap-[8px] pt-[10px] border-t border-subtle">
                    <span className="text-[12px] font-semibold text-secondary">
                      Shown on
                    </span>
                    <div className="flex flex-wrap gap-[12px]">
                      <Switch
                        label="PDP"
                        ariaLabel={`Show ${attr.name} on product pages`}
                        checked={attr.showOnPdp}
                        onChange={(v) => setLibraryVisibility(attr.id, 'pdp', v)}
                      />
                      <Switch
                        label="Checkout"
                        ariaLabel={`Show ${attr.name} at checkout`}
                        checked={attr.showOnCheckout}
                        onChange={(v) => setLibraryVisibility(attr.id, 'checkout', v)}
                      />
                      <Switch
                        label="Admin"
                        ariaLabel={`Show ${attr.name} in the admin workspace`}
                        checked={attr.showOnAdmin}
                        onChange={(v) => setLibraryVisibility(attr.id, 'admin', v)}
                      />
                    </div>
                    <span className="text-[11px] text-secondary">
                      Applies to every product using {attr.name}; at least one surface stays on.
                    </span>
                  </div>
                  <div className="flex flex-col gap-[8px] pt-[10px] border-t border-subtle">
                    <span className="text-[12px] font-semibold text-secondary">
                      PDP showcase
                    </span>
                    <div className="flex items-center gap-[10px] flex-wrap">
                      <div style={{ width: 170, flex: '0 1 170px' }}>
                        <DropdownMenu
                          ariaLabel={`${attr.name} PDP showcase`}
                          trigger={
                            <span
                              role="button"
                              tabIndex={0}
                              aria-label={`${attr.name} PDP showcase, currently ${attributeDisplayLabel(attr.displayType)}`}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') e.currentTarget.click();
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                                width: '100%',
                                height: 36,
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
                              <span>{attributeDisplayLabel(attr.displayType)}</span>
                              <ChevronDown size={14} color="var(--tuw-text-secondary, #5D6772)" />
                            </span>
                          }
                          items={ATTRIBUTE_DISPLAY_OPTIONS.map((option) => ({ ...option }))}
                          selectedValue={attr.displayType}
                          onSelect={(v) => setLibraryDisplayType(attr.id, v as AttributeDisplayType)}
                        />
                      </div>
                      <span style={{ fontSize: 11, color: 'var(--tuw-text-secondary, #5D6772)', flex: '1 1 150px' }}>
                        Applies to every product using {attr.name}.
                        {attr.displayType === 'swatch' ? ' Swatch colors are still set per product.' : ''}
                      </span>
                    </div>
                  </div>
                  {attr.values.length > 0 ? (
                    <div className="flex flex-wrap gap-[6px]">
                      {attr.values.map((val) => (
                        <span key={val} className="inline-flex items-center gap-[2px]">
                          <ValuePreview attr={attr} value={val} />
                          <button
                            type="button"
                            aria-label={`Remove ${val} from ${attr.name}`}
                            onClick={() => removeLibraryValue(attr.id, val)}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--tuw-text-secondary, #5D6772)', padding: 2, display: 'inline-flex' }}
                          >
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[13px] text-secondary">
                      No values yet — add the first one below.
                    </div>
                  )}
                  <div className="flex gap-[8px]">
                    <div className="flex-1">
                      <Input
                        aria-label={`Add ${attr.name} value`}
                        placeholder={`Add value…`}
                        value={valueDrafts[attr.id] ?? ''}
                        onChange={(e) => setValueDrafts((prev) => ({ ...prev, [attr.id]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void addLibraryValue(attr.id, valueDrafts[attr.id] ?? '').then((ok) => { if (ok) setValueDrafts((prev) => ({ ...prev, [attr.id]: '' })); });
                          }
                        }}
                      />
                    </div>
                    <Button
                      variant="secondary"
                      size="md"
                      type="button"
                      disabled={(valueDrafts[attr.id] ?? '').trim() === ''}
                      onClick={() => {
                        void addLibraryValue(attr.id, valueDrafts[attr.id] ?? '').then((ok) => { if (ok) setValueDrafts((prev) => ({ ...prev, [attr.id]: '' })); });
                      }}
                    >
                      Add
                    </Button>
                  </div>
                </SurfaceCard>
              ))}
            </div>
          )}
        </div>
      </ContentCard>
    </>
  );
}
