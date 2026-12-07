'use client';

import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { usePopoverAnimation } from '@/hooks/usePopoverAnimation';
import Checkbox from './Checkbox';

export interface SearchableSelectOption {
  value: string;
  label: string;
  description?: string | undefined;
  meta?: string | undefined;
  keywords?: string | undefined;
  disabled?: boolean | undefined;
}

interface CommonProps {
  options: SearchableSelectOption[];
  label?: string | undefined;
  helperText?: string | undefined;
  error?: string | undefined;
  required?: boolean | undefined;
  placeholder?: string | undefined;
  searchPlaceholder?: string | undefined;
  emptyText?: string | undefined;
  searchable?: boolean | undefined;
  disabled?: boolean | undefined;
  fullWidth?: boolean | undefined;
  ariaLabel?: string | undefined;
  maxListHeight?: number | undefined;
}

interface CoreProps extends CommonProps {
  multiple: boolean;
  selected: string[];
  onSelectedChange: (next: string[]) => void;
}

const TEXT_PRIMARY = 'var(--tuw-text-primary, #262626)';
const TEXT_SECONDARY = 'var(--tuw-text-secondary, #5D6772)';

const labelStyle: React.CSSProperties = {
  fontSize: 'var(--tuw-field-label-size, 14px)',
  fontWeight: 'var(--tuw-field-label-weight, 500)',
  color: TEXT_PRIMARY,
  fontFamily: 'var(--font-main)',
};

const hintStyle: React.CSSProperties = { fontSize: 12, color: TEXT_SECONDARY, fontFamily: 'var(--font-main)', marginTop: 2 };
const errorStyle: React.CSSProperties = { ...hintStyle, fontWeight: 500, color: 'var(--tuw-text-error, #C91818)' };

const ellipsis: React.CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
const secondaryText: React.CSSProperties = { fontSize: 12, color: TEXT_SECONDARY };

const chipStyle: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', gap: 4, maxWidth: '100%', padding: '2px 3px 2px 8px', borderRadius: 999,
  border: '1px solid var(--tuw-border-subtle, #E5E7EB)', backgroundColor: 'var(--tuw-bg-canvas, #F7F8F9)',
  fontSize: 12, fontWeight: 500, color: TEXT_PRIMARY,
};

const chipRemoveStyle: React.CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 16, height: 16, padding: 0,
  border: 'none', borderRadius: '50%', backgroundColor: 'transparent', color: TEXT_SECONDARY, cursor: 'pointer',
};

const moreChipStyle: React.CSSProperties = {
  padding: '2px 8px', borderRadius: 999, backgroundColor: 'var(--tuw-bg-surface-subtle, #F1F3F5)',
  fontSize: 12, fontWeight: 600, color: TEXT_SECONDARY,
};

const footerStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '8px 12px',
  borderTop: '1px solid var(--tuw-border-subtle, #E5E7EB)', flexShrink: 0,
};

const footerClearStyle: React.CSSProperties = {
  padding: 0, border: 'none', background: 'transparent', fontSize: 12, fontWeight: 600,
  fontFamily: 'var(--font-main)', color: 'var(--tuw-action-primary, #7539FF)', cursor: 'pointer',
};

const backdropStyle: React.CSSProperties = { position: 'fixed', inset: 0, zIndex: 40, cursor: 'default' };

const popoverShellStyle: React.CSSProperties = {
  zIndex: 50, maxHeight: 'min(420px, calc(100vh - 32px))', display: 'flex', flexDirection: 'column',
  borderRadius: 'var(--tuw-radius-card, 12px)', border: '1px solid var(--tuw-border-subtle, #E5E7EB)',
  backgroundColor: 'var(--tuw-bg-surface, #FFFFFF)',
  boxShadow: '0 12px 32px rgba(23, 28, 51, 0.16), 0 2px 6px rgba(23, 28, 51, 0.08)',
  overflow: 'hidden', willChange: 'opacity, transform', transform: 'translateZ(0)',
};

const optionTextStyle: React.CSSProperties = { fontSize: 13, fontWeight: 500, color: TEXT_PRIMARY, ...ellipsis };
const optionDescriptionStyle: React.CSSProperties = { ...secondaryText, ...ellipsis };

function popoverAnimation(phase: string, opensUp: boolean): string {
  if (phase === 'closing') return opensUp ? 'popoverOutUp 0.15s ease-in both' : 'popoverOut 0.15s ease-in both';
  return opensUp ? 'popoverInUp 0.18s ease-out both' : 'popoverIn 0.18s ease-out both';
}

function triggerBorder(error?: string, focused?: boolean, open?: boolean): string {
  if (error) return '1px solid var(--tuw-text-error, #C91818)';
  return focused || open ? '1px solid var(--tuw-action-primary, #7539FF)' : '1px solid var(--tuw-border-control, #D1D5DB)';
}

function focusRing(error?: string, focused?: boolean, open?: boolean): string {
  if (error) return '0 0 0 3px rgba(201, 24, 24, 0.12)';
  return focused || open ? '0 0 0 3px rgba(117, 57, 255, 0.12)' : 'none';
}

function placeholderFor(open: boolean, searchable: boolean, hasSelection: boolean, placeholder: string, searchPlaceholder: string): string {
  if (open) return searchable ? searchPlaceholder : placeholder;
  return hasSelection ? '' : placeholder;
}

function inputValueFor(multiple: boolean, open: boolean, searchable: boolean, query: string, selectedLabel: string): string {
  if (multiple) return query;
  return open && searchable ? query : selectedLabel;
}

function inputColorFor(multiple: boolean, selectedCount: number, hasSelectedOption: boolean, query: string): string {
  const hasValue = multiple ? selectedCount > 0 : hasSelectedOption;
  return hasValue || query ? TEXT_PRIMARY : 'var(--tuw-text-tertiary, #9CA3AF)';
}

function optionBackground(selected: boolean, active: boolean): string {
  if (selected) return 'var(--tuw-bg-selected, #F8F5FF)';
  return active ? 'var(--tuw-bg-canvas, #F7F8F9)' : 'transparent';
}

function popoverStyleFor(
  anchor: { top: number; bottom: number; left: number; width: number; vw: number; vh: number } | null,
  phase: string,
  estimatedHeight: number
): React.CSSProperties {
  if (!anchor) return { position: 'fixed', visibility: 'hidden' };
  const opensUp = anchor.vh - anchor.bottom < estimatedHeight && anchor.top > anchor.vh - anchor.bottom;
  const width = Math.max(220, Math.min(anchor.width, anchor.vw - 16));
  return {
    ...popoverShellStyle,
    position: 'fixed',
    ...(opensUp ? { bottom: Math.max(8, anchor.vh - anchor.top + 6) } : { top: anchor.bottom + 6 }),
    left: Math.max(8, Math.min(anchor.left, anchor.vw - width - 8)),
    width,
    animation: popoverAnimation(phase, opensUp),
  };
}

function SearchableSelectCore({
  options, selected, onSelectedChange, multiple, label, helperText, error, required = false,
  placeholder = 'Select…', searchPlaceholder = 'Search…', emptyText = 'No matches found.',
  searchable = false, disabled = false, fullWidth = true, ariaLabel, maxListHeight = 280,
}: CoreProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [queryDirty, setQueryDirty] = useState(false);
  const deferredQuery = useDeferredValue(query);
  const [activeIndex, setActiveIndex] = useState(0);
  const [focused, setFocused] = useState(false);
  const [anchor, setAnchor] = useState<{ top: number; bottom: number; left: number; width: number; vw: number; vh: number } | null>(null);

  const triggerRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const selectAllOnOpen = useRef(false);
  const skipRefocus = useRef(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const lastQuery = useRef('');
  const generatedId = React.useId();
  const fieldId = `${generatedId}-field`;
  const messageId = `${generatedId}-message`;
  const listId = `${generatedId}-listbox`;
  const message = error || helperText;

  const anim = usePopoverAnimation(open, () => {
    setQuery('');
    setQueryDirty(false);
    if (!skipRefocus.current) fieldRef.current?.focus();
    skipRefocus.current = false;
  });

  const selectedOptions = useMemo(
    () => selected.map((id) => options.find((option) => option.value === id)).filter((option): option is SearchableSelectOption => Boolean(option)),
    [selected, options]
  );

  const filtered = useMemo(() => {
    const q = (queryDirty ? deferredQuery : '').trim().toLowerCase();
    if (!q) return options;
    return options.filter((option) =>
      [option.label, option.description, option.meta, option.keywords].filter(Boolean).join(' ').toLowerCase().includes(q)
    );
  }, [options, deferredQuery, queryDirty]);

  useEffect(() => {
    const q = queryDirty ? deferredQuery : '';
    setActiveIndex((index) => (q !== lastQuery.current ? 0 : Math.min(Math.max(0, index), Math.max(0, filtered.length - 1))));
    lastQuery.current = q;
  }, [queryDirty, deferredQuery, filtered.length]);

  const selectedKey = selected.join('\u0000');
  useEffect(() => {
    if (!open || !searchable || multiple) return;
    setQuery(selectedOptions[0]?.label ?? '');
    setQueryDirty(false);
  }, [selectedKey]);

  useEffect(() => {
    if (!anim.visible) return;
    const handleScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && popoverRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleResize = () => setOpen(false);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [anim.visible]);

  useEffect(() => {
    if (!anim.visible) return;
    const frame = requestAnimationFrame(() => {
      const field = fieldRef.current;
      if (!field) return;
      field.focus();
      if (selectAllOnOpen.current && field.value) field.select();
      selectAllOnOpen.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [anim.visible]);

  useEffect(() => {
    if (!anim.visible) return;
    optionRefs.current.length = filtered.length;
    optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, anim.visible, filtered.length]);

  const isSelected = (value: string) => selected.includes(value);

  const openPopover = useCallback(() => {
    if (disabled || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    setAnchor({ top: rect.top, bottom: rect.bottom, left: rect.left, width: rect.width, vw: window.innerWidth, vh: window.innerHeight });
    const seed = !multiple && searchable ? selectedOptions[0]?.label ?? '' : '';
    selectAllOnOpen.current = seed !== '';
    setQuery(seed);
    setQueryDirty(false);
    const firstSelected = selected[0];
    const index = firstSelected ? options.findIndex((option) => option.value === firstSelected) : 0;
    setActiveIndex(Math.max(0, index));
    setOpen(true);
  }, [disabled, multiple, options, searchable, selected, selectedOptions]);

  const close = useCallback(() => setOpen(false), []);

  const toggleValue = useCallback(
    (option: SearchableSelectOption) => {
      if (option.disabled) return;
      if (multiple) {
        onSelectedChange(isSelected(option.value) ? selected.filter((value) => value !== option.value) : [...selected, option.value]);
      } else {
        onSelectedChange([option.value]);
        setOpen(false);
      }
    },
    [multiple, onSelectedChange, selected]
  );

  const handleClosedKey = (event: React.KeyboardEvent<HTMLElement>) => {
    const printable = event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;
    if (searchable && printable) {
      event.preventDefault();
      openPopover();
      selectAllOnOpen.current = false;
      if (event.key !== ' ') {
        setQuery(event.key);
        setQueryDirty(true);
      }
      return;
    }
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      openPopover();
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      if (!open) return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      return;
    }
    if (!open) {
      handleClosedKey(event);
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setActiveIndex((index) => Math.min(Math.max(0, filtered.length - 1), index + 1));
        break;
      case 'ArrowUp':
        event.preventDefault();
        setActiveIndex((index) => Math.max(0, index - 1));
        break;
      case 'Home':
        event.preventDefault();
        setActiveIndex(0);
        break;
      case 'End':
        event.preventDefault();
        setActiveIndex(Math.max(0, filtered.length - 1));
        break;
      case 'Enter': {
        event.preventDefault();
        const option = filtered[activeIndex];
        if (option) toggleValue(option);
        break;
      }
      case 'Backspace':
        if (multiple && query === '' && selected.length > 0) {
          event.preventDefault();
          onSelectedChange(selected.slice(0, -1));
        }
        break;
      case 'Tab':
        skipRefocus.current = true;
        setOpen(false);
        break;
      default:
        break;
    }
  };

  const estimatedHeight = maxListHeight + (multiple && selected.length > 0 ? 40 : 0) + 18;
  const popoverStyle = popoverStyleFor(anchor, anim.phase, estimatedHeight);
  const displayChips = multiple ? selectedOptions.slice(0, 3) : [];
  const hiddenChipCount = multiple ? Math.max(0, selectedOptions.length - displayChips.length) : 0;
  const selectedLabel = selectedOptions[0]?.label ?? '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: fullWidth ? '100%' : 'auto', minWidth: 0 }}>
      {label ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, minHeight: 'var(--tuw-field-label-row-height, 0px)' }}>
          <label htmlFor={fieldId} style={labelStyle}>
            {label}
            {required ? (
              <span aria-hidden="true" style={{ marginLeft: 4, color: TEXT_SECONDARY, fontWeight: 'var(--tuw-field-label-weight, 500)' }}>*</span>
            ) : null}
          </label>
        </div>
      ) : null}

      <div
        ref={triggerRef}
        aria-disabled={disabled || undefined}
        onClick={() => {
          if (disabled) return;
          if (!open) openPopover();
          else if (!searchable) close();
        }}
        onFocus={() => setFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
        }}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 44,
          backgroundColor: disabled ? 'var(--tuw-bg-canvas, #F7F8F9)' : 'var(--tuw-bg-surface, #FFFFFF)',
          border: triggerBorder(error, focused, open),
          borderRadius: 'var(--tuw-radius-control, 8px)',
          padding: multiple ? '6px 10px 6px 12px' : '0 14px',
          boxShadow: focusRing(error, focused, open),
          transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
          boxSizing: 'border-box', cursor: disabled ? 'not-allowed' : 'pointer', outline: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: multiple ? 'wrap' : 'nowrap', gap: 6, minWidth: 0, flex: 1, padding: multiple ? '3px 0' : 0 }}>
          {multiple && selectedOptions.length > 0 ? (
            <>
              {displayChips.map((option) => (
                <span key={option.value} style={chipStyle}>
                  <span style={ellipsis}>{option.label}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${option.label}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelectedChange(selected.filter((value) => value !== option.value));
                    }}
                    style={chipRemoveStyle}
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
              {hiddenChipCount > 0 && <span style={moreChipStyle}>+{hiddenChipCount} more</span>}
            </>
          ) : null}

          <input
            id={fieldId}
            ref={fieldRef}
            value={inputValueFor(multiple, open, searchable, query, selectedLabel)}
            onChange={(event) => {
              if (!searchable) return;
              setQuery(event.target.value);
              setQueryDirty(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={placeholderFor(open, searchable, selected.length > 0, placeholder, searchPlaceholder)}
            readOnly={!searchable}
            disabled={disabled}
            role="combobox"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete={searchable ? 'list' : undefined}
            aria-label={ariaLabel || label || placeholder}
            aria-required={required || undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={message ? messageId : undefined}
            aria-activedescendant={open && filtered[activeIndex] ? `${listId}-option-${activeIndex}` : undefined}
            autoComplete="off"
            spellCheck={false}
            style={{
              flex: 1, minWidth: multiple ? 90 : 0, height: multiple ? 24 : 42, padding: 0, border: 'none',
              outline: 'none', background: 'transparent', fontFamily: 'var(--font-main)', fontSize: 14,
              color: inputColorFor(multiple, selected.length, Boolean(selectedOptions[0]), query),
              textOverflow: 'ellipsis', cursor: disabled ? 'not-allowed' : searchable ? 'text' : 'pointer',
            }}
          />
        </div>

        <span
          onClick={(event) => {
            event.stopPropagation();
            if (disabled) return;
            if (open) close();
            else openPopover();
          }}
          style={{
            display: 'inline-flex', alignItems: 'center', color: TEXT_SECONDARY,
            transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s ease',
            flexShrink: 0, cursor: disabled ? 'not-allowed' : 'pointer',
          }}
        >
          <ChevronDown size={16} />
        </span>
      </div>

      {message ? <span id={messageId} style={error ? errorStyle : hintStyle}>{message}</span> : null}

      {anim.visible && (
        <>
          <div aria-hidden="true" onClick={close} style={backdropStyle} />
          <div ref={popoverRef} style={popoverStyle} onClick={(event) => event.stopPropagation()}>
            <div
              id={listId}
              role="listbox"
              aria-multiselectable={multiple || undefined}
              aria-label={ariaLabel || label || 'Options'}
              tabIndex={-1}
              style={{ maxHeight: maxListHeight, overflowY: 'auto', padding: 6, outline: 'none', flex: '1 1 auto' }}
            >
              {filtered.length === 0 ? (
                <div style={{ padding: '20px 12px', textAlign: 'center', fontSize: 13, color: TEXT_SECONDARY }}>{emptyText}</div>
              ) : (
                filtered.map((option, index) => {
                  const optionSelected = isSelected(option.value);
                  const active = index === activeIndex;
                  return (
                    <div
                      key={option.value}
                      ref={(element) => {
                        optionRefs.current[index] = element;
                      }}
                      id={`${listId}-option-${index}`}
                      role="option"
                      aria-selected={optionSelected}
                      aria-disabled={option.disabled || undefined}
                      onClick={() => toggleValue(option)}
                      onMouseEnter={() => setActiveIndex(index)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 8,
                        backgroundColor: optionBackground(optionSelected, active),
                        opacity: option.disabled ? 0.5 : 1,
                        cursor: option.disabled ? 'not-allowed' : 'pointer',
                        transition: 'background-color 0.1s ease', userSelect: 'none',
                      }}
                    >
                      {multiple && (
                        <Checkbox
                          bare
                          checked={optionSelected}
                          onChange={() => toggleValue(option)}
                          tabIndex={-1}
                          disabled={option.disabled}
                          aria-hidden="true"
                        />
                      )}

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0, flex: 1 }}>
                        <span style={{ ...optionTextStyle, fontWeight: optionSelected ? 600 : 500 }}>{option.label}</span>
                        {option.description && <span style={optionDescriptionStyle}>{option.description}</span>}
                      </div>

                      {option.meta && <span style={{ flexShrink: 0, ...secondaryText, fontVariantNumeric: 'tabular-nums' }}>{option.meta}</span>}

                      {!multiple && optionSelected && (
                        <span style={{ display: 'inline-flex', flexShrink: 0, color: 'var(--tuw-action-primary, #7539FF)' }}>
                          <Check size={16} strokeWidth={2.5} />
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {multiple && selected.length > 0 && (
              <div style={footerStyle}>
                <span style={secondaryText}>{selected.length} selected</span>
                <button type="button" onClick={() => onSelectedChange([])} style={footerClearStyle}>Clear</button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export interface SearchableSelectProps extends CommonProps {
  value: string;
  onChange: (value: string) => void;
}

export default function SearchableSelect({ value, onChange, ...props }: SearchableSelectProps) {
  return (
    <SearchableSelectCore
      {...props}
      multiple={false}
      selected={value ? [value] : []}
      onSelectedChange={(next) => onChange(next[0] ?? '')}
    />
  );
}

export interface SearchableMultiSelectProps extends CommonProps {
  value: string[];
  onChange: (value: string[]) => void;
}

export function SearchableMultiSelect({ value, onChange, ...props }: SearchableMultiSelectProps) {
  return <SearchableSelectCore {...props} multiple selected={value} onSelectedChange={onChange} />;
}
