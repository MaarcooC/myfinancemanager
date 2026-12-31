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
  TransactionsClient,
  type TransactionRow,
} from '@/components/transactions/transactions-client';

export default async function TransactionsPage() {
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

  // Build quick lookup maps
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

  const transfers = transferSides(rawTransactions, accountMap);

  const rows: TransactionRow[] = rawTransactions.map((tx) => {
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
      categoryName: cat?.name ?? null,
      parentCategoryName: parentCat?.name ?? null,
      tags: txTagsMap.get(tx.id) ?? [],
      transfer: tx.transferId ? (transfers.get(tx.transferId) ?? null) : null,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-100">
          Transactions
        </h2>
        <p className="text-sm text-slate-400">
          Add, filter, and manage your income and expenses
        </p>
      </div>

      <TransactionsClient
        transactions={rows}
        accounts={userAccounts}
        categories={userCategories}
        tags={userTags}
      />
    </div>
  );
}