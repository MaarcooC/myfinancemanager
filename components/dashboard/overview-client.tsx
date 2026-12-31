'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownRight,
  ArrowUpRight,
  Scale,
  Wallet,
  TrendingUp,
  PieChart as PieChartIcon,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export type OverviewTransaction = {
  id: number;
  date: string; // YYYY-MM-DD
  description: string;
  amount: number; // cents
  accountId: number;
  accountName: string;
  categoryId: number | null;
  parentCategoryId: number | null;
  topCategoryName: string;
  categoryName: string;
  tags: { id: number; name: string }[];
  transfer: { fromName: string; toName: string } | null;
};

export type OverviewAccount = {
  id: number;
  name: string;
  initialBalance: number;
  currentBalance: number;
  isArchived: boolean;
};

export type OverviewCategory = {
  id: number;
  name: string;
  type: 'income' | 'expense';
  parentId: number | null;
};

export type OverviewTag = {
  id: number;
  name: string;
};

type Props = {
  transactions: OverviewTransaction[];
  accounts: OverviewAccount[];
  categories: OverviewCategory[];
  tags: OverviewTag[];
};

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const PIE_COLORS = [
  '#3b82f6', // blue
  '#10b981', // emerald
  '#f43f5e', // rose
  '#f59e0b', // amber
  '#8b5cf6', // violet
  '#06b6d4', // cyan
  '#ec4899', // pink
  '#84cc16', // lime
  '#f97316', // orange
  '#64748b', // slate
];

function formatCurrency(cents: number, signed = false) {
  const formatted = (Math.abs(cents) / 100).toLocaleString('it-IT', {
    style: 'currency',
    currency: 'EUR',
  });
  if (!signed) {
    return cents < 0 ? `-${formatted}` : formatted;
  }
  return cents < 0 ? `- ${formatted}` : `+ ${formatted}`;
}

export function OverviewClient({
  transactions,
  accounts,
  categories,
  tags,
}: Props) {
  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const tx of transactions) {
      years.add(tx.date.slice(0, 4));
    }
    const list = Array.from(years).sort((a, b) => b.localeCompare(a));
    if (list.length === 0) {
      list.push(String(new Date().getFullYear()));
    }
    return list;
  }, [transactions]);

  const [selectedYear, setSelectedYear] = useState<string>(availableYears[0]);
  const [selectedAccount, setSelectedAccount] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [showSubcategories, setShowSubcategories] = useState<boolean>(false);

  const parentCategories = useMemo(
    () => categories.filter((c) => c.parentId === null),
    [categories]
  );
  const getChildren = (parentId: number) =>
    categories.filter((c) => c.parentId === parentId);

  const hasActiveFilters =
    selectedYear !== availableYears[0] ||
    selectedAccount !== 'all' ||
    selectedCategory !== 'all' ||
    selectedTag !== 'all';

  const resetFilters = () => {
    setSelectedYear(availableYears[0]);
    setSelectedAccount('all');
    setSelectedCategory('all');
    setSelectedTag('all');
  };

  const filteredTx = useMemo(() => {
    const catIdNum =
      selectedCategory !== 'all' ? Number(selectedCategory) : null;
    const tagIdNum = selectedTag !== 'all' ? Number(selectedTag) : null;

    return transactions.filter((tx) => {
      if (selectedYear !== 'all' && !tx.date.startsWith(selectedYear)) {
        return false;
      }
      if (
        selectedAccount !== 'all' &&
        tx.accountId !== Number(selectedAccount)
      ) {
        return false;
      }
      if (catIdNum !== null) {
        // Matches either the exact category OR a subcategory whose parent is the selected category
        if (tx.categoryId !== catIdNum && tx.parentCategoryId !== catIdNum) {
          return false;
        }
      }
      if (tagIdNum !== null) {
        if (!tx.tags.some((t) => t.id === tagIdNum)) {
          return false;
        }
      }
      return true;
    });
  }, [
    transactions,
    selectedYear,
    selectedAccount,
    selectedCategory,
    selectedTag,
  ]);

  // KPI calculations
  const kpis = useMemo(() => {
    let income = 0;
    let expenses = 0;
    for (const tx of filteredTx) {
      if (tx.transfer) continue;
      if (tx.amount >= 0) income += tx.amount;
      else expenses += Math.abs(tx.amount);
    }
    return {
      income,
      expenses,
      difference: income - expenses,
    };
  }, [filteredTx]);

  // Net worth (all active accounts, ignoring year/category/tag filters)
  const totalBalance = useMemo(() => {
    if (selectedAccount !== 'all') {
      return (
        accounts.find((a) => a.id === Number(selectedAccount))
          ?.currentBalance ?? 0
      );
    }
    return accounts
      .filter((a) => !a.isArchived)
      .reduce((sum, a) => sum + a.currentBalance, 0);
  }, [accounts, selectedAccount]);

  // Monthly Bar Chart data
  const monthlyData = useMemo(() => {
    const buckets = MONTH_NAMES.map((month) => ({
      month,
      Income: 0,
      Expenses: 0,
    }));

    for (const tx of filteredTx) {
      const monthIdx = Number(tx.date.slice(5, 7)) - 1;
      if (tx.transfer || monthIdx < 0 || monthIdx > 11) continue;
      if (tx.amount >= 0) {
        buckets[monthIdx].Income += tx.amount / 100;
      } else {
        buckets[monthIdx].Expenses += Math.abs(tx.amount) / 100;
      }
    }

    return buckets.map((b) => ({
      month: b.month,
      Income: Number(b.Income.toFixed(2)),
      Expenses: Number(b.Expenses.toFixed(2)),
    }));
  }, [filteredTx]);

  // Smart Donut Chart:
  // - If no category filter is selected -> group by parent category
  // - If a category IS selected -> group by subcategory so you see the breakdown inside it
  const isSubcategoryView = selectedCategory !== 'all' || showSubcategories;

  const categoryData = useMemo(() => {
    const totals = new Map<string, number>();
    for (const tx of filteredTx) {
      if (tx.transfer || tx.amount >= 0) continue;
      const key = isSubcategoryView ? tx.categoryName : tx.topCategoryName;
      const prev = totals.get(key) ?? 0;
      totals.set(key, prev + Math.abs(tx.amount));
    }

    return Array.from(totals.entries())
      .map(([name, cents]) => ({
        name,
        value: Number((cents / 100).toFixed(2)),
        cents,
      }))
      .sort((a, b) => b.value - a.value);
  }, [filteredTx, isSubcategoryView]);

  const totalExpensesForChart = useMemo(
    () => categoryData.reduce((sum, item) => sum + item.cents, 0),
    [categoryData]
    );

  // With no account selected, show each transfer once (the outgoing side)
  const recentTx = filteredTx
    .filter((tx) => !tx.transfer || selectedAccount !== 'all' || tx.amount < 0)
    .slice(0, 5);
  const activeAccounts = accounts.filter((a) => !a.isArchived);

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-100">
              Overview
            </h2>
            <p className="text-sm text-slate-400">
              Your financial snapshot, cash flow, and spending breakdown
            </p>
          </div>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Reset filters
            </Button>
          )}
        </div>

        {/* Filter Bar */}
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="flex h-9 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Years</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <select
            value={selectedAccount}
            onChange={(e) => setSelectedAccount(e.target.value)}
            className="flex h-9 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Accounts</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </select>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="flex h-9 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Categories</option>
            {parentCategories.map((parent) => {
              const children = getChildren(parent.id);
              return (
                <optgroup key={parent.id} label={parent.name}>
                  <option value={parent.id}>
                    {parent.name} (all)
                  </option>
                  {children.map((child) => (
                    <option key={child.id} value={child.id}>
                      ↳ {child.name}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>

          <select
            value={selectedTag}
            onChange={(e) => setSelectedTag(e.target.value)}
            className="flex h-9 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Tags</option>
            {tags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                #{tag.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-800 bg-slate-900/70">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">
              Income
            </CardTitle>
            <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-400">
              <ArrowUpRight className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-400">
              + {formatCurrency(kpis.income)}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {selectedYear === 'all' ? 'All time' : `Year ${selectedYear}`}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-slate-900/70">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">
              Expenses
            </CardTitle>
            <div className="rounded-lg bg-rose-500/10 p-2 text-rose-400">
              <ArrowDownRight className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-rose-400">
              - {formatCurrency(kpis.expenses)}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {selectedYear === 'all' ? 'All time' : `Year ${selectedYear}`}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-slate-900/70">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">
              Difference
            </CardTitle>
            <div className="rounded-lg bg-blue-500/10 p-2 text-blue-400">
              <Scale className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div
              className={`text-2xl font-bold ${
                kpis.difference >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {formatCurrency(kpis.difference, true)}
            </div>
            <p className="mt-1 text-xs text-slate-500">Net cash flow</p>
          </CardContent>
        </Card>

        <Card className="border-slate-800 bg-slate-900/70">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">
              Total Balance
            </CardTitle>
            <div className="rounded-lg bg-violet-500/10 p-2 text-violet-400">
              <Wallet className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-100">
              {formatCurrency(totalBalance)}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {selectedAccount === 'all'
                ? `${activeAccounts.length} active accounts`
                : 'Selected account'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Monthly Cash Flow Bar Chart */}
        <Card className="border-slate-800 bg-slate-900/70 lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-slate-100">
              <TrendingUp className="h-4 w-4 text-blue-400" />
              Monthly Cash Flow
            </CardTitle>
            <CardDescription className="text-slate-400">
              Income vs expenses per month (
              {selectedYear === 'all' ? 'All years combined' : selectedYear})
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyData}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#1e293b"
                  vertical={false}
                />
                <XAxis
                  dataKey="month"
                  stroke="#64748b"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#64748b"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v}€`}
                />
                <Tooltip
                  cursor={{ fill: '#1e293b', opacity: 0.4 }}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '0.5rem',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => [
                    `${Number(value).toLocaleString('it-IT', {
                      minimumFractionDigits: 2,
                    })} €`,
                    '',
                  ]}
                />
                <Legend
                  wrapperStyle={{ fontSize: '12px', color: '#94a3b8' }}
                />
                <Bar
                  dataKey="Income"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="Expenses"
                  fill="#f43f5e"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Expenses by Category / Subcategory Donut Chart */}
        {/* Expenses by Category / Subcategory Donut Chart */}
        <Card className="border-slate-800 bg-slate-900/70 lg:col-span-1">
        <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
            <div>
                <CardTitle className="flex items-center gap-2 text-base text-slate-100">
                <PieChartIcon className="h-4 w-4 text-rose-400" />
                {isSubcategoryView ? 'Expenses by Subcategory' : 'Expenses by Category'}
                </CardTitle>
                <CardDescription className="text-slate-400">
                {isSubcategoryView
                    ? 'Showing detailed subcategory breakdown'
                    : 'Grouped by parent category'}
                </CardDescription>
            </div>

            {selectedCategory === 'all' && (
                <button
                type="button"
                onClick={() => setShowSubcategories((prev) => !prev)}
                className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                    showSubcategories
                    ? 'border-blue-500/50 bg-blue-600/20 text-blue-300'
                    : 'border-slate-700 bg-slate-950/60 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
                >
                {showSubcategories ? 'Show parents' : 'Subcategories'}
                </button>
            )}
            </CardHeader>
        <CardContent>
            {categoryData.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-800 text-sm text-slate-500">
                No expenses in this period
            </div>
            ) : (
            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
                {/* Donut Chart */}
                <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                    <Pie
                        data={categoryData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={76}
                        paddingAngle={2}
                        stroke="#0f172a"
                        strokeWidth={2}
                    >
                        {categoryData.map((entry, idx) => (
                        <Cell
                            key={entry.name}
                            fill={PIE_COLORS[idx % PIE_COLORS.length]}
                        />
                        ))}
                    </Pie>
                    <Tooltip
                        contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '0.5rem',
                        color: '#f8fafc',
                        fontSize: '12px',
                        }}
                        formatter={(value: unknown) => [
                        `${Number(value).toLocaleString('it-IT', {
                            minimumFractionDigits: 2,
                        })} €`,
                        'Spent',
                        ]}
                    />
                    </PieChart>
                </ResponsiveContainer>
                </div>

                {/* Side Legend with Amounts & % */}
                <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1">
                {categoryData.map((entry, idx) => {
                    const pct =
                    totalExpensesForChart > 0
                        ? ((entry.cents / totalExpensesForChart) * 100).toFixed(1)
                        : '0.0';

                    return (
                    <div
                        key={entry.name}
                        className="flex items-center justify-between gap-2 text-xs"
                    >
                        <div className="flex min-w-0 items-center gap-2">
                        <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{
                            backgroundColor: PIE_COLORS[idx % PIE_COLORS.length],
                            }}
                        />
                        <span
                            className="truncate text-slate-300"
                            title={entry.name}
                        >
                            {entry.name}
                        </span>
                        </div>
                        <div className="shrink-0 text-right">
                        <div className="font-semibold text-slate-100">
                            {formatCurrency(entry.cents)}
                        </div>
                        <div className="text-[10px] text-slate-500">{pct}%</div>
                        </div>
                    </div>
                    );
                })}
                </div>
            </div>
            )}
        </CardContent>
    </Card>
    </div>

      {/* Bottom Row: Account Balances & Recent Transactions */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Account Balances */}
        <Card className="border-slate-800 bg-slate-900/70 lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base text-slate-100">
              Account Balances
            </CardTitle>
            <CardDescription className="text-slate-400">
              Initial balance + transactions from its reference date
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {activeAccounts.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No active accounts.
              </p>
            ) : (
              activeAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/40 px-3.5 py-2.5"
                >
                  <span className="text-sm font-medium text-slate-200">
                    {acc.name}
                  </span>
                  <span
                    className={`text-sm font-semibold ${
                      acc.currentBalance >= 0
                        ? 'text-slate-100'
                        : 'text-rose-400'
                    }`}
                  >
                    {formatCurrency(acc.currentBalance)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent Transactions */}
        <Card className="border-slate-800 bg-slate-900/70 lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base text-slate-100">
                Recent Transactions
              </CardTitle>
              <CardDescription className="text-slate-400">
                Latest 5 movements matching your filter
              </CardDescription>
            </div>
            <Link
              href="/transactions"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent>
            {recentTx.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No transactions yet for this filter.
              </p>
            ) : (
              <div className="divide-y divide-slate-800/60">
                {recentTx.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-medium text-slate-100">
                        <span>{tx.description}</span>
                        {tx.tags.map((tag) => (
                          <span
                            key={tag.id}
                            className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] font-medium text-blue-400"
                          >
                            #{tag.name}
                          </span>
                        ))}
                      </div>
                      <div className="text-xs text-slate-500">
                        {tx.date} •{' '}
                        {tx.transfer
                          ? `${tx.transfer.fromName} → ${tx.transfer.toName}`
                          : `${tx.accountName} • ${tx.categoryName}`}
                      </div>
                    </div>
                    <span
                      className={`font-semibold ${
                        tx.transfer && selectedAccount === 'all'
                          ? 'text-slate-300'
                          : tx.amount < 0
                            ? 'text-rose-400'
                            : 'text-emerald-400'
                      }`}
                    >
                      {tx.transfer && selectedAccount === 'all'
                        ? formatCurrency(Math.abs(tx.amount))
                        : formatCurrency(tx.amount, true)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}