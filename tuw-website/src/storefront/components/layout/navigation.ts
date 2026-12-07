
import menuData from './navigation-menu.json' with { type: 'json' };
import type { ShopFilter } from '../../lib/product';

export interface NavLink {
  label: string;
  href: string;
  filter?: ShopFilter | undefined;
}

export interface NavColumn {
  title: string;
  links: NavLink[];
}

export interface NavFeature {
  productSlug?: string | undefined;
  image?: string | undefined;
  imagePosition?: string | undefined;
  title?: string | undefined;
  caption?: string | undefined;
  href?: string | undefined;
}

export interface NavItem {
  label: string;
  href: string;
  columns?: NavColumn[] | undefined;
  features?: NavFeature[] | undefined;
  shopAll?: NavLink | undefined;
}

export const NAV_ITEMS: NavItem[] = menuData as NavItem[];
