import type { LucideIcon } from 'lucide-react';
import {
  BadgePercent,
  Bell,
  ClipboardList,
  CreditCard,
  FolderTree,
  Gift,
  Star,
  FileText,
  Headphones,
  Home as HomeIcon,
  LayoutGrid,
  Layers,
  LogOut,
  Package,
  PackageCheck,
  Palette,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Settings,
  TrendingUp,
  Truck,
  Undo2,
  Users,
} from 'lucide-react';

/** Live counts the layout reads from the database; each badge names one. */
export interface AdminNavCounts {
  ordersToConfirm: number;
  fulfilmentIssues: number;
}

export interface AdminNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  match: string[];
  /** Shows the named live count when it is above zero. */
  badge?: { count: keyof AdminNavCounts; tone: 'brand' | 'danger'; hint: string };
}

export interface AdminNavGroup {
  key: string;
  label: string;
  icon: LucideIcon;
  items: AdminNavItem[];
}

export interface AdminFooterItem extends AdminNavItem {
  variant: 'footer' | 'danger';
}

export const NAV_GROUPS: AdminNavGroup[] = [
  {
    key: 'core',
    label: 'Core',
    icon: LayoutGrid,
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: HomeIcon, match: ['/dashboard'] },
      { href: '/orders', label: 'Orders', icon: ClipboardList, match: ['/orders'], badge: { count: 'ordersToConfirm', tone: 'brand', hint: 'paid orders waiting to be confirmed' } },
      { href: '/products', label: 'Products', icon: Package, match: ['/products'] },
      { href: '/customers', label: 'Customers', icon: Users, match: ['/customers'] },
      { href: '/reports', label: 'Analytics & reports', icon: TrendingUp, match: ['/reports', '/analytics'] },
    ],
  },
  {
    key: 'operations',
    label: 'Operations',
    icon: PackageCheck,
    items: [
      { href: '/fulfillment', label: 'Fulfilment', icon: PackageCheck, match: ['/fulfillment'], badge: { count: 'fulfilmentIssues', tone: 'danger', hint: 'orders whose print partner submission failed' } },
      { href: '/shipments', label: 'Shipments', icon: Truck, match: ['/shipments'] },
      { href: '/returns', label: 'Returns & exchanges', icon: Undo2, match: ['/returns'] },
      { href: '/refunds', label: 'Refunds', icon: RotateCcw, match: ['/refunds'] },
      { href: '/payments', label: 'Payments', icon: CreditCard, match: ['/payments'] },
      { href: '/discounts', label: 'Discounts', icon: BadgePercent, match: ['/discounts'] },
      { href: '/gift-cards', label: 'Gift cards', icon: Gift, match: ['/gift-cards'] },
      { href: '/abandoned', label: 'Abandoned carts', icon: ShoppingCart, match: ['/abandoned'] },
    ],
  },
  {
    key: 'merchandise',
    label: 'Merchandise',
    icon: ShoppingBag,
    items: [
      { href: '/collections', label: 'Collections', icon: Layers, match: ['/collections'] },
      { href: '/products/categories', label: 'Categories', icon: FolderTree, match: ['/products/categories'] },
      { href: '/products/reviews', label: 'Reviews', icon: Star, match: ['/products/reviews'] },
      { href: '/designs', label: 'Design assets', icon: Palette, match: ['/designs'] },
      { href: '/content', label: 'Content', icon: FileText, match: ['/content'] },
    ],
  },
  {
    key: 'system',
    label: 'System',
    icon: ShieldCheck,
    items: [
      { href: '/team', label: 'Team', icon: Users, match: ['/team'] },
      { href: '/support', label: 'Support', icon: Headphones, match: ['/support', '/help'] },
      { href: '/notifications', label: 'Notifications', icon: Bell, match: ['/notifications'] },
    ],
  },
];

/** Same permission each page checks on the server; the nav only hides what the page would refuse. */
export const NAV_PERMISSIONS: Readonly<Record<string, string>> = {
  '/orders': 'order.view',
  '/customers': 'customer.view',
  '/reports': 'report.view',
  '/fulfillment': 'shipment.manage',
  '/shipments': 'shipment.manage',
  '/returns': 'return.view',
  '/refunds': 'order.view',
  '/payments': 'order.view',
  '/discounts': 'order.view',
  '/gift-cards': 'giftcard.manage',
  '/abandoned': 'order.view',
  '/products/reviews': 'product.update',
  '/designs': 'content.manage',
  '/content': 'content.manage',
  '/team': 'user.manage',
  '/settings': 'settings.manage',
  '/support': 'customer.view',
};

export const FOOTER_ITEMS: AdminFooterItem[] = [
  { href: '/settings', label: 'Settings', icon: Settings, match: ['/settings'], variant: 'footer' },
  { href: '/login', label: 'Log out', icon: LogOut, match: [], variant: 'danger' },
];

const allowed = (href: string, permissions: string[]) => {
  const required = NAV_PERMISSIONS[href];
  return !required || permissions.includes(required);
};

/** The most specific nav entry for a path (so /products/reviews wins over /products). */
export function activeNavItem(pathname: string, permissions: string[]): { href: string; label: string; group: string | null } | null {
  let best: { href: string; label: string; group: string | null; len: number } | null = null;
  const consider = (item: AdminNavItem, group: string | null) => {
    for (const prefix of item.match) {
      if ((pathname === prefix || pathname.startsWith(`${prefix}/`)) && (!best || prefix.length > best.len)) {
        best = { href: item.href, label: item.label, group, len: prefix.length };
      }
    }
  };
  for (const g of NAV_GROUPS) for (const item of g.items) if (allowed(item.href, permissions)) consider(item, g.label);
  for (const item of FOOTER_ITEMS) consider(item, null);
  return best ? { href: (best as { href: string }).href, label: (best as { label: string }).label, group: (best as { group: string | null }).group } : null;
}

export function getActiveGroupForPath(pathname: string): string | null {
  let best: { key: string; len: number } | null = null;
  for (const group of NAV_GROUPS) for (const item of group.items) for (const prefix of item.match) {
    if ((pathname === prefix || pathname.startsWith(`${prefix}/`)) && (!best || prefix.length > best.len)) best = { key: group.key, len: prefix.length };
  }
  return best?.key ?? null;
}

export function visibleNavGroups(permissions: string[]): AdminNavGroup[] {
  return NAV_GROUPS
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => allowed(item.href, permissions)),
    }))
    .filter((group) => group.items.length > 0);
}

export function visibleFooterItems(permissions: string[]): AdminFooterItem[] {
  return FOOTER_ITEMS.filter((item) => allowed(item.href, permissions));
}
