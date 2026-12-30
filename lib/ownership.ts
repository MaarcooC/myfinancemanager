import { and, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { accounts, categories, tags } from '@/db/schema';

// IDs coming from a form can be tampered with: check they belong to the user.

export function ownsAccount(userId: number, id: number): boolean {
  return !!db
    .select({ id: accounts.id })
    .from(accounts)
    .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
    .get();
}

export function ownsCategory(userId: number, id: number): boolean {
  return !!db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.id, id), eq(categories.userId, userId)))
    .get();
}

export function ownsTags(userId: number, ids: number[]): boolean {
  if (ids.length === 0) return true;
  const rows = db
    .select({ id: tags.id })
    .from(tags)
    .where(and(inArray(tags.id, ids), eq(tags.userId, userId)))
    .all();
  return rows.length === new Set(ids).size;
}
