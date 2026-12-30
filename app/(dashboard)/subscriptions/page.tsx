import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { accounts, categories, recurringTransactions } from '@/db/schema';
import { requireSession } from '@/lib/auth';
import {
  SubscriptionsClient,
  type SubscriptionRow,
} from '@/components/subscriptions/subscriptions-client';

export default async function SubscriptionsPage() {
  const session = await requireSession();

  const userAccounts = db
    .select()
    .from(accounts)
    .where(eq(accounts.userId, session.userId))
    .orderBy(asc(accounts.name))
    .all();

  const userCategories = db
    .select()
    .from(categories)
    .where(eq(categories.userId, session.userId))
    .orderBy(asc(categories.name))
    .all();

  const rawSubs = db
    .select()
    .from(recurringTransactions)
    .where(eq(recurringTransactions.userId, session.userId))
    .orderBy(asc(recurringTransactions.nextDueDate))
    .all();

  const accountMap = new Map(userAccounts.map((a) => [a.id, a.name]));
  const categoryMap = new Map(userCategories.map((c) => [c.id, c]));

  const rows: SubscriptionRow[] = rawSubs.map((sub) => {
    const cat = sub.categoryId ? categoryMap.get(sub.categoryId) : undefined;
    const parentCat =
      cat && cat.parentId ? categoryMap.get(cat.parentId) : undefined;

    return {
      id: sub.id,
      description: sub.description,
      amount: sub.amount,
      frequency: sub.frequency,
      nextDueDate: sub.nextDueDate,
      isActive: sub.isActive,
      accountId: sub.accountId,
      accountName: accountMap.get(sub.accountId) ?? 'Unknown',
      categoryId: sub.categoryId,
      categoryName: cat?.name ?? null,
      parentCategoryName: parentCat?.name ?? null,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-100">
          Subscriptions
        </h2>
        <p className="text-sm text-slate-400">
          Manage recurring expenses, income, and upcoming due dates
        </p>
      </div>

      <SubscriptionsClient
        subscriptions={rows}
        accounts={userAccounts}
        categories={userCategories}
      />
    </div>
  );
}