function addBusinessDays(from: Date, days: number): Date {
  const date = new Date(from);
  let added = 0;
  while (added < days) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0) added += 1;
  }
  return date;
}

export function deliveryWindow(speed: 'standard' | 'express', today = new Date()): { from: string; to: string } {
  const [min, max] = speed === 'express' ? [1, 2] : [3, 6];
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(addBusinessDays(today, 2 + min)), to: iso(addBusinessDays(today, 3 + max)) };
}
