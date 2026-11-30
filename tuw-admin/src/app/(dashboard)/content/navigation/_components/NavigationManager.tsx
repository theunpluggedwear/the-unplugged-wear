'use client';

import { useEffect, useMemo, useState } from 'react';
import type { MenuItem } from '@tuw/heart/modules/content';
import {
  ArrowDown,
  ArrowUp,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Badge,
  Button,
  ContentCard,
  EmptyState,
  IconButton,
  Input,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TreeGuide,
} from '@/components/ui';
import { saveMenuAction } from '@/server/content-actions';
import {
  NAV_CAPS,
  findMenuProblems,
  getAtPath,
  moveWithinArray,
  patchAtPath,
  toRows,
  visibleRows,
  withTreeGuides,
  type MatrixRow,
  type Path,
} from '@/lib/navigation-matrix';

type Notice = { tone: 'success' | 'error'; text: string };

const KIND_LABEL: Record<MatrixRow['kind'], string> = {
  item: 'Menu item',
  column: 'Column',
  link: 'Link',
  feature: 'Feature tile',
  shopAll: 'Shop all',
};

const FIELD_TEXT: Record<MatrixRow['kind'], { name: string; link: string }> = {
  item: { name: 'Menu name', link: 'Menu link' },
  column: { name: 'Column heading', link: 'No link' },
  link: { name: 'Link text', link: 'Destination' },
  feature: { name: 'Feature title', link: 'Image link' },
  shopAll: { name: 'Shop-all text', link: 'Shop-all link' },
};

function childSummary(row: MatrixRow, items: MenuItem[]): string | null {
  if (row.kind === 'column') return `${row.capacity?.used ?? 0} links`;
  if (row.kind !== 'item') return null;
  const features = (getAtPath(items, [row.siblingIndex, 'features']) as unknown[] | undefined)?.length ?? 0;
  const shopAll = Boolean(getAtPath(items, [row.siblingIndex, 'shopAll']));
  return [`${row.capacity?.used ?? 0} cols`, `${features} tiles`, ...(shopAll ? ['shop all'] : [])].join(' · ');
}

function EditableField({
  id,
  value,
  onCommit,
  ariaLabel,
  max = 100,
  placeholder,
}: {
  id: string;
  value: string;
  onCommit: (value: string) => void;
  ariaLabel: string;
  max?: number;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { setDraft(value); setError(null); }, [value]);

  function commit() {
    const next = draft.trim();
    if (!next) { setError('This field is required.'); return; }
    if (next.length > max) { setError(`Use ${max} characters or fewer.`); return; }
    setError(null);
    onCommit(next);
  }

  return (
    <Input
      id={id}
      aria-label={ariaLabel}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') { event.preventDefault(); commit(); }
        if (event.key === 'Escape') {
          event.preventDefault();
          setDraft(value);
          setError(null);
          event.currentTarget.blur();
        }
      }}
      error={error ?? undefined}
      placeholder={placeholder}
      fullWidth
    />
  );
}

function CapacityBar({ used, max, noun }: { used: number; max: number; noun: string }) {
  const percent = max === 0 ? 0 : Math.min(100, Math.round((used / max) * 100));
  const colour = used >= max
    ? 'var(--tuw-text-error, #C91818)'
    : percent >= 80
      ? 'var(--tuw-text-warning, #856300)'
      : 'var(--tuw-action-primary, #7539FF)';
  return (
    <div className="min-w-[96px]">
      <div className="text-[12px] text-secondary whitespace-nowrap">
        {used} / {max} {noun}
      </div>
      <div
        role="progressbar"
        aria-label={`${noun} used`}
        aria-valuenow={used}
        aria-valuemin={0}
        aria-valuemax={max}
        className="h-[6px] mt-[4px] rounded-[3px] bg-canvas overflow-hidden"
      >
        <div style={{ width: `${percent}%`, height: '100%', background: colour }} />
      </div>
    </div>
  );
}

export default function NavigationManager({ items: initial }: { items: MenuItem[] }) {
  const [items, setItems] = useState<MenuItem[]>(initial);
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  const caps = NAV_CAPS;
  const rows = useMemo(() => toRows(items), [items]);
  const result = useMemo(() => visibleRows(rows, query, collapsed), [rows, query, collapsed]);
  const guided = useMemo(() => withTreeGuides(result.rows), [result.rows]);
  const isSearching = Boolean(query.trim());

  function markDirty() {
    setDirty(true);
    setConfirmId(null);
  }

  function updateAt(path: Path, update: (current: unknown) => unknown) {
    setItems((current) => patchAtPath(current, path, update) as MenuItem[]);
    markDirty();
  }

  function editField(row: MatrixRow, field: 'label' | 'href', value: string) {
    if (row.kind === 'link' || row.kind === 'item' || row.kind === 'shopAll') {
      updateAt(row.path, (current) => ({ ...(current as object), [field]: value }));
    } else if (field === 'label') {
      updateAt(row.path, (current) => ({ ...(current as object), title: value }));
    } else {
      updateAt(row.path, (current) => ({ ...(current as object), href: value }));
    }
  }

  function addItem() {
    setItems((current) => [...current, { label: '', href: '', columns: [], features: [] }]);
    markDirty();
  }

  function addColumn(itemIndex: number) {
    updateAt([itemIndex, 'columns'], (current) => [
      ...((current as { title: string; links: unknown[] }[] | undefined) ?? []),
      { title: '', links: [] },
    ]);
  }

  function addLink(itemIndex: number, columnIndex: number) {
    updateAt([itemIndex, 'columns', columnIndex, 'links'], (current) => [
      ...((current as unknown[] | undefined) ?? []),
      { label: '', href: '' },
    ]);
  }

  function addFeature(itemIndex: number) {
    updateAt([itemIndex, 'features'], (current) => [
      ...((current as unknown[] | undefined) ?? []),
      { title: '', href: '' },
    ]);
  }

  function addShopAll(itemIndex: number) {
    updateAt([itemIndex], (current) => ({ ...(current as object), shopAll: { label: '', href: '' } }));
  }

  function move(row: MatrixRow, direction: -1 | 1) {
    updateAt(row.arrayPath, (current) =>
      moveWithinArray((current as unknown[] | undefined) ?? [], row.siblingIndex, direction));
  }

  function remove(row: MatrixRow) {
    if (row.kind === 'shopAll') {
      updateAt([Number(row.path[0])], (current) => {
        const next = { ...(current as Record<string, unknown>) };
        delete next.shopAll;
        return next;
      });
      return;
    }
    updateAt(row.arrayPath, (current) =>
      ((current as unknown[] | undefined) ?? []).filter((_, index) => index !== row.siblingIndex));
  }

  async function save() {
    const problems = findMenuProblems(items);
    if (problems.length) {
      const shown = problems.slice(0, 3).join(' · ');
      const rest = problems.length > 3 ? ` (+${problems.length - 3} more)` : '';
      setNotice({ tone: 'error', text: `Fix before saving: ${shown}${rest}` });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const saved = await saveMenuAction({ items });
      if (!saved.ok) {
        setNotice({ tone: 'error', text: saved.error.message });
        return;
      }
      const refreshNote = saved.data.storefront.ok
        ? ''
        : ` Storefront refresh failed: ${saved.data.storefront.reason}`;
      setNotice({
        tone: saved.data.storefront.ok ? 'success' : 'error',
        text: 'Menu saved. The storefront shows it after the cache refresh.' + refreshNote,
      });
      setDirty(false);
    } finally {
      setBusy(false);
    }
  }

  function renderActions(row: MatrixRow) {
    if (confirmId === row.id) {
      return (
        <div className="flex gap-[4px] items-center">
          <Button variant="danger" size="sm" onClick={() => remove(row)}>Confirm remove</Button>
          <IconButton label="Cancel remove" icon={<X size={14} />} size="sm" onClick={() => setConfirmId(null)} />
        </div>
      );
    }
    const canMove = row.kind !== 'shopAll';
    const chipStyle: React.CSSProperties = { whiteSpace: 'nowrap' };
    const chips = (
      <>
        {row.kind === 'item' && row.capacity && row.capacity.used < caps.columns ? (
          <Button variant="outline" size="sm" style={chipStyle} icon={<Plus size={14} />} onClick={() => addColumn(row.siblingIndex)}>
            Column
          </Button>
        ) : null}
        {row.kind === 'column' && row.capacity && row.capacity.used < caps.links ? (
          <Button variant="outline" size="sm" style={chipStyle} icon={<Plus size={14} />} onClick={() => addLink(Number(row.path[0]), row.siblingIndex)}>
            Link
          </Button>
        ) : null}
        {row.kind === 'item' && (getAtPath(items, [row.siblingIndex, 'features']) as unknown[] | undefined)?.length !== caps.features ? (
          <Button variant="outline" size="sm" style={chipStyle} icon={<Plus size={14} />} onClick={() => addFeature(row.siblingIndex)}>
            Feature
          </Button>
        ) : null}
        {row.kind === 'item' && !getAtPath(items, [row.siblingIndex, 'shopAll']) ? (
          <Button variant="outline" size="sm" style={chipStyle} icon={<Plus size={14} />} onClick={() => addShopAll(row.siblingIndex)}>
            Shop all
          </Button>
        ) : null}
      </>
    );
    const hasChips = row.kind === 'item' || row.kind === 'column';
    return (
      <div className="flex flex-col gap-[6px] items-start">
        {hasChips ? (
          <div style={{ display: 'flex', flexWrap: 'nowrap', gap: 6, alignItems: 'center', minWidth: 0 }}>{chips}</div>
        ) : null}
        <div style={{ display: 'flex', flexWrap: 'nowrap', gap: 4, alignItems: 'center' }}>
          {canMove ? (
            <IconButton label={`Move ${KIND_LABEL[row.kind].toLowerCase()} up`} tooltip="Move up" icon={<ArrowUp size={14} />} size="sm" disabled={row.siblingIndex === 0} onClick={() => move(row, -1)} />
          ) : null}
          {canMove ? (
            <IconButton label={`Move ${KIND_LABEL[row.kind].toLowerCase()} down`} tooltip="Move down" icon={<ArrowDown size={14} />} size="sm" disabled={row.siblingIndex === row.siblingCount - 1} onClick={() => move(row, 1)} />
          ) : null}
          <IconButton label={`Remove ${KIND_LABEL[row.kind].toLowerCase()} ${row.label || ''}`.trim()} tooltip="Remove" icon={<Trash2 size={14} />} variant="danger" size="sm" onClick={() => setConfirmId(row.id)} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Navigation"
        subtitle={`One menu for the phone drawer and the desktop header. Saved to the CMS — ${dirty ? 'unsaved changes' : 'up to date'}.`}
        actions={
          <Button variant="primary" size="md" disabled={busy} onClick={() => void save()}>
            {busy ? 'Saving…' : 'Save navigation'}
          </Button>
        }
      />

      {notice ? (
        <p
          role={notice.tone === 'error' ? 'alert' : 'status'}
          style={{ fontSize: 13, color: notice.tone === 'error' ? 'var(--tuw-text-error, #C91818)' : 'var(--tuw-text-success, #187343)' }}
        >
          {notice.text}
        </p>
      ) : null}

      <ContentCard>
        <div className="flex flex-wrap gap-[12px] items-center mb-[16px]">
          <div style={{ flex: '1 1 300px' }}>
            <Input
              id="nav-search"
              aria-label="Search navigation"
              placeholder="Search labels, links and all levels…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              iconPrefix={<Search size={16} />}
              fullWidth
            />
          </div>
          <Badge variant="neutral" size="md">{items.length} / {caps.items} items</Badge>
          <span className="text-[12px] text-secondary">
            {isSearching ? `${result.matches} matches · ancestors kept` : `${rows.length} rows`}
          </span>
          <Button variant="ghost" size="sm" disabled={isSearching} onClick={() => setCollapsed(new Set(rows.filter((row) => row.hasChildren).map((row) => row.id)))}>
            Collapse all
          </Button>
          <Button variant="ghost" size="sm" disabled={isSearching} onClick={() => setCollapsed(new Set())}>
            Expand all
          </Button>
        </div>

        {items.length === 0 ? (
          <EmptyState
            title="No menu items"
            description="Add items to build the menu shown in the phone drawer and the desktop header."
          />
        ) : (
          <div style={{ overflowX: 'auto' }}>
          <Table style={{ borderCollapse: 'separate', borderSpacing: '0 8px', minWidth: 1200, width: '100%' }}>
            <TableHeader style={{ background: 'transparent', borderBottom: 'none' }}>
              <TableRow hoverable={false}>
                <TableHead style={{ width: '38%', background: 'var(--tuw-bg-selected, #F8F5FF)', borderTopLeftRadius: 'var(--radius-nav, 10px)', borderBottomLeftRadius: 'var(--radius-nav, 10px)' }}>Node</TableHead>
                <TableHead style={{ width: '26%', background: 'var(--tuw-bg-selected, #F8F5FF)' }}>Destination</TableHead>
                <TableHead style={{ width: '13%', background: 'var(--tuw-bg-selected, #F8F5FF)' }}>Capacity</TableHead>
                <TableHead style={{ width: '23%', background: 'var(--tuw-bg-selected, #F8F5FF)', borderTopRightRadius: 'var(--radius-nav, 10px)', borderBottomRightRadius: 'var(--radius-nav, 10px)' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {guided.map((row) => {
                const summary = childSummary(row, items);
                return (
                  <TableRow key={row.id} className="tuw-nav-matrix-row">
                    <TableCell style={{ position: 'relative', padding: '10px 12px 10px 16px', borderTopLeftRadius: 'var(--radius-nav, 10px)', borderBottomLeftRadius: 'var(--radius-nav, 10px)' }}>
                      <div className="flex items-center gap-[8px] min-w-0">
                        <div className="flex items-center gap-[8px] shrink-0">
                        <TreeGuide
                          depth={row.depth}
                          ancestorHasNextSibling={row.ancestorHasNextSibling}
                          hasChildren={row.hasChildren}
                          hasVisibleChildren={result.rows.some((candidate) => candidate.parentId === row.id)}
                          expanded={!collapsed.has(row.id)}
                          label={row.label || KIND_LABEL[row.kind]}
                          onToggle={() => setCollapsed((current) => {
                            const next = new Set(current);
                            if (next.has(row.id)) next.delete(row.id);
                            else next.add(row.id);
                            return next;
                          })}
                        />
                        <Badge variant={row.kind === 'item' ? 'info' : 'neutral'} size="sm">
                          {KIND_LABEL[row.kind]}
                        </Badge>
                        {summary ? <Badge variant="neutral" size="sm">{summary}</Badge> : null}
                        </div>
                        <div style={{ marginLeft: 'auto', flex: '0 1 240px', minWidth: 140 }}>
                          <EditableField
                            id={`menu-${row.id}-label`}
                            value={row.label}
                            onCommit={(value) => editField(row, 'label', value)}
                            ariaLabel={FIELD_TEXT[row.kind].name}
                            max={row.kind === 'feature' ? 200 : 100}
                            placeholder={row.kind === 'feature' ? 'Feature title' : row.kind === 'column' ? 'Column heading' : row.kind === 'shopAll' ? 'Shop all text' : 'Menu name'}
                          />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell style={{ padding: '8px 12px' }}>
                      {row.kind === 'column' ? (
                        <span className="text-[14px] text-secondary">—</span>
                      ) : (
                        <EditableField
                          id={`menu-${row.id}-href`}
                          value={row.href}
                          onCommit={(value) => editField(row, 'href', value)}
                          ariaLabel={FIELD_TEXT[row.kind].link}
                          max={500}
                          placeholder="e.g. /shop"
                        />
                      )}
                    </TableCell>
                    <TableCell style={{ padding: '8px 12px' }}>
                      {row.capacity ? (
                        <CapacityBar used={row.capacity.used} max={row.capacity.max} noun={row.capacity.noun} />
                      ) : (
                        <span className="text-secondary">—</span>
                      )}
                    </TableCell>
                    <TableCell style={{ padding: '10px 12px', borderTopRightRadius: 'var(--radius-nav, 10px)', borderBottomRightRadius: 'var(--radius-nav, 10px)' }}>
                      {renderActions(row)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          </div>
        )}

        <div className="mt-[16px]">
          <Button variant="secondary" size="md" disabled={items.length >= caps.items} onClick={addItem}>
            <Plus size={15} /> Add menu item
          </Button>
          {items.length >= caps.items ? (
            <span className="ml-[10px] text-[12px] text-secondary">
              Limit of {caps.items} items reached
            </span>
          ) : null}
        </div>
      </ContentCard>
    </div>
  );
}
