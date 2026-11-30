/** Adds working days; the print floor works Monday–Saturday. */
function addBusinessDays(from: Date, days: number): Date {
  const date = new Date(from);
  let added = 0;
  while (added < days) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0) added += 1;
  }
  return date;
}

/**
 * Promised delivery window: 2–3 working days to print, then the courier —
 * 3–6 days standard, 1–2 express. Same rule the storefront shows.
 */
export function deliveryWindow(speed: 'standard' | 'express', today = new Date()): { from: string; to: string } {
  const [min, max] = speed === 'express' ? [1, 2] : [3, 6];
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(addBusinessDays(today, 2 + min)), to: iso(addBusinessDays(today, 3 + max)) };
}
