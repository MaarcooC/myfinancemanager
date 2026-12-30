'use client';

import { useActionState, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Search,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Filter,
} from 'lucide-react';
import type { Account, Category, Tag } from '@/db/schema';
import {
  createTransactionAction,
  deleteTransactionAction,
} from '@/lib/actions/transactions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
};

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
  const [state, action, isPending] = useActionState(
    createTransactionAction,
    undefined
  );

  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [selectedTags, setSelectedTags] = useState<number[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAccount, setFilterAccount] = useState('all');
  const [filterType, setFilterType] = useState<'all' | 'expense' | 'income'>(
    'all'
  );
  const [filterTag, setFilterTag] = useState('all');

  const today = new Date().toISOString().split('T')[0];

  const activeAccounts = accounts.filter((a) => !a.isArchived);
  const activeCategories = categories.filter(
    (c) => !c.isArchived && c.type === txType
  );
  const parentCategories = activeCategories.filter((c) => c.parentId === null);
  const getChildren = (parentId: number) =>
    activeCategories.filter((c) => c.parentId === parentId);

  const toggleTag = (tagId: number) => {
    setSelectedTags((prev) =>
      prev.includes(tagId)
        ? prev.filter((id) => id !== tagId)
        : [...prev, tagId]
    );
  };

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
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
      if (filterType === 'expense' && tx.amount >= 0) return false;
      if (filterType === 'income' && tx.amount < 0) return false;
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
            Record a new income or expense
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={action} className="space-y-4">
            {state?.error && (
              <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{state.error}</span>
              </div>
            )}

            {/* Type Toggle */}
            <input type="hidden" name="type" value={txType} />
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-950/60 p-1">
              <button
                type="button"
                onClick={() => setTxType('expense')}
                className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-sm font-medium transition-colors ${
                  txType === 'expense'
                    ? 'bg-rose-500/20 text-rose-400 ring-1 ring-rose-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ArrowDownRight className="h-4 w-4" />
                Expense
              </button>
              <button
                type="button"
                onClick={() => setTxType('income')}
                className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-sm font-medium transition-colors ${
                  txType === 'income'
                    ? 'bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/30'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ArrowUpRight className="h-4 w-4" />
                Income
              </button>
            </div>

            {/* Amount & Date */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="tx-amount" className="text-slate-300">
                  Amount (€)
                </Label>
                <Input
                  id="tx-amount"
                  name="amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  required
                  className="border-slate-700 bg-slate-950/60 text-slate-100 placeholder:text-slate-500"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="tx-date" className="text-slate-300">
                  Date
                </Label>
                <Input
                  id="tx-date"
                  name="date"
                  type="date"
                  defaultValue={today}
                  required
                  className="border-slate-700 bg-slate-950/60 text-slate-100"
                />
              </div>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="tx-desc" className="text-slate-300">
                Description
              </Label>
              <Input
                id="tx-desc"
                name="description"
                placeholder="e.g. Ryanair flight, Dinner, Salary"
                required
                className="border-slate-700 bg-slate-950/60 text-slate-100 placeholder:text-slate-500"
              />
            </div>

            {/* Account */}
            <div className="space-y-2">
              <Label htmlFor="tx-account" className="text-slate-300">
                Account
              </Label>
              <select
                id="tx-account"
                name="accountId"
                required
                defaultValue={activeAccounts[0]?.id ?? ''}
                className="flex h-9 w-full rounded-md border border-slate-700 bg-slate-950/60 px-3 py-1 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {activeAccounts.length === 0 ? (
                  <option value="">No accounts (add in Settings)</option>
                ) : (
                  activeAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Category (hierarchical) */}
            <div className="space-y-2">
              <Label htmlFor="tx-category" className="text-slate-300">
                Category
              </Label>
              <select
                id="tx-category"
                name="categoryId"
                defaultValue="none"
                className="flex h-9 w-full rounded-md border border-slate-700 bg-slate-950/60 px-3 py-1 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="none">Uncategorized</option>
                {parentCategories.map((parent) => {
                  const children = getChildren(parent.id);
                  return (
                    <optgroup key={parent.id} label={parent.name}>
                      <option value={parent.id}>{parent.name}</option>
                      {children.map((child) => (
                        <option key={child.id} value={child.id}>
                          ↳ {child.name}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </div>

            {/* Tags Multi-Select */}
            {tags.length > 0 && (
              <div className="space-y-2">
                <Label className="text-slate-300">Tags (optional)</Label>
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag) => {
                    const isSelected = selectedTags.includes(tag.id);
                    return (
                      <label
                        key={tag.id}
                        className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                          isSelected
                            ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                            : 'border-slate-700 bg-slate-950/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                        }`}
                      >
                        <input
                          type="checkbox"
                          name="tagIds"
                          value={tag.id}
                          checked={isSelected}
                          onChange={() => toggleTag(tag.id)}
                          className="sr-only"
                        />
                        #{tag.name}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <Button
              type="submit"
              disabled={isPending || activeAccounts.length === 0}
              className="w-full bg-blue-600 text-white hover:bg-blue-500"
            >
              <Plus className="mr-2 h-4 w-4" />
              {isPending ? 'Saving...' : 'Save Transaction'}
            </Button>
          </form>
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
                setFilterType(e.target.value as 'all' | 'expense' | 'income')
              }
              className="flex h-9 w-full rounded-md border border-slate-700 bg-slate-950/60 px-3 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All types</option>
              <option value="expense">Expenses only</option>
              <option value="income">Income only</option>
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
                    <th className="pb-3 w-10"></th>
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
                        {tx.accountName}
                      </td>
                      <td
                        className={`whitespace-nowrap py-3 pr-4 text-right font-semibold ${
                          tx.amount < 0 ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {formatCurrency(tx.amount)}
                      </td>
                      <td className="py-3 text-right">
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
    </div>
  );
}