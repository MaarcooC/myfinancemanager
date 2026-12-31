'use client';

import { useActionState, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Pause,
  Play,
  CalendarClock,
  CheckCircle2,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Repeat,
} from 'lucide-react';
import type { Account, Category } from '@/db/schema';
import {
  createSubscriptionAction,
  deleteSubscriptionAction,
  recordSubscriptionPaymentAction,
  toggleSubscriptionActiveAction,
} from '@/lib/actions/subscriptions';
import { localToday } from '@/lib/dates';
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

export type SubscriptionRow = {
  id: number;
  description: string;
  amount: number; // cents
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  nextDueDate: string;
  isActive: boolean;
  accountId: number;
  accountName: string;
  categoryId: number | null;
  categoryName: string | null;
  parentCategoryName: string | null;
};

type Props = {
  subscriptions: SubscriptionRow[];
  accounts: Account[];
  categories: Category[];
};

function formatCurrency(cents: number, signed = false) {
  const formatted = (Math.abs(cents) / 100).toLocaleString('it-IT', {
    style: 'currency',
    currency: 'EUR',
  });
  if (!signed) return formatted;
  return cents < 0 ? `- ${formatted}` : `+ ${formatted}`;
}

function toMonthlyCents(
  amount: number,
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly'
) {
  if (frequency === 'daily') return amount * 30;
  if (frequency === 'weekly') return (amount * 52) / 12;
  if (frequency === 'yearly') return amount / 12;
  return amount;
}

const frequencyLabels: Record<SubscriptionRow['frequency'], string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
};

export function SubscriptionsClient({
  subscriptions,
  accounts,
  categories,
}: Props) {
  const [state, action, isPending] = useActionState(
    createSubscriptionAction,
    undefined
  );
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');

  const today = localToday();

  const activeAccounts = accounts.filter((a) => !a.isArchived);
  const activeCategories = categories.filter(
    (c) => !c.isArchived && c.type === txType
  );
  const parentCategories = activeCategories.filter((c) => c.parentId === null);
  const getChildren = (parentId: number) =>
    activeCategories.filter((c) => c.parentId === parentId);

  const summary = useMemo(() => {
    let monthlyExpense = 0;
    let monthlyIncome = 0;

    for (const sub of subscriptions) {
      if (!sub.isActive) continue;
      const monthly = toMonthlyCents(Math.abs(sub.amount), sub.frequency);
      if (sub.amount < 0) {
        monthlyExpense += monthly;
      } else {
        monthlyIncome += monthly;
      }
    }

    return {
      monthlyExpense: Math.round(monthlyExpense),
      yearlyExpense: Math.round(monthlyExpense * 12),
      monthlyIncome: Math.round(monthlyIncome),
    };
  }, [subscriptions]);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-slate-800 bg-slate-900/70">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">
              Est. Monthly Expenses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-rose-400">
              - {formatCurrency(summary.monthlyExpense)}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Active recurring expenses
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-slate-900/70">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">
              Est. Yearly Expenses
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-100">
              {formatCurrency(summary.yearlyExpense)}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Annualized subscription cost
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-slate-900/70">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">
              Est. Monthly Income
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-400">
              + {formatCurrency(summary.monthlyIncome)}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Active recurring income
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Form + List */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* --- ADD SUBSCRIPTION FORM --- */}
        <Card className="border-slate-800 bg-slate-900/70 lg:col-span-1 h-fit">
          <CardHeader>
            <CardTitle className="text-lg text-slate-100">
              Add Recurring Rule
            </CardTitle>
            <CardDescription className="text-slate-400">
              Netflix, gym, rent, salary, or any repeating payment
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

              <div className="space-y-2">
                <Label htmlFor="sub-desc" className="text-slate-300">
                  Description
                </Label>
                <Input
                  id="sub-desc"
                  name="description"
                  placeholder="e.g. Spotify, Rent, Salary"
                  required
                  className="border-slate-700 bg-slate-950/60 text-slate-100 placeholder:text-slate-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="sub-amount" className="text-slate-300">
                    Amount (€)
                  </Label>
                  <Input
                    id="sub-amount"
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
                  <Label htmlFor="sub-freq" className="text-slate-300">
                    Frequency
                  </Label>
                  <select
                    id="sub-freq"
                    name="frequency"
                    defaultValue="monthly"
                    className="flex h-9 w-full rounded-md border border-slate-700 bg-slate-950/60 px-3 py-1 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="sub-date" className="text-slate-300">
                  Next Due Date
                </Label>
                <Input
                  id="sub-date"
                  name="nextDueDate"
                  type="date"
                  defaultValue={today}
                  required
                  className="border-slate-700 bg-slate-950/60 text-slate-100"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="sub-account" className="text-slate-300">
                  Account
                </Label>
                <select
                  id="sub-account"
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

              <div className="space-y-2">
                <Label htmlFor="sub-category" className="text-slate-300">
                  Category
                </Label>
                <select
                  id="sub-category"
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

              <Button
                type="submit"
                disabled={isPending || activeAccounts.length === 0}
                className="w-full bg-blue-600 text-white hover:bg-blue-500"
              >
                <Plus className="mr-2 h-4 w-4" />
                {isPending ? 'Saving...' : 'Add Subscription'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* --- SUBSCRIPTIONS LIST --- */}
        <Card className="border-slate-800 bg-slate-900/70 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg text-slate-100">
              Your Subscriptions
            </CardTitle>
            <CardDescription className="text-slate-400">
              Due payments are recorded automatically when you open the app. Use the checkmark to record one early
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {subscriptions.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 py-12 text-center">
                <Repeat className="mb-2 h-6 w-6 text-slate-600" />
                <p className="text-sm text-slate-400">No subscriptions yet.</p>
                <p className="mt-1 text-xs text-slate-500">
                  Add your first recurring expense or income on the left.
                </p>
              </div>
            ) : (
              subscriptions.map((sub) => {
                const isDue = sub.isActive && sub.nextDueDate <= today;
                return (
                  <div
                    key={sub.id}
                    className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 transition-colors ${
                      sub.isActive
                        ? 'border-slate-800 bg-slate-950/40'
                        : 'border-slate-800/50 bg-slate-950/20 opacity-60'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-100">
                          {sub.description}
                        </span>
                        <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                          {frequencyLabels[sub.frequency]}
                        </span>
                        {!sub.isActive && (
                          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                            Paused
                          </span>
                        )}
                        {isDue && (
                          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-400">
                            Due
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="h-3.5 w-3.5 text-slate-500" />
                          Next: {sub.nextDueDate}
                        </span>
                        <span>• {sub.accountName}</span>
                        {sub.categoryName && (
                          <span>
                            •{' '}
                            {sub.parentCategoryName
                              ? `${sub.parentCategoryName} / `
                              : ''}
                            {sub.categoryName}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`text-base font-bold ${
                          sub.amount < 0 ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {formatCurrency(sub.amount, true)}
                      </span>

                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Record payment now & advance date"
                          disabled={!sub.isActive}
                          onClick={() =>
                            recordSubscriptionPaymentAction(sub.id)
                          }
                          className="h-8 w-8 text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-300"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </Button>

                        <Button
                          variant="ghost"
                          size="icon"
                          title={sub.isActive ? 'Pause' : 'Resume'}
                          onClick={() =>
                            toggleSubscriptionActiveAction(
                              sub.id,
                              sub.isActive,
                              today
                            )
                          }
                          className="h-8 w-8 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                        >
                          {sub.isActive ? (
                            <Pause className="h-4 w-4" />
                          ) : (
                            <Play className="h-4 w-4" />
                          )}
                        </Button>

                        <Button
                          variant="ghost"
                          size="icon"
                          title="Delete subscription"
                          onClick={() => deleteSubscriptionAction(sub.id)}
                          className="h-8 w-8 text-slate-500 hover:bg-red-500/10 hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}