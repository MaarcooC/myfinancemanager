'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/db';
import { transactions, transactionTags } from '@/db/schema';
import { requireSession } from '@/lib/auth';
import { ownsAccount, ownsCategory, ownsTags } from '@/lib/ownership';

export type ActionResult = {
  error?: string;
  success?: boolean;
};

const transactionSchema = z.object({
  type: z.enum(['expense', 'income']),
  amount: z.coerce
    .number()
    .finite()
    .positive('Amount must be greater than 0'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format'),
  description: z.string().trim().min(1, 'Description is required').max(120),
  accountId: z.coerce.number().int().positive('Please select an account'),
  categoryId: z.string().optional(),
});

export async function createTransactionAction(
  _prev: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  const session = await requireSession();

  const parsed = transactionSchema.safeParse({
    type: formData.get('type'),
    amount: formData.get('amount'),
    date: formData.get('date'),
    description: formData.get('description'),
    accountId: formData.get('accountId'),
    categoryId: formData.get('categoryId') || undefined,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message || 'Invalid transaction data',
    };
  }

  const { type, amount, date, description, accountId, categoryId } =
    parsed.data;

  // Store amount as integer cents (negative for expense, positive for income)
  const amountCents =
    type === 'expense'
      ? -Math.round(amount * 100)
      : Math.round(amount * 100);

  const categoryIdNum =
    categoryId && categoryId !== 'none' ? Number(categoryId) : null;

  // Selected tag IDs from checkboxes
  const tagIds = [
    ...new Set(
      formData
        .getAll('tagIds')
        .map((v) => Number(v))
        .filter((n) => Number.isInteger(n) && n > 0)
    ),
  ];

  if (
    !ownsAccount(session.userId, accountId) ||
    (categoryIdNum !== null && !ownsCategory(session.userId, categoryIdNum)) ||
    !ownsTags(session.userId, tagIds)
  ) {
    return { error: 'Invalid account, category or tag' };
  }

  const [created] = db
    .insert(transactions)
    .values({
      userId: session.userId,
      accountId,
      categoryId: categoryIdNum,
      date,
      description,
      amount: amountCents,
    })
    .returning({ id: transactions.id })
    .all();

  if (created && tagIds.length > 0) {
    db.insert(transactionTags)
      .values(
        tagIds.map((tagId) => ({
          transactionId: created.id,
          tagId,
        }))
      )
      .run();
  }

  revalidatePath('/transactions');
  revalidatePath('/');
  return { success: true };
}

export async function deleteTransactionAction(id: number) {
  const session = await requireSession();

  db.delete(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, session.userId)))
    .run();

  revalidatePath('/transactions');
  revalidatePath('/');
}