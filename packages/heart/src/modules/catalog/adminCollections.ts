import 'server-only';
import { sql } from 'drizzle-orm';
import { getDb, withTransaction, type Transaction } from '../../platform/db/index.ts';
import { AppError } from '../../platform/errors/index.ts';
import { recordAudit } from '../../platform/audit/index.ts';
import { uuidv7 } from '../../platform/ids/index.ts';
import type { z } from 'zod';
import type { collectionFields } from './schemas.ts';
import { records } from './import.ts';
import { field, uniqueConflict, type Db } from './adminShared.ts';

export interface AdminCollection { id: string; name: string; slug: string; season: string; productIds: string[]; visibility: 'published' | 'draft' | 'scheduled'; publishedAt?: string; updatedAt: string; description: string }
type CollectionInput = z.infer<typeof collectionFields>;

export async function adminListCollections(db: Db = getDb()): Promise<AdminCollection[]> {
  const [cols, members] = await Promise.all([
    db.execute<{ id: string; name: string; slug: string; season: string | null; visibility: AdminCollection['visibility']; published_at: string | null; updated_at: string; description: string | null }>(sql`
      SELECT id, name, slug, season, visibility, published_at, updated_at, description FROM collections ORDER BY created_at DESC, id DESC`),
    db.execute<{ collection_id: string; product_id: string }>(sql`SELECT cp.collection_id, cp.product_id FROM collection_products cp JOIN products p ON p.id = cp.product_id AND p.deleted_at IS NULL ORDER BY cp.collection_id, cp.position`),
  ]);
  const by = new Map<string, string[]>();
  for (const m of members.rows) by.set(m.collection_id, [...(by.get(m.collection_id) ?? []), m.product_id]);
  return cols.rows.map((c) => ({
    id: c.id, name: c.name, slug: c.slug, season: c.season ?? '', productIds: by.get(c.id) ?? [], visibility: c.visibility,
    ...(c.published_at ? { publishedAt: new Date(c.published_at).toISOString() } : {}),
    updatedAt: new Date(c.updated_at).toLocaleDateString('en-IN', { dateStyle: 'medium' }), description: c.description ?? '',
  }));
}

async function assertProductsExist(tx: Transaction, productIds: string[]) {
  if (!productIds.length) return;
  const { rows } = await tx.execute<{ id: string }>(sql`SELECT id FROM products WHERE deleted_at IS NULL AND id IN (${sql.join(productIds.map((i) => sql`${i}::uuid`), sql`, `)})`);
  if (rows.length !== productIds.length) throw field('productIds', 'One of the chosen products no longer exists.');
}

function publishedAtFor(input: CollectionInput): string | null {
  if (input.visibility === 'scheduled') return new Date(input.publishedAt!).toISOString();
  if (input.visibility === 'published') return new Date().toISOString();
  return null;
}

async function upsertCollection(tx: Transaction, id: string | undefined, collectionId: string, input: CollectionInput, publishedAt: string | null) {
  if (!id) {
    await tx.execute(sql`INSERT INTO collections (id, name, slug, season, visibility, published_at, description) VALUES (${collectionId}, ${input.name}, ${input.slug}, ${input.season || null}, ${input.visibility}, ${publishedAt}, ${input.description})`);
    return;
  }
  const { rows } = await tx.execute<{ visibility: string; published_at: string | null }>(sql`SELECT visibility, published_at FROM collections WHERE id = ${id} FOR UPDATE`);
  if (!rows[0]) throw new AppError('NOT_FOUND', 'That collection does not exist.');
  const keep = input.visibility === 'published' && rows[0].visibility === 'published' ? rows[0].published_at : publishedAt;
  await tx.execute(sql`UPDATE collections SET name = ${input.name}, slug = ${input.slug}, season = ${input.season || null}, visibility = ${input.visibility}, published_at = ${keep}, description = ${input.description}, updated_at = now() WHERE id = ${id}`);
  await tx.execute(sql`DELETE FROM collection_products WHERE collection_id = ${id}`);
}

export async function adminSaveCollection(id: string | undefined, input: CollectionInput, actorId: string): Promise<AdminCollection[]> {
  const productIds = [...new Set(input.productIds)];
  try {
    return await withTransaction(async (tx) => {
      await assertProductsExist(tx, productIds);
      const publishedAt = publishedAtFor(input);
      const collectionId = id ?? uuidv7();
      await upsertCollection(tx, id, collectionId, input, publishedAt);
      if (productIds.length) {
        await tx.execute(sql`INSERT INTO collection_products (collection_id, product_id, position) SELECT ${collectionId}, x.pid, x.pos FROM ${records(productIds.map((pid, pos) => ({ pid, pos })))} AS x(pid uuid, pos int)`);
      }
      await recordAudit(tx, { actorId, action: id ? 'collection.update' : 'collection.create', entity: 'collections', entityId: collectionId, diff: { name: { from: null, to: input.name } } });
      return adminListCollections(tx);
    });
  } catch (error) {
    if (uniqueConflict(error)) throw field('slug', 'Another collection already uses this slug.', 'CONFLICT');
    throw error;
  }
}

export async function adminDeleteCollection(id: string, actorId: string): Promise<AdminCollection[]> {
  return withTransaction(async (tx) => {
    const { rows } = await tx.execute<{ name: string }>(sql`DELETE FROM collections WHERE id = ${id} RETURNING name`);
    if (!rows[0]) throw new AppError('NOT_FOUND', 'That collection does not exist.');
    await recordAudit(tx, { actorId, action: 'collection.delete', entity: 'collections', entityId: id, diff: { name: { from: rows[0].name, to: null } } });
    return adminListCollections(tx);
  });
}
