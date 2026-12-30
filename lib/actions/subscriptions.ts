'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/db';
import { recurringTransactions, transactions } from '@/db/schema';
import { requireSession } from '@/lib/auth';
import { ownsAccount, ownsCategory } from '@/lib/ownership';

export type ActionResult = {
  error?: string;
  success?: boolean;
};

const subscriptionSchema = z.object({
  type: z.enum(['expense', 'income']),
  description: z.string().trim().min(1, 'Description is required').max(120),
  amount: z.coerce
    .number()
    .finite()
    .positive('Amount must be greater than 0'),
  frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
  nextDueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format'),
  accountId: z.coerce.number().int().positive('Please select an account'),
  categoryId: z.string().optional(),
});

function advanceDate(
  isoDate: string,
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly'
): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (frequency === 'daily') date.setUTCDate(date.getUTCDate() + 1);
  if (frequency === 'weekly') date.setUTCDate(date.getUTCDate() + 7);
  if (frequency === 'monthly') date.setUTCMonth(date.getUTCMonth() + 1);
  if (frequency === 'yearly') date.setUTCFullYear(date.getUTCFullYear() + 1);

  return date.toISOString().split('T')[0];
}

export async function createSubscriptionAction(
  _prev: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  const session = await requireSession();

  const parsed = subscriptionSchema.safeParse({
    type: formData.get('type'),
    description: formData.get('description'),
    amount: formData.get('amount'),
    frequency: formData.get('frequency'),
    nextDueDate: formData.get('nextDueDate'),
    accountId: formData.get('accountId'),
    categoryId: formData.get('categoryId') || undefined,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || 'Invalid subscription data',
    };
  }

  const {
    type,
    description,
    amount,
    frequency,
    nextDueDate,
    accountId,
    categoryId,
  } = parsed.data;

  const amountCents =
    type === 'expense'
      ? -Math.round(amount * 100)
      : Math.round(amount * 100);

  const categoryIdNum =
    categoryId && categoryId !== 'none' ? Number(categoryId) : null;

  if (
    !ownsAccount(session.userId, accountId) ||
    (categoryIdNum !== null && !ownsCategory(session.userId, categoryIdNum))
  ) {
    return { error: 'Invalid account or category' };
  }

  db.insert(recurringTransactions)
    .values({
      userId: session.userId,
      accountId,
      categoryId: categoryIdNum,
      description,
      amount: amountCents,
      frequency,
      nextDueDate,
      isActive: true,
    })
    .run();

  revalidatePath('/subscriptions');
  return { success: true };
}

export async function toggleSubscriptionActiveAction(
  id: number,
  isActive: boolean
) {
  const session = await requireSession();

  db.update(recurringTransactions)
    .set({ isActive: !isActive })
    .where(
      and(
        eq(recurringTransactions.id, id),
        eq(recurringTransactions.userId, session.userId)
      )
    )
    .run();

  revalidatePath('/subscriptions');
}

export async function deleteSubscriptionAction(id: number) {
  const session = await requireSession();

  db.delete(recurringTransactions)
    .where(
      and(
        eq(recurringTransactions.id, id),
        eq(recurringTransactions.userId, session.userId)
      )
    )
    .run();

  revalidatePath('/subscriptions');
}

export async function recordSubscriptionPaymentAction(id: number) {
  const session = await requireSession();

  const sub = db
    .select()
    .from(recurringTransactions)
    .where(
      and(
        eq(recurringTransactions.id, id),
        eq(recurringTransactions.userId, session.userId)
      )
    )
    .get();

  if (!sub) return;

  // Insert the real transaction for the current due date (ignoring duplicates if already recorded for that date)
  try {
    db.insert(transactions)
      .values({
        userId: session.userId,
        accountId: sub.accountId,
        categoryId: sub.categoryId,
        recurringId: sub.id,
        date: sub.nextDueDate,
        description: sub.description,
        amount: sub.amount,
      })
      .run();
  } catch {
    // Already recorded for this recurring_id + date
  }

  const nextDate = advanceDate(sub.nextDueDate, sub.frequency);

  db.update(recurringTransactions)
    .set({ nextDueDate: nextDate })
    .where(
      and(
        eq(recurringTransactions.id, id),
        eq(recurringTransactions.userId, session.userId)
      )
    )
    .run();

  revalidatePath('/subscriptions');
  revalidatePath('/transactions');
  revalidatePath('/');
}