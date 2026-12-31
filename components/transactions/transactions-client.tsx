'use client';

import { useMemo, useState } from 'react';
import {
  Pencil,
  Trash2,
  Search,
  Filter,
} from 'lucide-react';
import type { Account, Category, Tag } from '@/db/schema';
import { deleteTransactionAction } from '@/lib/actions/transactions';
import { TransactionForm } from '@/components/transactions/transaction-form';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export type TransactionRow = {
  id: number;
  date: string;
  description: string;
  amount: number; // cents
  accountId: number;
  accountName: string;
  categoryId: number | null;
  categoryName: string | null;
  parentCategoryName: string | null;
  tags: { id: number; name: string }[];
  transfer: {
    id: string;
    fromAccountId: number;
    toAccountId: number;
    fromName: string;
    toName: string;
  } | null;
};

type FilterType = 'all' | 'expense' | 'income' | 'transfer';

type Props = {
  transactions: TransactionRow[];
  accounts: Account[];
  categories: Category[];
  tags: Tag[];
};

function formatCurrency(cents: number) {
  const formatted = (Math.abs(cents) / 100).toLocaleString('it-IT', {
    style: 'currency',
    currency: 'EUR',
  });
  return cents < 0 ? `- ${formatted}` : `+ ${formatted}`;
}

export function TransactionsClient({
  transactions,
  accounts,
  categories,
  tags,
}: Props) {
  const [editing, setEditing] = useState<TransactionRow | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAccount, setFilterAccount] = useState('all');
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [filterTag, setFilterTag] = useState('all');

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      // With no account selected, show each transfer once (the outgoing side)
      if (tx.transfer && filterAccount === 'all' && tx.amount > 0) return false;
      if (
        searchQuery &&
        !tx.description.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !(tx.categoryName || '')
          .toLowerCase()
          .includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      if (filterAccount !== 'all' && tx.accountId !== Number(filterAccount)) {
        return false;
      }
      if (filterType === 'transfer' && !tx.transfer) return false;
      if (filterType === 'expense' && (tx.transfer || tx.amount >= 0)) {
        return false;
      }
      if (filterType === 'income' && (tx.transfer || tx.amount < 0)) {
        return false;
      }
      if (
        filterTag !== 'all' &&
        !tx.tags.some((t) => t.id === Number(filterTag))
      ) {
        return false;
      }
      return true;
    });
  }, [transactions, searchQuery, filterAccount, filterType, filterTag]);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* --- ADD TRANSACTION FORM --- */}
      <Card className="border-slate-800 bg-slate-900/70 lg:col-span-1 h-fit">
        <CardHeader>
          <CardTitle className="text-lg text-slate-100">
            Add Transaction
          </CardTitle>
          <CardDescription className="text-slate-400">
            Record an income, expense or transfer
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TransactionForm
            accounts={accounts}
            categories={categories}
            tags={tags}
          />
        </CardContent>
      </Card>

      {/* --- TRANSACTIONS LIST & FILTERS --- */}
      <Card className="border-slate-800 bg-slate-900/70 lg:col-span-2">
        <CardHeader className="space-y-4">
          <div>
            <CardTitle className="text-lg text-slate-100">
              Recent Transactions
            </CardTitle>
            <CardDescription className="text-slate-400">
              {filteredTransactions.length} transaction
              {filteredTransactions.length === 1 ? '' : 's'} shown
            </CardDescription>
          </div>

          {/* Filter Bar */}
          <div className="grid gap-2 sm:grid-cols-4">
            <div className="relative sm:col-span-1">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-500" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                className="border-slate-700 bg-slate-950/60 pl-8 text-sm text-slate-100 placeholder:text-slate-500"
              />
            </div>

            <select
              value={filterType}
              onChange={(e) =>
                setFilterType(e.target.value as FilterType)
              }
              className="flex h-9 w-full rounded-md border border-slate-700 bg-slate-950/60 px-3 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All types</option>
              <option value="expense">Expenses only</option>
              <option value="income">Income only</option>
              <option value="transfer">Transfers only</option>
            </select>

            <select
              value={filterAccount}
              onChange={(e) => setFilterAccount(e.target.value)}
              className="flex h-9 w-full rounded-md border border-slate-700 bg-slate-950/60 px-3 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All accounts</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </select>

            <select
              value={filterTag}
              onChange={(e) => setFilterTag(e.target.value)}
              className="flex h-9 w-full rounded-md border border-slate-700 bg-slate-950/60 px-3 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All tags</option>
              {tags.map((tag) => (
                <option key={tag.id} value={tag.id}>
                  #{tag.name}
                </option>
              ))}
            </select>
          </div>
        </CardHeader>

        <CardContent>
          {filteredTransactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 py-12 text-center">
              <Filter className="mb-2 h-6 w-6 text-slate-600" />
              <p className="text-sm text-slate-400">No transactions found.</p>
              <p className="mt-1 text-xs text-slate-500">
                Add your first transaction using the form on the left.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-500">
                    <th className="pb-3 pr-4 font-medium">Date</th>
                    <th className="pb-3 pr-4 font-medium">Description</th>
                    <th className="pb-3 pr-4 font-medium">Category</th>
                    <th className="pb-3 pr-4 font-medium">Account</th>
                    <th className="pb-3 pr-4 text-right font-medium">Amount</th>
                    <th className="pb-3 w-20"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className="transition-colors hover:bg-slate-800/30"
                    >
                      <td className="whitespace-nowrap py-3 pr-4 text-slate-400">
                        {tx.date}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-100">
                          {tx.description}
                        </div>
                        {tx.tags.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {tx.tags.map((tag) => (
                              <span
                                key={tag.id}
                                className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-medium text-blue-400"
                              >
                                #{tag.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap py-3 pr-4 text-slate-300">
                        {tx.categoryName ? (
                          <span>
                            {tx.parentCategoryName && (
                              <span className="text-slate-500">
                                {tx.parentCategoryName} /{' '}
                              </span>
                            )}
                            {tx.categoryName}
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap py-3 pr-4 text-slate-400">
                        {tx.transfer
                          ? `${tx.transfer.fromName} → ${tx.transfer.toName}`
                          : tx.accountName}
                      </td>
                      <td
                        className={`whitespace-nowrap py-3 pr-4 text-right font-semibold ${
                          tx.transfer && filterAccount === 'all'
                            ? 'text-slate-300'
                            : tx.amount < 0
                              ? 'text-rose-400'
                              : 'text-emerald-400'
                        }`}
                      >
                        {tx.transfer && filterAccount === 'all'
                          ? formatCurrency(Math.abs(tx.amount)).slice(2)
                          : formatCurrency(tx.amount)}
                      </td>
                      <td className="whitespace-nowrap py-3 text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Edit transaction"
                          onClick={() => setEditing(tx)}
                          className="h-8 w-8 text-slate-500 hover:bg-blue-500/10 hover:text-blue-400"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Delete transaction"
                          onClick={() => deleteTransactionAction(tx.id)}
                          className="h-8 w-8 text-slate-500 hover:bg-red-500/10 hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <DialogContent className="dark max-h-[90vh] overflow-y-auto border border-slate-800 bg-slate-900 text-slate-100 sm:max-w-md">
          <DialogTitle>
            Edit {editing?.transfer ? 'transfer' : 'transaction'}
          </DialogTitle>
          {editing && (
            <TransactionForm
              key={editing.id}
              accounts={accounts}
              categories={categories}
              tags={tags}
              initial={editing}
              onSaved={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}