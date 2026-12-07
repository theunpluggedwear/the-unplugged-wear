import 'server-only';
import { sql } from 'drizzle-orm';
import { getDb, withTransaction } from '../../platform/db/index.ts';
import { AppError } from '../../platform/errors/index.ts';
import { recordAudit } from '../../platform/audit/index.ts';
import { uuidv7 } from '../../platform/ids/index.ts';
import type { z } from 'zod';
import type { categoryFields } from './schemas.ts';
import { slugify } from './planner.ts';
import { field, UNCATEGORIZED, uniqueConflict, type Db } from './adminShared.ts';

export interface AdminCategory { id: string; name: string; slug: string; isActive: boolean; showInNavbar: boolean; showInMegamenu: boolean; sortOrder: number; productCount: number }
type CategoryInput = z.infer<typeof categoryFields>;

export async function adminListCategories(db: Db = getDb()): Promise<AdminCategory[]> {
  const { rows } = await db.execute<{ id: string; name: string; slug: string; is_active: boolean; show_in_navbar: boolean; show_in_megamenu: boolean; sort_order: number; n: number }>(sql`
    SELECT c.id, c.name, c.slug, c.is_active, c.show_in_navbar, c.show_in_megamenu, c.sort_order,
           (SELECT count(*)::int FROM products p WHERE p.category_id = c.id AND p.deleted_at IS NULL) AS n
    FROM categories c WHERE c.deleted_at IS NULL ORDER BY c.sort_order, c.name`);
  return rows.map((c) => ({ id: c.id, name: c.name, slug: c.slug, isActive: c.is_active, showInNavbar: c.show_in_navbar, showInMegamenu: c.show_in_megamenu, sortOrder: c.sort_order, productCount: c.n }));
}

export async function adminSaveCategory(input: CategoryInput, actorId: string): Promise<AdminCategory[]> {
  if (input.name.toLowerCase() === UNCATEGORIZED.toLowerCase()) throw field('name', `"${UNCATEGORIZED}" is reserved for products with no category.`);
  const slug = input.slug || slugify(input.name);
  try {
    return await withTransaction(async (tx) => {
      const { rows: clash } = await tx.execute(sql`SELECT 1 FROM categories WHERE lower(name) = lower(${input.name}) AND deleted_at IS NULL AND id IS DISTINCT FROM ${input.id ?? null}::uuid LIMIT 1`);
      if (clash.length) throw field('name', 'A category with this name already exists.', 'CONFLICT');
      const id = input.id ?? uuidv7();
      if (input.id) {
        const { rowCount } = await tx.execute(sql`UPDATE categories SET name = ${input.name}, slug = ${slug}, is_active = ${input.isActive}, show_in_navbar = ${input.showInNavbar}, show_in_megamenu = ${input.showInMegamenu}, sort_order = ${input.sortOrder}, updated_at = now() WHERE id = ${input.id} AND deleted_at IS NULL`);
        if (!rowCount) throw new AppError('NOT_FOUND', 'That category does not exist.');
      } else {
        await tx.execute(sql`INSERT INTO categories (id, name, slug, is_active, show_in_navbar, show_in_megamenu, sort_order) VALUES (${id}, ${input.name}, ${slug}, ${input.isActive}, ${input.showInNavbar}, ${input.showInMegamenu}, ${input.sortOrder})`);
      }
      await recordAudit(tx, { actorId, action: input.id ? 'category.update' : 'category.create', entity: 'categories', entityId: id, diff: { name: { from: null, to: input.name } } });
      return adminListCategories(tx);
    });
  } catch (error) {
    if (uniqueConflict(error)) throw field('slug', 'Another category already uses this slug.', 'CONFLICT');
    throw error;
  }
}

export async function adminDeleteCategory(id: string, actorId: string): Promise<AdminCategory[]> {
  return withTransaction(async (tx) => {
    const { rows } = await tx.execute<{ name: string; n: number; kids: number }>(sql`
      SELECT c.name, (SELECT count(*)::int FROM products p WHERE p.category_id = c.id AND p.deleted_at IS NULL) AS n,
             (SELECT count(*)::int FROM categories k WHERE k.parent_id = c.id AND k.deleted_at IS NULL) AS kids
      FROM categories c WHERE c.id = ${id} AND c.deleted_at IS NULL FOR UPDATE OF c`);
    const c = rows[0];
    if (!c) throw new AppError('NOT_FOUND', 'That category does not exist.');
    if (c.n) throw new AppError('RULE_VIOLATION', `Move the ${c.n} product${c.n === 1 ? '' : 's'} out of "${c.name}" before deleting it.`);
    if (c.kids) throw new AppError('RULE_VIOLATION', `"${c.name}" still has sub-categories.`);
    await tx.execute(sql`DELETE FROM categories WHERE id = ${id}`);
    await recordAudit(tx, { actorId, action: 'category.delete', entity: 'categories', entityId: id, diff: { name: { from: c.name, to: null } } });
    return adminListCategories(tx);
  });
}
