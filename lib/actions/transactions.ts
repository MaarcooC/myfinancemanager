'use server';

import { randomUUID } from 'crypto';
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

function parseTransaction(userId: number, formData: FormData) {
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
    !ownsAccount(userId, accountId) ||
    (categoryIdNum !== null && !ownsCategory(userId, categoryIdNum)) ||
    !ownsTags(userId, tagIds)
  ) {
    return { error: 'Invalid account, category or tag' };
  }

  return {
    values: {
      accountId,
      categoryId: categoryIdNum,
      date,
      description,
      amount: amountCents,
    },
    tagIds,
  };
}

function revalidateMoney() {
  revalidatePath('/transactions');
  revalidatePath('/');
}

export async function createTransactionAction(
  _prev: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  const session = await requireSession();
  const input = parseTransaction(session.userId, formData);
  if (!input.values) return { error: input.error };

  db.transaction((tx) => {
    const created = tx
      .insert(transactions)
      .values({ userId: session.userId, ...input.values })
      .returning({ id: transactions.id })
      .get();

    if (input.tagIds.length > 0) {
      tx.insert(transactionTags)
        .values(
          input.tagIds.map((tagId) => ({ transactionId: created.id, tagId }))
        )
        .run();
    }
  });

  revalidateMoney();
  return { success: true };
}

export async function updateTransactionAction(
  _prev: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  const session = await requireSession();
  const id = Number(formData.get('id'));
  const owned = and(
    eq(transactions.id, id),
    eq(transactions.userId, session.userId)
  );

  const existing = db.select().from(transactions).where(owned).get();
  // Transfers have two sides and are edited through saveTransferAction
  if (!existing || existing.transferId) return { error: 'Transaction not found' };

  const input = parseTransaction(session.userId, formData);
  if (!input.values) return { error: input.error };

  try {
    db.transaction((tx) => {
      tx.update(transactions).set(input.values).where(owned).run();
      tx.delete(transactionTags)
        .where(eq(transactionTags.transactionId, id))
        .run();
      if (input.tagIds.length > 0) {
        tx.insert(transactionTags)
          .values(input.tagIds.map((tagId) => ({ transactionId: id, tagId })))
          .run();
      }
    });
  } catch {
    // Unique index on (recurring_id, date)
    return {
      error: 'This subscription already has a payment recorded on that date',
    };
  }

  revalidateMoney();
  return { success: true };
}

const transferSchema = z
  .object({
    amount: transactionSchema.shape.amount,
    date: transactionSchema.shape.date,
    description: z.string().trim().max(120),
    fromAccountId: z.coerce.number().int().positive('Please select an account'),
    toAccountId: z.coerce.number().int().positive('Please select an account'),
    transferId: z.string().optional(),
  })
  .refine((t) => t.fromAccountId !== t.toAccountId, {
    message: 'Choose two different accounts',
  });

// A transfer is stored as two rows (money out, money in) sharing a transferId,
// so account balances work unchanged while income and expense totals skip it.
export async function saveTransferAction(
  _prev: ActionResult | undefined,
  formData: FormData
): Promise<ActionResult> {
  const session = await requireSession();
  const parsed = transferSchema.safeParse({
    amount: formData.get('amount'),
    date: formData.get('date'),
    description: formData.get('description') ?? '',
    fromAccountId: formData.get('fromAccountId'),
    toAccountId: formData.get('toAccountId'),
    transferId: formData.get('transferId') || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid transfer data' };
  }

  const { amount, date, fromAccountId, toAccountId, transferId } = parsed.data;
  const cents = Math.round(amount * 100);

  if (
    !ownsAccount(session.userId, fromAccountId) ||
    !ownsAccount(session.userId, toAccountId)
  ) {
    return { error: 'Invalid account' };
  }

  const base = {
    userId: session.userId,
    date,
    description: parsed.data.description || 'Transfer',
  };
  const id = transferId ?? randomUUID();

  const saved = db.transaction((tx) => {
    if (transferId) {
      const removed = tx
        .delete(transactions)
        .where(
          and(
            eq(transactions.transferId, transferId),
            eq(transactions.userId, session.userId)
          )
        )
        .run();
      if (removed.changes === 0) return false;
    }

    tx.insert(transactions)
      .values([
        { ...base, transferId: id, accountId: fromAccountId, amount: -cents },
        { ...base, transferId: id, accountId: toAccountId, amount: cents },
      ])
      .run();
    return true;
  });

  if (!saved) return { error: 'Transfer not found' };

  revalidateMoney();
  return { success: true };
}

export async function deleteTransactionAction(id: number) {
  const session = await requireSession();
  const mine = eq(transactions.userId, session.userId);

  const existing = db
    .select({ transferId: transactions.transferId })
    .from(transactions)
    .where(and(eq(transactions.id, id), mine))
    .get();
  if (!existing) return;

  // Deleting one side of a transfer removes both
  db.delete(transactions)
    .where(
      and(
        existing.transferId
          ? eq(transactions.transferId, existing.transferId)
          : eq(transactions.id, id),
        mine
      )
    )
    .run();

  revalidateMoney();
}
