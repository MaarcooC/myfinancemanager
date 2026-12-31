import { asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import {
  accounts,
  categories,
  tags,
  transactions,
  transactionTags,
} from '@/db/schema';
import { requireSession } from '@/lib/auth';
import { transferSides } from '@/lib/transfers';
import {
  OverviewClient,
  type OverviewAccount,
  type OverviewCategory,
  type OverviewTag,
  type OverviewTransaction,
} from '@/components/dashboard/overview-client';

export default async function DashboardPage() {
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

  const userTags = db
    .select()
    .from(tags)
    .where(eq(tags.userId, session.userId))
    .orderBy(asc(tags.name))
    .all();

  const rawTransactions = db
    .select()
    .from(transactions)
    .where(eq(transactions.userId, session.userId))
    .orderBy(desc(transactions.date), desc(transactions.id))
    .all();

  const accountMap = new Map(userAccounts.map((a) => [a.id, a.name]));
  const categoryMap = new Map(userCategories.map((c) => [c.id, c]));
  const tagMap = new Map(userTags.map((t) => [t.id, t]));

  // Load tags for all user transactions in one query
  const txIds = rawTransactions.map((t) => t.id);
  const txTagsMap = new Map<number, { id: number; name: string }[]>();

  if (txIds.length > 0) {
    const links = db
      .select()
      .from(transactionTags)
      .where(inArray(transactionTags.transactionId, txIds))
      .all();

    for (const link of links) {
      const tag = tagMap.get(link.tagId);
      if (!tag) continue;
      const list = txTagsMap.get(link.transactionId) ?? [];
      list.push({ id: tag.id, name: tag.name });
      txTagsMap.set(link.transactionId, list);
    }
  }

  // Calculate current balance per account (initial + sum of all transactions)
  const accountById = new Map(userAccounts.map((a) => [a.id, a]));

  // Calculate current balance per account (initial + transactions on/after initialBalanceDate)
  const txSumByAccount = new Map<number, number>();
  for (const tx of rawTransactions) {
    const acc = accountById.get(tx.accountId);
    if (acc?.initialBalanceDate && tx.date < acc.initialBalanceDate) {
      continue;
    }
    const prev = txSumByAccount.get(tx.accountId) ?? 0;
    txSumByAccount.set(tx.accountId, prev + tx.amount);
  }

  const transfers = transferSides(rawTransactions, accountMap);

  const overviewAccounts: OverviewAccount[] = userAccounts.map((acc) => ({
    id: acc.id,
    name: acc.name,
    initialBalance: acc.initialBalance,
    currentBalance: acc.initialBalance + (txSumByAccount.get(acc.id) ?? 0),
    isArchived: acc.isArchived,
  }));

  const overviewCategories: OverviewCategory[] = userCategories.map((c) => ({
    id: c.id,
    name: c.name,
    type: c.type,
    parentId: c.parentId,
  }));

  const overviewTags: OverviewTag[] = userTags.map((t) => ({
    id: t.id,
    name: t.name,
  }));

  const overviewTransactions: OverviewTransaction[] = rawTransactions.map(
    (tx) => {
      const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
      const parentCat =
        cat && cat.parentId ? categoryMap.get(cat.parentId) : undefined;

      return {
        id: tx.id,
        date: tx.date,
        description: tx.description,
        amount: tx.amount,
        accountId: tx.accountId,
        accountName: accountMap.get(tx.accountId) ?? 'Unknown',
        categoryId: tx.categoryId,
        parentCategoryId: cat?.parentId ?? null,
        topCategoryName: parentCat?.name ?? cat?.name ?? 'Uncategorized',
        categoryName: cat?.name ?? 'Uncategorized',
        tags: txTagsMap.get(tx.id) ?? [],
        transfer: tx.transferId
          ? (transfers.get(tx.transferId) ?? null)
          : null,
      };
    }
  );

  return (
    <OverviewClient
      transactions={overviewTransactions}
      accounts={overviewAccounts}
      categories={overviewCategories}
      tags={overviewTags}
    />
  );
}