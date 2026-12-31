'use client';

import { useActionState, useState } from 'react';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Plus,
} from 'lucide-react';
import type { Account, Category, Tag } from '@/db/schema';
import {
  createTransactionAction,
  saveTransferAction,
  updateTransactionAction,
  type ActionResult,
} from '@/lib/actions/transactions';
import type { TransactionRow } from '@/components/transactions/transactions-client';
import { localToday } from '@/lib/dates';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type TxType = 'expense' | 'income' | 'transfer';

type Props = {
  accounts: Account[];
  categories: Category[];
  tags: Tag[];
  initial?: TransactionRow; // set when editing
  onSaved?: () => void;
};

const TYPES = [
  {
    value: 'expense',
    label: 'Expense',
    icon: ArrowDownRight,
    active: 'bg-rose-500/20 text-rose-400 ring-1 ring-rose-500/30',
  },
  {
    value: 'income',
    label: 'Income',
    icon: ArrowUpRight,
    active: 'bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/30',
  },
  {
    value: 'transfer',
    label: 'Transfer',
    icon: ArrowLeftRight,
    active: 'bg-blue-500/20 text-blue-400 ring-1 ring-blue-500/30',
  },
] as const;

const SELECT_CLASS =
  'flex h-9 w-full rounded-md border border-slate-700 bg-slate-950/60 px-3 py-1 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500';

const INPUT_CLASS =
  'border-slate-700 bg-slate-950/60 text-slate-100 placeholder:text-slate-500';

export function TransactionForm({
  accounts,
  categories,
  tags,
  initial,
  onSaved,
}: Props) {
  const [txType, setTxType] = useState<TxType>(() => {
    if (!initial) return 'expense';
    if (initial.transfer) return 'transfer';
    return initial.amount < 0 ? 'expense' : 'income';
  });
  const [selectedTags, setSelectedTags] = useState<number[]>(
    initial?.tags.map((t) => t.id) ?? []
  );

  const isTransfer = txType === 'transfer';

  const [state, action, isPending] = useActionState(
    async (prev: ActionResult | undefined, formData: FormData) => {
      const save =
        formData.get('type') === 'transfer'
          ? saveTransferAction
          : initial
            ? updateTransactionAction
            : createTransactionAction;
      const result = await save(prev, formData);
      if (result.success) onSaved?.();
      return result;
    },
    undefined
  );

  // A transfer cannot be turned into an expense or income, or the reverse
  const types = TYPES.filter(
    (t) => !initial || (t.value === 'transfer') === !!initial.transfer
  );

  // Archived items stay selectable if the edited transaction already uses them
  const usableAccounts = accounts.filter(
    (a) =>
      !a.isArchived ||
      a.id === initial?.accountId ||
      a.id === initial?.transfer?.fromAccountId ||
      a.id === initial?.transfer?.toAccountId
  );
  const usableCategories = categories.filter(
    (c) =>
      c.type === txType && (!c.isArchived || c.id === initial?.categoryId)
  );
  const isRoot = (c: Category) =>
    c.parentId === null || !usableCategories.some((p) => p.id === c.parentId);
  const parentCategories = usableCategories.filter(isRoot);
  const getChildren = (parentId: number) =>
    usableCategories.filter((c) => c.parentId === parentId);

  const notEnoughAccounts = usableAccounts.length < (isTransfer ? 2 : 1);
  const id = (name: string) => `${initial ? 'edit' : 'tx'}-${name}`;

  const toggleTag = (tagId: number) => {
    setSelectedTags((prev) =>
      prev.includes(tagId)
        ? prev.filter((t) => t !== tagId)
        : [...prev, tagId]
    );
  };

  const accountSelect = (name: string, label: string, selected?: number) => (
    <div className="space-y-2">
      <Label htmlFor={id(name)} className="text-slate-300">
        {label}
      </Label>
      <select
        key={name}
        id={id(name)}
        name={name}
        required
        defaultValue={selected ?? ''}
        className={SELECT_CLASS}
      >
        {usableAccounts.length === 0 ? (
          <option value="">No accounts (add in Settings)</option>
        ) : (
          usableAccounts.map((acc) => (
            <option key={acc.id} value={acc.id}>
              {acc.name}
            </option>
          ))
        )}
      </select>
    </div>
  );

  return (
    <form action={action} className="space-y-4">
      {state?.error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      {/* Type Toggle */}
      <input type="hidden" name="type" value={txType} />
      {initial && !initial.transfer && (
        <input type="hidden" name="id" value={initial.id} />
      )}
      {initial?.transfer && (
        <input type="hidden" name="transferId" value={initial.transfer.id} />
      )}
      {types.length > 1 && (
        <div
          className={`grid gap-1 rounded-lg border border-slate-800 bg-slate-950/60 p-1 ${
            types.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
          }`}
        >
          {types.map(({ value, label, icon: Icon, active }) => (
            <button
              key={value}
              type="button"
              onClick={() => setTxType(value)}
              className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-sm font-medium transition-colors ${
                txType === value
                  ? active
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Amount & Date */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor={id('amount')} className="text-slate-300">
            Amount (€)
          </Label>
          <Input
            id={id('amount')}
            name="amount"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            defaultValue={
              initial ? (Math.abs(initial.amount) / 100).toFixed(2) : undefined
            }
            required
            className={INPUT_CLASS}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor={id('date')} className="text-slate-300">
            Date
          </Label>
          <Input
            id={id('date')}
            name="date"
            type="date"
            defaultValue={initial?.date ?? localToday()}
            required
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {/* Description */}
      <div className="space-y-2">
        <Label htmlFor={id('desc')} className="text-slate-300">
          Description{isTransfer && ' (optional)'}
        </Label>
        <Input
          id={id('desc')}
          name="description"
          placeholder={
            isTransfer
              ? 'e.g. ATM withdrawal'
              : 'e.g. Ryanair flight, Dinner, Salary'
          }
          defaultValue={initial?.description}
          required={!isTransfer}
          maxLength={120}
          className={INPUT_CLASS}
        />
      </div>

      {isTransfer ? (
        <>
          {accountSelect(
            'fromAccountId',
            'From account',
            initial?.transfer?.fromAccountId ?? usableAccounts[0]?.id
          )}
          {accountSelect(
            'toAccountId',
            'To account',
            initial?.transfer?.toAccountId ?? usableAccounts[1]?.id
          )}
        </>
      ) : (
        <>
          {accountSelect(
            'accountId',
            'Account',
            initial?.accountId ?? usableAccounts[0]?.id
          )}

          {/* Category (hierarchical) */}
          <div className="space-y-2">
            <Label htmlFor={id('category')} className="text-slate-300">
              Category
            </Label>
            <select
              key={txType}
              id={id('category')}
              name="categoryId"
              defaultValue={initial?.categoryId ?? 'none'}
              className={SELECT_CLASS}
            >
              <option value="none">Uncategorized</option>
              {parentCategories.map((parent) => (
                <optgroup key={parent.id} label={parent.name}>
                  <option value={parent.id}>{parent.name}</option>
                  {getChildren(parent.id).map((child) => (
                    <option key={child.id} value={child.id}>
                      ↳ {child.name}
                    </option>
                  ))}
                </optgroup>
              ))}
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
        </>
      )}

      {isTransfer && notEnoughAccounts && (
        <p className="text-xs text-slate-500">
          A transfer needs two accounts. Add one in Settings.
        </p>
      )}

      <Button
        type="submit"
        disabled={isPending || notEnoughAccounts}
        className="w-full bg-blue-600 text-white hover:bg-blue-500"
      >
        {initial ? (
          <Check className="mr-2 h-4 w-4" />
        ) : (
          <Plus className="mr-2 h-4 w-4" />
        )}
        {isPending
          ? 'Saving...'
          : initial
            ? 'Save Changes'
            : isTransfer
              ? 'Save Transfer'
              : 'Save Transaction'}
      </Button>
    </form>
  );
}
