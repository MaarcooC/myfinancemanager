'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/db';
import { accounts, categories, tags, users } from '@/db/schema';
import { requireSession } from '@/lib/auth';
import { ownsCategory } from '@/lib/ownership';

export type ActionResult = {
  error?: string;
  success?: boolean;
};

// --- ACCOUNTS ---
const accountSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
  description: z.string().trim().max(120).optional(),
  initialBalance: z.coerce.number().finite(),
  initialBalanceDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format')
    .optional()
    .or(z.literal('')),
});

export async function createAccountAction(
  _prev: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  const session = await requireSession();
  const parsed = accountSchema.safeParse({
    name: formData.get('name'),
    description: formData.get('description') || undefined,
    initialBalance: formData.get('initialBalance') || 0,
    initialBalanceDate: formData.get('initialBalanceDate') || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid account data' };
  }

  const initialBalanceCents = Math.round(parsed.data.initialBalance * 100);

  db.insert(accounts)
    .values({
      userId: session.userId,
      name: parsed.data.name,
      description: parsed.data.description || null,
      initialBalance: initialBalanceCents,
      initialBalanceDate: parsed.data.initialBalanceDate || null,
    })
    .run();

  revalidatePath('/settings');
  revalidatePath('/');
  return { success: true };
}

export async function toggleArchiveAccountAction(
  id: number,
  isArchived: boolean
) {
  const session = await requireSession();
  db.update(accounts)
    .set({ isArchived: !isArchived })
    .where(and(eq(accounts.id, id), eq(accounts.userId, session.userId)))
    .run();

  revalidatePath('/settings');
  revalidatePath('/transactions');
}

// --- CATEGORIES ---
const categorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(60),
  type: z.enum(['income', 'expense']),
  parentId: z.string().optional(),
});

export async function createCategoryAction(
  _prev: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  const session = await requireSession();
  const parsed = categorySchema.safeParse({
    name: formData.get('name'),
    type: formData.get('type'),
    parentId: formData.get('parentId') || undefined,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || 'Invalid category data',
    };
  }

  const parentIdNum =
    parsed.data.parentId && parsed.data.parentId !== 'none'
      ? Number(parsed.data.parentId)
      : null;

  if (parentIdNum !== null && !ownsCategory(session.userId, parentIdNum)) {
    return { error: 'Invalid parent category' };
  }

  db.insert(categories)
    .values({
      userId: session.userId,
      name: parsed.data.name,
      type: parsed.data.type,
      parentId: parentIdNum,
    })
    .run();

  revalidatePath('/settings');
  revalidatePath('/transactions');
  return { success: true };
}

export async function toggleArchiveCategoryAction(
  id: number,
  isArchived: boolean
) {
  const session = await requireSession();
  db.update(categories)
    .set({ isArchived: !isArchived })
    .where(and(eq(categories.id, id), eq(categories.userId, session.userId)))
    .run();

  revalidatePath('/settings');
  revalidatePath('/transactions');
}

// --- TAGS ---
const tagSchema = z.object({
  name: z.string().trim().min(1, 'Tag name is required').max(40),
});

export async function createTagAction(
  _prev: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  const session = await requireSession();
  const parsed = tagSchema.safeParse({
    name: formData.get('name'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid tag name' };
  }

  // Normalize tag name (remove leading # if user typed it, lowercase)
  const cleanName = parsed.data.name.replace(/^#/, '').toLowerCase();

  try {
    db.insert(tags)
      .values({
        userId: session.userId,
        name: cleanName,
      })
      .run();
  } catch {
    return { error: 'This tag already exists' };
  }

  revalidatePath('/settings');
  revalidatePath('/transactions');
  return { success: true };
}

export async function deleteTagAction(id: number) {
  const session = await requireSession();
  db.delete(tags)
    .where(and(eq(tags.id, id), eq(tags.userId, session.userId)))
    .run();

  revalidatePath('/settings');
  revalidatePath('/transactions');
}

export async function renameAccountAction(
  id: number,
  name: string
): Promise<ActionResult> {
  const session = await requireSession();
  const cleanName = name.trim();
  if (!cleanName || cleanName.length > 50) {
    return { error: 'Account name must be between 1 and 50 characters' };
  }

  db.update(accounts)
    .set({ name: cleanName })
    .where(and(eq(accounts.id, id), eq(accounts.userId, session.userId)))
    .run();

  revalidatePath('/settings');
  revalidatePath('/transactions');
  revalidatePath('/');
  return { success: true };
}

export async function renameCategoryAction(
  id: number,
  name: string
): Promise<ActionResult> {
  const session = await requireSession();
  const cleanName = name.trim();
  if (!cleanName || cleanName.length > 60) {
    return { error: 'Category name must be between 1 and 60 characters' };
  }

  db.update(categories)
    .set({ name: cleanName })
    .where(and(eq(categories.id, id), eq(categories.userId, session.userId)))
    .run();

  revalidatePath('/settings');
  revalidatePath('/transactions');
  revalidatePath('/');
  return { success: true };
}

export async function renameTagAction(
  id: number,
  name: string
): Promise<ActionResult> {
  const session = await requireSession();
  const cleanName = name.trim().replace(/^#/, '').toLowerCase();
  if (!cleanName || cleanName.length > 40) {
    return { error: 'Tag name must be between 1 and 40 characters' };
  }

  try {
    db.update(tags)
      .set({ name: cleanName })
      .where(and(eq(tags.id, id), eq(tags.userId, session.userId)))
      .run();
  } catch {
    return { error: 'This tag already exists' };
  }

  revalidatePath('/settings');
  revalidatePath('/transactions');
  return { success: true };
}

const profileSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, 'Username must be at least 2 characters')
    .max(40, 'Username must be at most 40 characters'),
  avatarUrl: z.string().trim().optional(),
});

export async function updateProfileAction(
  _prev: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  const session = await requireSession();

  const rawUsername = formData.get('username');
  const rawAvatarUrl = (formData.get('avatarUrl') as string) || '';

  const parsed = profileSchema.safeParse({
    username: rawUsername,
    avatarUrl: rawAvatarUrl,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || 'Invalid profile data',
    };
  }

  if (
    rawAvatarUrl &&
    !rawAvatarUrl.startsWith('http://') &&
    !rawAvatarUrl.startsWith('https://') &&
    !rawAvatarUrl.startsWith('data:image/')
  ) {
    return { error: 'Invalid image format' };
  }

  try {
    db.update(users)
      .set({
        username: parsed.data.username,
        avatarUrl: rawAvatarUrl || null,
      })
      .where(eq(users.id, session.userId))
      .run();
  } catch {
    return { error: 'Username already taken' };
  }

  revalidatePath('/settings');
  revalidatePath('/');
  return { success: true };
}