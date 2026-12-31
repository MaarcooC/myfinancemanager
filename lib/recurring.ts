import { and, eq, lte } from 'drizzle-orm';
import { db } from '@/db';
import {
  accounts,
  recurringTransactions,
  transactions,
  type RecurringTransaction,
} from '@/db/schema';
import { advanceDate, dayOfMonth, localToday } from '@/lib/dates';

// Upper bound per rule and per run, in case of a mistyped year in the due date
const MAX_CATCH_UP = 1000;

// The browser's date is used so "today" follows the user's timezone, but it is
// never allowed to run more than one day ahead of the server.
export function clampToday(today: string): string {
  const tomorrow = localToday(new Date(Date.now() + 24 * 60 * 60 * 1000));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return localToday();
  return today > tomorrow ? tomorrow : today;
}

// Records the payment for the current due date and moves the rule forward.
export function recordOccurrence(sub: RecurringTransaction) {
  const anchorDay = sub.anchorDay ?? dayOfMonth(sub.nextDueDate);
  const nextDueDate = advanceDate(sub.nextDueDate, sub.frequency, anchorDay);

  const inserted = db.transaction((tx) => {
    // The unique index on (recurring_id, date) makes this safe to repeat
    const result = tx
      .insert(transactions)
      .values({
        userId: sub.userId,
        accountId: sub.accountId,
        categoryId: sub.categoryId,
        recurringId: sub.id,
        date: sub.nextDueDate,
        description: sub.description,
        amount: sub.amount,
      })
      .onConflictDoNothing()
      .run();

    tx.update(recurringTransactions)
      .set({ nextDueDate, anchorDay })
      .where(eq(recurringTransactions.id, sub.id))
      .run();

    return result.changes;
  });

  return { inserted, next: { ...sub, nextDueDate, anchorDay } };
}

export function recordDuePayments(userId: number, today: string): number {
  const due = db
    .select({ rule: recurringTransactions })
    .from(recurringTransactions)
    .innerJoin(accounts, eq(accounts.id, recurringTransactions.accountId))
    .where(
      and(
        eq(recurringTransactions.userId, userId),
        eq(recurringTransactions.isActive, true),
        eq(accounts.isArchived, false),
        lte(recurringTransactions.nextDueDate, today)
      )
    )
    .all();

  let recorded = 0;
  for (const { rule } of due) {
    let current = rule;
    for (let i = 0; i < MAX_CATCH_UP && current.nextDueDate <= today; i++) {
      const { inserted, next } = recordOccurrence(current);
      recorded += inserted;
      current = next;
    }
  }
  return recorded;
}
