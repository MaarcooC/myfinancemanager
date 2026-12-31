'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/db';
import { recurringTransactions } from '@/db/schema';
import { requireSession } from '@/lib/auth';
import { advanceDate, dayOfMonth } from '@/lib/dates';
import {
  clampToday,
  recordDuePayments,
  recordOccurrence,
} from '@/lib/recurring';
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
      anchorDay: dayOfMonth(nextDueDate),
      isActive: true,
    })
    .run();

  revalidatePath('/subscriptions');
  return { success: true };
}

export async function toggleSubscriptionActiveAction(
  id: number,
  isActive: boolean,
  today: string
) {
  const session = await requireSession();
  const owned = and(
    eq(recurringTransactions.id, id),
    eq(recurringTransactions.userId, session.userId)
  );
  const sub = db.select().from(recurringTransactions).where(owned).get();
  if (!sub) return;

  // Resuming skips the dates that fell during the pause, so they are not
  // recorded as if they had been paid
  let { nextDueDate } = sub;
  const anchorDay = sub.anchorDay ?? dayOfMonth(nextDueDate);
  if (!isActive) {
    const limit = clampToday(today);
    while (nextDueDate < limit) {
      nextDueDate = advanceDate(nextDueDate, sub.frequency, anchorDay);
    }
  }

  db.update(recurringTransactions)
    .set({ isActive: !isActive, nextDueDate, anchorDay })
    .where(owned)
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

  recordOccurrence(sub);

  revalidatePath('/subscriptions');
  revalidatePath('/transactions');
  revalidatePath('/');
}

// Called when the app is opened, with the browser's local date
export async function recordDuePaymentsAction(today: string): Promise<number> {
  const session = await requireSession();
  const recorded = recordDuePayments(session.userId, clampToday(today));
  if (recorded > 0) revalidatePath('/', 'layout');
  return recorded;
}
