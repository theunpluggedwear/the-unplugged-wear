export function toPaise(rupees: string | number): number {
  const text = typeof rupees === 'number' ? rupees.toFixed(2) : rupees.trim();
  const match = /^(-)?(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new TypeError(`Not a money amount: ${String(rupees)}`);
  const [, sign, whole, fraction = ''] = match;
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(paise)) throw new RangeError(`Amount too large: ${text}`);
  return sign ? -paise : paise;
}

export function toRupees(paise: number): string {
  assertPaise(paise);
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(paise);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

export function assertPaise(value: number): void {
  if (!Number.isSafeInteger(value)) throw new TypeError(`Paise must be an integer: ${value}`);
}

const INR = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const INR_FIXED = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export const formatINR = (paise: number): string => {
  assertPaise(paise);
  return INR.format(paise / 100);
};

export const formatINRFixed = (paise: number): string => INR_FIXED.format(paise / 100);

export function percentOf(paise: number, percent: number): number {
  assertPaise(paise);
  return Math.round((paise * percent) / 100);
}

export function taxableFromInclusive(paise: number, ratePercent: number): number {
  assertPaise(paise);
  return Math.round((paise * 100) / (100 + ratePercent));
}
