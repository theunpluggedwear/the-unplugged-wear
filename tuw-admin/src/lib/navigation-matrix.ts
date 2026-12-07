export type NavKind = 'item' | 'column' | 'link' | 'feature' | 'shopAll';
export type Path = (number | string)[];

interface NavLinkShape {
  label: string;
  href: string;
  filter?: unknown;
}
interface NavColumnShape {
  title: string;
  links: NavLinkShape[];
}
interface NavFeatureShape {
  productSlug?: string | undefined;
  image?: string | undefined;
  imagePosition?: string | undefined;
  title?: string | undefined;
  caption?: string | undefined;
  href?: string | undefined;
}
interface NavItemShape {
  label: string;
  href: string;
  columns?: NavColumnShape[] | undefined;
  features?: NavFeatureShape[] | undefined;
  shopAll?: NavLinkShape | undefined;
}

export interface MatrixRow {
  id: string;
  path: Path;
  arrayPath: Path;
  siblingIndex: number;
  siblingCount: number;
  depth: number;
  kind: NavKind;
  label: string;
  href: string;
  meta?: string | undefined;
  capacity?: { used: number; max: number; noun: string };
  parentId: string | null;
  hasChildren: boolean;
  searchText: string;
}

export interface GuidedRow extends MatrixRow {
  ancestorHasNextSibling: boolean[];
  hasNextSibling: boolean;
}

export const NAV_CAPS = { items: 20, columns: 6, links: 30, features: 2 };

export function toRows(items: NavItemShape[]): MatrixRow[] {
  const caps = NAV_CAPS;
  const rows: MatrixRow[] = [];
  items.forEach((item, i) => {
    const columns = item.columns ?? [];
    const features = item.features ?? [];
    const itemId = String(i);
    const itemMeta = [
      features.length ? `${features.length}/${caps.features} feature tiles` : null,
      item.shopAll ? 'Shop-all link' : null,
    ].filter(Boolean).join(' · ');
    rows.push({
      id: itemId,
      path: [i],
      arrayPath: [],
      siblingIndex: i,
      siblingCount: items.length,
      depth: 0,
      kind: 'item',
      label: item.label,
      href: item.href,
      meta: itemMeta,
      capacity: { used: columns.length, max: caps.columns, noun: 'columns' },
      parentId: null,
      hasChildren: columns.length > 0 || features.length > 0 || Boolean(item.shopAll),
      searchText: [item.label, item.href, itemMeta].filter(Boolean).join(' ').toLowerCase(),
    });

    columns.forEach((column, c) => {
      const columnId = `${i}.c${c}`;
      rows.push({
        id: columnId,
        path: [i, 'columns', c],
        arrayPath: [i, 'columns'],
        siblingIndex: c,
        siblingCount: columns.length,
        depth: 1,
        kind: 'column',
        label: column.title,
        href: '',
        capacity: { used: column.links.length, max: caps.links, noun: 'links' },
        parentId: itemId,
        hasChildren: column.links.length > 0,
        searchText: column.title.toLowerCase(),
      });

      column.links.forEach((link, l) => {
        rows.push({
          id: `${columnId}.l${l}`,
          path: [i, 'columns', c, 'links', l],
          arrayPath: [i, 'columns', c, 'links'],
          siblingIndex: l,
          siblingCount: column.links.length,
          depth: 2,
          kind: 'link',
          label: link.label,
          href: link.href,
          meta: link.filter ? 'Shop filter preserved' : undefined,
          parentId: columnId,
          hasChildren: false,
          searchText: [link.label, link.href].join(' ').toLowerCase(),
        });
      });
    });

    features.forEach((feature, f) => {
      const featureLabel = feature.title || feature.productSlug || feature.image || 'Feature tile';
      rows.push({
        id: `${i}.f${f}`,
        path: [i, 'features', f],
        arrayPath: [i, 'features'],
        siblingIndex: f,
        siblingCount: features.length,
        depth: 1,
        kind: 'feature',
        label: featureLabel,
        href: feature.href ?? '',
        meta: 'Desktop header only · other fields preserved',
        parentId: itemId,
        hasChildren: false,
        searchText: [featureLabel, feature.href, feature.productSlug].filter(Boolean).join(' ').toLowerCase(),
      });
    });
    if (item.shopAll) {
      rows.push({
        id: `${i}.shop`,
        path: [i, 'shopAll'],
        arrayPath: [],
        siblingIndex: 0,
        siblingCount: 1,
        depth: 1,
        kind: 'shopAll',
        label: item.shopAll.label,
        href: item.shopAll.href,
        meta: 'Desktop header only · filter preserved',
        parentId: itemId,
        hasChildren: false,
        searchText: [item.shopAll.label, item.shopAll.href].join(' ').toLowerCase(),
      });
    }
  });
  return rows;
}

export function visibleRows(rows: MatrixRow[], query: string, collapsed: Set<string>) {
  const q = query.trim().toLowerCase();
  if (!q) {
    return {
      rows: rows.filter((row) => {
        let parent = row.parentId;
        while (parent) {
          if (collapsed.has(parent)) return false;
          parent = rows.find((r) => r.id === parent)?.parentId ?? null;
        }
        return true;
      }),
      matches: rows.length,
    };
  }
  const byId = new Map(rows.map((row) => [row.id, row]));
  const keep = new Set<string>();
  let matches = 0;
  for (const row of rows) {
    if (!row.searchText.includes(q)) continue;
    matches += 1;
    let current: MatrixRow | undefined = row;
    while (current) {
      keep.add(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
  }
  return { rows: rows.filter((row) => keep.has(row.id)), matches };
}

export function withTreeGuides(rows: MatrixRow[]): GuidedRow[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const chains = rows.map((row) => {
    const chain: string[] = [];
    let parentId = row.parentId;
    while (parentId) {
      const parent = byId.get(parentId);
      if (!parent) break;
      chain.unshift(parent.id);
      parentId = parent.parentId;
    }
    return chain;
  });
  const siblingGroups = new Map<string | null, MatrixRow[]>();
  for (const row of rows) {
    const group = siblingGroups.get(row.parentId) ?? [];
    group.push(row);
    siblingGroups.set(row.parentId, group);
  }
  const lastSibling = new Set(
    [...siblingGroups.values()].map((group) => group[group.length - 1]!.id),
  );

  return rows.map((row, index) => ({
    ...row,
    ancestorHasNextSibling: chains[index]!.map((ancestorId, level) =>
      chains.slice(index + 1).some((later) => later[level] === ancestorId)),
    hasNextSibling: !lastSibling.has(row.id),
  }));
}

export function getAtPath<T = unknown>(root: T, path: Path): unknown {
  let current: unknown = root;
  for (const key of path) {
    if (current == null) return undefined;
    current = (current as Record<string | number, unknown>)[key];
  }
  return current;
}

export function patchAtPath<T>(root: T, path: Path, update: (current: unknown) => unknown): T {
  if (path.length === 0) return update(root) as T;
  const [head, ...rest] = path;
  if (Array.isArray(root)) {
    const copy = [...root];
    copy[head as number] = patchAtPath(copy[head as number], rest, update);
    return copy as T;
  }
  const object = root as Record<string, unknown>;
  return { ...object, [head as string]: patchAtPath(object[head as string], rest, update) } as T;
}

export function moveWithinArray<T>(array: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= array.length) return array;
  const copy = [...array];
  [copy[index], copy[target]] = [copy[target]!, copy[index]!];
  return copy;
}

export function findMenuProblems(items: NavItemShape[]): string[] {
  const problems: string[] = [];
  items.forEach((item, index) => {
    const where = item.label.trim() || `Menu item ${index + 1}`;
    if (!item.label.trim()) problems.push(`${where}: menu name is required`);
    if (!item.href.trim()) problems.push(`${where}: menu link is required`);
    (item.columns ?? []).forEach((column, columnIndex) => {
      const columnWhere = column.title.trim() || `${where} → column ${columnIndex + 1}`;
      if (!column.title.trim()) problems.push(`${columnWhere}: column heading is required`);
      column.links.forEach((link, linkIndex) => {
        const linkWhere = link.label.trim() || `${columnWhere} → link ${linkIndex + 1}`;
        if (!link.label.trim()) problems.push(`${linkWhere}: link text is required`);
        if (!link.href.trim()) problems.push(`${linkWhere}: destination is required`);
      });
    });
    (item.features ?? []).forEach((feature, featureIndex) => {
      const hasSource = Boolean(feature.productSlug?.trim() || feature.image?.trim());
      if (!feature.title?.trim() && !hasSource) {
        problems.push(`${where} → feature ${featureIndex + 1}: title or product is required`);
      }
    });
    if (item.shopAll) {
      if (!item.shopAll.label.trim()) problems.push(`${where}: shop-all text is required`);
      if (!item.shopAll.href.trim()) problems.push(`${where}: shop-all link is required`);
    }
  });
  return problems;
}
