'use client';

import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

export interface ComboboxProps {
  id?: string;
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  placeholder?: string;
  /** Accept a typed value that isn't in the list (e.g. a small town). */
  allowCustom?: boolean;
  error?: string;
  required?: boolean;
  /** Extra classes for the text field, so it matches the surrounding form. */
  inputClassName?: string;
  /** Shown under the list when nothing matches. */
  emptyText?: string;
  /** Override the label style to match the surrounding form. */
  labelClassName?: string;
}

/**
 * Searchable dropdown (WAI-ARIA combobox with a listbox popup). Type to filter,
 * ↑/↓ to move, Enter to pick, Escape to close. With `allowCustom`, whatever is
 * typed is kept on blur; without it, the field returns to the last valid pick.
 */
export default function Combobox({
  id,
  label,
  value,
  options,
  onChange,
  placeholder,
  allowCustom = false,
  error,
  required,
  inputClassName = '',
  emptyText = 'No matches',
  labelClassName = 'text-xs font-medium text-store-charcoal',
}: ComboboxProps) {
  const autoId = useId();
  const inputId = id ?? `cb-${autoId}`;
  const listId = `${inputId}-list`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  // The list is portalled to <body> with fixed positioning, so a scrolling
  // parent (a modal, a card with overflow) can never clip it. It sits under
  // the field, or above it when there isn't room below.
  const [place, setPlace] = useState<{ left: number; width: number; top?: number; bottom?: number; maxHeight: number } | null>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const r = fieldRef.current?.getBoundingClientRect();
      if (!r) return;
      const below = window.innerHeight - r.bottom - 8;
      const above = r.top - 8;
      const flip = below < 200 && above > below;
      const maxHeight = Math.max(120, Math.min(256, flip ? above : below));
      setPlace(flip ? { left: r.left, width: r.width, bottom: window.innerHeight - r.top + 4, maxHeight } : { left: r.left, width: r.width, top: r.bottom + 4, maxHeight });
    };
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [open]);

  // Keep the text in step when the value changes from outside (saved address,
  // another field clearing this one).
  useEffect(() => setQuery(value), [value]);

  // Latest values for the delayed blur commit, so it never acts on a stale
  // render (e.g. overwriting a value another field just cleared).
  const latest = useRef({ query, value });
  latest.current = { query, value };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || q === value.toLowerCase()) return options;
    const starts = options.filter((o) => o.toLowerCase().startsWith(q));
    const contains = options.filter((o) => !o.toLowerCase().startsWith(q) && o.toLowerCase().includes(q));
    return [...starts, ...contains];
  }, [options, query, value]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const pick = (option: string) => {
    onChange(option);
    setQuery(option);
    setOpen(false);
  };

  const commitTyped = () => {
    const typed = latest.current.query.trim();
    if (typed === latest.current.value) {
      setOpen(false);
      return;
    }
    const exact = options.find((o) => o.toLowerCase() === typed.toLowerCase());
    if (exact) pick(exact);
    else if (allowCustom) {
      onChange(typed);
      setOpen(false);
    } else {
      setQuery(latest.current.value);
      setOpen(false);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) setOpen(true);
      setActive((i) => Math.min(i + 1, Math.max(0, filtered.length - 1)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter') {
      if (open) {
        event.preventDefault();
        if (filtered[active]) pick(filtered[active]!);
        else commitTyped();
      }
    } else if (event.key === 'Escape') {
      if (open) {
        event.preventDefault();
        setQuery(value);
        setOpen(false);
      }
    }
  };

  const activeId = open && filtered[active] ? `${listId}-${active}` : undefined;

  return (
    <div className="relative">
      <label htmlFor={inputId} className={`block mb-1.5 ${labelClassName}`}>
        {label}
      </label>
      <div ref={fieldRef} className="relative">
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          autoComplete="off"
          required={required}
          value={query}
          placeholder={placeholder}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={() => window.setTimeout(commitTyped, 120)}
          onKeyDown={onKeyDown}
          className={`w-full pr-10 ${inputClassName}`}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Show ${label.toLowerCase()} options`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setOpen((o) => !o);
            document.getElementById(inputId)?.focus();
          }}
          className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-store-text-secondary hover:text-store-charcoal cursor-pointer"
        >
          <ChevronDown size={16} aria-hidden="true" className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {open && place && createPortal(
        <ul
          id={listId}
          ref={listRef}
          role="listbox"
          aria-label={label}
          style={{ position: 'fixed', left: place.left, width: place.width, top: place.top, bottom: place.bottom, maxHeight: place.maxHeight }}
          className="z-[70] overflow-y-auto rounded-xl border border-store-card-border bg-store-surface shadow-lg py-1"
        >
          {filtered.length === 0 ? (
            <li className="px-4 py-2.5 text-sm text-store-text-secondary">
              {allowCustom && query.trim() ? `Use “${query.trim()}”` : emptyText}
            </li>
          ) : (
            filtered.map((option, index) => {
              const selected = option === value;
              return (
                <li
                  key={option}
                  id={`${listId}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={selected}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(option)}
                  onMouseEnter={() => setActive(index)}
                  className={`px-4 py-2.5 text-sm flex items-center justify-between gap-3 cursor-pointer ${
                    index === active ? 'bg-store-cream text-store-charcoal' : 'text-store-text-primary'
                  }`}
                >
                  <span>{option}</span>
                  {selected && <Check size={14} aria-hidden="true" className="text-store-charcoal" />}
                </li>
              );
            })
          )}
        </ul>,
        document.body
      )}

      {error && (
        <p id={`${inputId}-error`} className="text-xs text-store-terracotta mt-1">
          {error}
        </p>
      )}
    </div>
  );
}
