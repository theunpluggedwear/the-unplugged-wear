'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Heart, Minus, Plus, Trash2 } from 'lucide-react';
import { BagPreview } from '@storefront/plugins/personalization';
import ImageWithFallback from '@storefront/components/ui/ImageWithFallback';
import Listbox from '@storefront/components/ui/Listbox';
import { useStore } from '@storefront/mocks/store';
import { variantLabelOf } from '@storefront/lib/product';
import type { CartItem, Product } from '@storefront/lib/types';

type Store = ReturnType<typeof useStore>;

interface CartItemControlsProps {
  item: CartItem;
  product: Product | undefined;
  onUpdateQuantity: Store['updateQuantity'];
  onUpdateVariant: Store['updateCartItemVariant'];
}

interface QuantityStepperProps {
  item: CartItem;
  onUpdateQuantity: Store['updateQuantity'];
}

function QuantityStepper({ item, onUpdateQuantity }: QuantityStepperProps) {
  const atMax = item.maxQty !== undefined && item.quantity >= item.maxQty;
  return (
    <div className="inline-flex items-center h-8 border border-store-card-border bg-store-surface text-xs text-store-charcoal" role="group" aria-label={`Quantity of ${item.title}`}>
      <button
        type="button"
        aria-label="Decrease quantity"
        onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
        className="w-8 h-full flex items-center justify-center text-store-text-secondary hover:text-store-charcoal cursor-pointer"
      >
        <Minus size={12} />
      </button>
      <span className="w-6 text-center font-medium tuw-tabular-nums">{item.quantity}</span>
      <button
        type="button"
        aria-label="Increase quantity"
        onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
        disabled={atMax}
        title={atMax ? 'No more available' : undefined}
        className="w-8 h-full flex items-center justify-center text-store-text-secondary hover:text-store-charcoal cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <Plus size={12} />
      </button>
    </div>
  );
}

type SizeOptionSource = { size: string; inStock: boolean };

function sizeOption(sz: SizeOptionSource) {
  const option: { value: string; label: string; disabled: boolean; note?: string | undefined } = {
    value: sz.size,
    label: sz.size,
    disabled: !sz.inStock,
  };
  if (!sz.inStock) option.note = 'Sold out';
  return option;
}

function CartItemControls({ item, product, onUpdateQuantity, onUpdateVariant }: CartItemControlsProps) {
  const variantLabel = product ? variantLabelOf(product) : 'Size';
  const changeColour = (name: string) => {
    const next = product?.colors.find((c) => c.name === name);
    const photo = product?.images.find((img) => img.color === next?.value)?.url;
    onUpdateVariant(item.id, { color: name, ...(photo ? { image: photo } : {}) });
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Listbox
        label={`Colour for ${item.title}`}
        value={item.color}
        onChange={changeColour}
        options={(product?.colors.length ? product.colors : [{ name: item.color, value: item.color, hex: '#D9D4C7' }]).map((c) => ({
          value: c.name,
          label: c.name,
          swatch: c.hex,
        }))}
      />
      <Listbox
        label={variantLabel}
        showLabel
        value={item.size}
        onChange={(size) => onUpdateVariant(item.id, { size })}
        options={(product?.sizes.length ? product.sizes : [{ size: item.size, inStock: true, stockCount: 1 }]).map(sizeOption)}
      />
      <QuantityStepper item={item} onUpdateQuantity={onUpdateQuantity} />
    </div>
  );
}

interface CartItemActionsProps {
  item: CartItem;
  onRemoveItem: Store['removeFromCart'];
  onMoveToWishlist: (item: CartItem) => void;
}

function CartItemActions({ item, onRemoveItem, onMoveToWishlist }: CartItemActionsProps) {
  return (
    <div className="flex items-center justify-between sm:flex-col sm:items-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-store-card-border/60">
      <span className="text-base font-medium text-store-charcoal tuw-tabular-nums">
        ₹{(item.priceINR * item.quantity).toLocaleString('en-IN')}
      </span>
      <div className="flex items-center gap-4 text-xs">
        <button
          type="button"
          onClick={() => onMoveToWishlist(item)}
          className="inline-flex items-center gap-1 text-store-charcoal hover:underline underline-offset-4 cursor-pointer"
        >
          <Heart size={12} aria-hidden="true" />
          Move to wishlist
        </button>
        <button
          type="button"
          onClick={() => onRemoveItem(item.id)}
          className="inline-flex items-center gap-1 text-store-charcoal hover:underline underline-offset-4 cursor-pointer"
        >
          <Trash2 size={12} aria-hidden="true" />
          Remove
        </button>
      </div>
    </div>
  );
}

interface CartItemCardProps {
  item: CartItem;
  product: Product | undefined;
  onUpdateQuantity: Store['updateQuantity'];
  onUpdateVariant: Store['updateCartItemVariant'];
  onRemoveItem: Store['removeFromCart'];
  onMoveToWishlist: (item: CartItem) => void;
}

function CartItemCard({ item, product, onUpdateQuantity, onUpdateVariant, onRemoveItem, onMoveToWishlist }: CartItemCardProps) {
  const href = product ? `/products/${product.slug}` : '/shop';
  return (
    <div className="p-4 border border-store-card-border bg-store-canvas/40 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
      <div className="flex items-start gap-4 sm:gap-5 min-w-0">
        <Link
          href={href}
          className="w-24 h-32 sm:w-28 sm:h-36 overflow-hidden bg-store-cream shrink-0 border border-store-card-border/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-store-gold"
        >
          <ImageWithFallback
            src={item.image}
            alt={item.title}
            className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
          />
        </Link>
        <div className="space-y-2.5 min-w-0">
          <h3 className="text-base font-medium text-store-charcoal leading-snug">
            <Link href={href} className="hover:underline underline-offset-4 decoration-store-gold">
              {item.title}
            </Link>
          </h3>
          <p className="text-xs text-store-text-secondary">
            ₹{item.priceINR.toLocaleString('en-IN')} each · printed for you in 2–3 days
            {product?.priceIsDraft ? ' · draft price, to be confirmed' : ''}
          </p>
          <BagPreview item={item} />
          {item.previewImageUrl && !item.previewApproved && item.productKind !== 'gift_card' ? (
            <p className="text-xs text-store-terracotta">Preview approval is required before checkout.</p>
          ) : null}
          <CartItemControls item={item} product={product} onUpdateQuantity={onUpdateQuantity} onUpdateVariant={onUpdateVariant} />
        </div>
      </div>

      <CartItemActions item={item} onRemoveItem={onRemoveItem} onMoveToWishlist={onMoveToWishlist} />
    </div>
  );
}

interface CartStepProps {
  cart: CartItem[];
  products: Product[];
  checkoutBlocked: boolean;
  onProceed: () => void;
  onUpdateQuantity: Store['updateQuantity'];
  onUpdateVariant: Store['updateCartItemVariant'];
  onRemoveItem: Store['removeFromCart'];
  onMoveToWishlist: (item: CartItem) => void;
}

export default function CartStep({ cart, products, checkoutBlocked, onProceed, onUpdateQuantity, onUpdateVariant, onRemoveItem, onMoveToWishlist }: CartStepProps) {
  const totalQuantity = cart.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-store-card-border pb-4">
        <span className="text-xs font-bold uppercase tracking-wider text-store-muted">
          Shopping Bag Items ({totalQuantity})
        </span>
        <Link
          href="/shop"
          className="text-xs uppercase tracking-wider text-store-muted hover:text-store-charcoal transition-colors font-medium"
        >
          Continue shopping
        </Link>
      </div>

      <div className="space-y-4">
        {cart.map((item) => (
          <CartItemCard
            key={item.id}
            item={item}
            product={products.find((p) => p.id === item.productId)}
            onUpdateQuantity={onUpdateQuantity}
            onUpdateVariant={onUpdateVariant}
            onRemoveItem={onRemoveItem}
            onMoveToWishlist={onMoveToWishlist}
          />
        ))}
      </div>

      <div className="pt-4 flex items-center justify-between border-t border-store-card-border">
        <Link
          href="/shop"
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider font-semibold text-store-muted hover:text-store-charcoal transition-colors"
        >
          <ArrowLeft size={14} />
          <span>Back to shop</span>
        </Link>

        <button
          type="button"
          onClick={onProceed}
          disabled={checkoutBlocked}
          title={checkoutBlocked ? 'Approve the pending print previews first' : undefined}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-store-checkout-gold hover:bg-store-checkout-gold-hover text-store-charcoal font-bold text-xs uppercase tracking-wider transition-all shadow-md active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span>Proceed to details</span>
          <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}
