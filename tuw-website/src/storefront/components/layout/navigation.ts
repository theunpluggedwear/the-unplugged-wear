
import menuData from './navigation-menu.json' with { type: 'json' };
import type { ShopFilter } from '../../lib/product';

export interface NavLink {
  label: string;
  href: string;
  filter?: ShopFilter;
}

export interface NavColumn {
  title: string;
  links: NavLink[];
}

export interface NavFeature {
  productSlug?: string;
  image?: string;
  imagePosition?: string;
  title?: string;
  caption?: string;
  href?: string;
}

export interface NavItem {
  label: string;
  href: string;
  columns?: NavColumn[];
  features?: NavFeature[];
  shopAll?: NavLink;
}

export const NAV_ITEMS: NavItem[] = menuData as NavItem[];
