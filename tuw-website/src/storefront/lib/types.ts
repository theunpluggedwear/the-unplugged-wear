export type ProductColor = {
  name: string;
  hex: string;
  value: string;
};

export type ProductSize = {
  size: string;
  inStock: boolean;
  stockCount: number;
  priceINR?: number;
  priceMinorINR?: number;
};


export interface TableColumn {
  key: string;
  label: string;
  align?: 'left' | 'center' | 'right';
}

export interface ProductSpecTable {
  title: string;
  eyebrow?: string;
  description?: string;
  columns: TableColumn[];
  rows: Record<string, string | number>[];
  unitToggle?: {
    units: { id: string; label: string }[];
    metricRows?: Record<string, string | number>[];
    imperialRows?: Record<string, string | number>[];
  };
  sideScale?: {
    eyebrow?: string;
    title: string;
    description?: string;
    minLabel: string;
    midLabel: string;
    maxLabel: string;
    indicatorPosition?: 'left' | 'center' | 'right';
    footerNote?: string;
  };
}

export interface ProductRadioOption {
  id: string;
  label: string;
  description?: string;
  priceDeltaINR?: number;
  badge?: string;
}

export interface ProductRadioGroup {
  groupKey: string;
  label: string;
  description?: string;
  options: ProductRadioOption[];
  defaultValue?: string;
}

export interface ProductFaqItem {
  id: string;
  question: string;
  answer: string;
}

export type Product = {
  id: string;
  productId?: string;
  sizeChartId?: string;
  slug: string;
  aliases?: string[];
  title: string;
  subtitle: string;
  category: 'hoodies' | 'tees' | 'jackets' | 'pants' | 'accessories' | 'capsules' | 'mugs' | 'kids';
  audience?: ('men' | 'women' | 'kids')[];
  partnerStyleCode?: string;
  priceINR: number;
  priceMinorINR?: number;
  compareAtPriceINR?: number;
  compareAtPriceMinorINR?: number;
  images: {
    url: string;
    alt: string;
    color?: string;
    label?: string;
  }[];
  colors: ProductColor[];
  sizes: ProductSize[];
  radioGroups?: ProductRadioGroup[];
  specTable?: ProductSpecTable | null;
  faqs?: ProductFaqItem[];
  description: string;
  details: string[];
  careInstructions: string[];
  composition: string;
  publicationStatus?: 'published' | 'draft' | 'archived';
  partnerProvider?: 'Qikink Direct API' | 'Printrove Hub' | 'Custom Atelier';
  partnerAvailability?: 'ready_to_print' | 'partner_delayed' | 'discontinued';
  sustainabilityBadge?: string;
  isNew?: boolean;
  isBestseller?: boolean;
  videoUrl?: string;
  productType?: ProductType;
  categoryId?: string | null;
  productKind?: 'physical' | 'gift_card';
  variantLabel?: string;
  priceIsDraft?: boolean;
  printAreas?: string[];
  monogram?: { maxChars: number };
  weightGrams?: number;
  taxRatePercent?: number;
  hsnCode?: string;
};

export type ProductType =
  | 'apparel'
  | 'kids-apparel'
  | 'pet'
  | 'drinkware'
  | 'wall-art'
  | 'phone-case'
  | 'bag'
  | 'stationery'
  | 'home';

export type SizeChartData = {
  id: string;
  name: string;
  columns: string[];
  rows: { size: string; measures: Record<string, number | string> }[];
};

export type Collection = {
  id: string;
  slug: string;
  title: string;
  description: string;
  coverImage: string;
  productCount: number;
  tagline: string;
  productIds: string[];
};

export type CartItem = {
  id: string;
  productId: string;
  title: string;
  color: string;
  size: string;
  priceINR: number;
  priceMinorINR?: number | undefined;
  quantity: number;
  image: string;
  maxQty?: number | undefined;
  slug?: string | undefined;
  productKind?: 'physical' | 'gift_card' | undefined;
  giftRecipientName?: string | undefined;
  giftRecipientEmail?: string | undefined;
  giftMessage?: string | undefined;
  monogram?: string | undefined;
  placement?: string | undefined;
  previewImageUrl?: string | undefined;
  previewApproved?: boolean | undefined;
  selectedRadioOptions?: {
    groupKey: string;
    groupLabel: string;
    optionId: string;
    optionLabel: string;
    priceDeltaINR?: number | undefined;
  }[] | undefined;
};

export type Address = {
  id: string;
  label?: string | undefined;
  fullName: string;
  addressLine1: string;
  addressLine2?: string | undefined;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
  isDefault?: boolean | undefined;
};

import type { OrderPaymentStatus, FulfillmentStatus as CanonicalFulfillmentStatus, OrderStatus } from '@tuw/heart/platform/status';

export type PaymentStatus = OrderPaymentStatus;
export type { CanonicalFulfillmentStatus, OrderStatus };
export type FulfillmentStatus = 'queued' | 'printing' | 'shipped' | 'delivered' | 'submission_failed' | 'cancelled';

export type Order = {
  id: string;
  orderNumber: string;
  date: string;
  status: 'Confirmed' | 'Printing' | 'Shipped' | 'Delivered' | 'Returned' | 'Failed' | 'Refunded' | 'Cancelled';
  sqlStatus?: OrderStatus | undefined;
  cancellableUntil?: string | undefined;
  canCancel?: boolean | undefined;
  paymentStatus?: PaymentStatus | undefined;
  fulfillmentStatus?: FulfillmentStatus | undefined;
  items: CartItem[];
  subtotalINR: number;
  shippingINR: number;
  discountINR: number;
  totalINR: number;
  refundAmountINR?: number | undefined;
  shippingAddress: Address;
  paymentMethod: 'UPI' | 'Card' | 'COD (Demo)';
  invoiceUrl?: string | undefined;
  partnerOrderId?: string | undefined;
  trackingNumber?: string | undefined;
  carrier?: string | undefined;
  estimatedDelivery?: string | undefined;
  trackingEvents?: {
    date: string;
    time: string;
    status: string;
    location: string;
    description: string;
  }[] | undefined;
};

export type DemoScenario = 'normal' | 'loading' | 'empty' | 'error' | 'long_content';

export type JournalArticle = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  excerpt: string;
  category: 'Craft' | 'Slow Living' | 'Sustainability' | 'Design';
  coverImage: string;
  coverPosition?: string;
  author: string;
  readTime: string;
  publishedAt: string;
  content: string[];
};

export type FaqItem = {
  id: string;
  category: 'Ordering & Sizing' | 'Shipping & Tracking' | 'Sustainable POD' | 'Returns & Care';
  question: string;
  answer: string;
};

export interface ReviewItem {
  id: string;
  author: string;
  role: string;
  verified: boolean;
  rating: number;
  date: string;
  title: string;
  content: string;
  variant: string;
}
