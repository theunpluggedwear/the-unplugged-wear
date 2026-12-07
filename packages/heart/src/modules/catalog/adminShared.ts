import 'server-only';
import { getDb, type Transaction } from '../../platform/db/index.ts';
import { AppError } from '../../platform/errors/index.ts';
import { toPaise } from '../../platform/money/index.ts';
import type { ProductInput } from './schemas.ts';

export type Db = Transaction | ReturnType<typeof getDb>;

export const UNCATEGORIZED = 'Uncategorized';
export const NO_COLOR = 'Default';
export const PARTNER_SLUG: Record<ProductInput['partner'], string> = { 'Qikink Direct API': 'qikink', 'Printrove Hub': 'printrove', 'Custom Atelier': 'custom_atelier' };
export const PARTNER_LABEL: Record<string, ProductInput['partner']> = { qikink: 'Qikink Direct API', printrove: 'Printrove Hub', custom_atelier: 'Custom Atelier' };
export const toStatus = { published: 'active', draft: 'draft', archived: 'archived' } as const;
export const fromStatus = { active: 'published', draft: 'draft', archived: 'archived' } as const;
export const rupees = (v: string | number) => toPaise(String(v)) / 100;
export const uniqueConflict = (error: unknown) => {
  const cause = (error as { cause?: { code?: string; constraint?: string } }).cause;
  return cause?.code === '23505' ? (cause.constraint ?? 'unique') : null;
};

export const field = (name: string, message: string, code: 'VALIDATION_FAILED' | 'CONFLICT' | 'RULE_VIOLATION' = 'VALIDATION_FAILED') => new AppError(code, message, [{ field: name, message }]);

export function grams(label: string, raw: string | undefined): number | null {
  if (!raw) return null;
  const match = /^(\d+(?:\.\d+)?)\s*(g|gm|gms|gram|grams)?$/i.exec(raw.trim());
  if (!match) throw field(label, 'Enter a weight in grams, e.g. 180');
  return Math.round(Number(match[1]));
}
