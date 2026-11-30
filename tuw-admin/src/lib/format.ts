


import type { CSSProperties } from 'react';
import { formatINRFixed } from '@tuw/heart/platform/money';
export { formatINRFixed as formatINR } from '@tuw/heart/platform/money';

/**
 * Format an amount in rupees (₹1,234.50). Reports and dashboard figures come
 * straight from DECIMAL(12,2) columns, i.e. rupees; formatINR expects paise,
 * so passing rupees to it showed every figure 100× too small.
 */
export const formatRupees = (rupees: number): string => formatINRFixed(Math.round(rupees * 100));


export const MONO_ID_STYLE: CSSProperties = {
  fontFamily: 'ui-monospace, monospace',
  color: 'var(--tuw-text-info)',
  fontVariantNumeric: 'tabular-nums',
};

export function formatDate(d: string | Date): string {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(d));
}

export function formatDateTime(d: string | Date): string {
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

/** Indian mobile for display: "+91 98765 43210". Anything else is shown as typed. */
export function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  const local = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits.length === 11 && digits.startsWith("0") ? digits.slice(1) : digits;
  return /^[6-9]\d{9}$/.test(local) ? `+91 ${local.slice(0, 5)} ${local.slice(5)}` : raw;
}
