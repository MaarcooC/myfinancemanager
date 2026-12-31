import { sql } from 'drizzle-orm';
import {
  AnySQLiteColumn,
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  unique,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

// All monetary amounts are stored as INTEGER in cents (e.g., 12.50 EUR = 1250, -14.99 EUR = -1499)
// Dates are stored in ISO 8601 format: 'YYYY-MM-DD'

// 1. Users Table
export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  avatarUrl: text('avatar_url').default('/images/default-avatar.png'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
});

// 2. Accounts Table (e.g., BPM, Revolut, Cash)
export const accounts = sqliteTable(
  'accounts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description'),
    initialBalance: integer('initial_balance').notNull().default(0), // in cents
    isArchived: integer('is_archived', { mode: 'boolean' })
      .notNull()
      .default(false),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(datetime('now'))`),
    initialBalanceDate: text('initial_balance_date'),
  },
  (table) => [
    index('idx_accounts_user').on(table.userId),
    check('chk_accounts_is_archived', sql`${table.isArchived} IN (0, 1)`),
  ]
);

// 3. Categories Table (Hierarchical: parent/child)
export const categories = sqliteTable(
  'categories',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    parentId: integer('parent_id').references(
      (): AnySQLiteColumn => categories.id,
      { onDelete: 'set null' }
    ),
    name: text('name').notNull(),
    type: text('type', { enum: ['income', 'expense'] })
      .notNull()
      .default('expense'),
    isArchived: integer('is_archived', { mode: 'boolean' })
      .notNull()
      .default(false),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    index('idx_categories_user').on(table.userId, table.parentId),
    check('chk_categories_type', sql`${table.type} IN ('income', 'expense')`),
    check('chk_categories_is_archived', sql`${table.isArchived} IN (0, 1)`),
  ]
);

// 4. Tags Table (e.g., #barcelona, #trip, #work)
export const tags = sqliteTable(
  'tags',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    unique('uq_tags_user_name').on(table.userId, table.name),
    index('idx_tags_user').on(table.userId),
  ]
);

// 5. Recurring Transactions / Subscriptions Table
export const recurringTransactions = sqliteTable(
  'recurring_transactions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accountId: integer('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'restrict' }),
    categoryId: integer('category_id').references(() => categories.id, {
      onDelete: 'set null',
    }),
    description: text('description').notNull(),
    amount: integer('amount').notNull(), // in cents (negative for expense, positive for income)
    frequency: text('frequency', {
      enum: ['daily', 'weekly', 'monthly', 'yearly'],
    }).notNull(),
    nextDueDate: text('next_due_date').notNull(), // 'YYYY-MM-DD'
    anchorDay: integer('anchor_day'), // day of month the rule repeats on
    isActive: integer('is_active', { mode: 'boolean' })
      .notNull()
      .default(true),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    index('idx_recurring_due').on(
      table.userId,
      table.isActive,
      table.nextDueDate
    ),
    check(
      'chk_recurring_frequency',
      sql`${table.frequency} IN ('daily', 'weekly', 'monthly', 'yearly')`
    ),
    check('chk_recurring_is_active', sql`${table.isActive} IN (0, 1)`),
  ]
);

// 6. Transactions Table
export const transactions = sqliteTable(
  'transactions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accountId: integer('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'restrict' }),
    categoryId: integer('category_id').references(() => categories.id, {
      onDelete: 'set null',
    }),
    recurringId: integer('recurring_id').references(
      () => recurringTransactions.id,
      { onDelete: 'set null' }
    ), // NULL for manual transactions
    transferId: text('transfer_id'), // shared by the two sides of a transfer
    date: text('date').notNull(), // 'YYYY-MM-DD'
    description: text('description').notNull(),
    amount: integer('amount').notNull(), // in cents (negative for expense, positive for income)
    createdAt: text('created_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    index('idx_transactions_user_date').on(table.userId, table.date),
    index('idx_transactions_account').on(table.accountId),
    index('idx_transactions_category').on(table.categoryId),
    index('idx_transactions_recurring').on(table.recurringId),
    index('idx_transactions_transfer').on(table.transferId),
    // Prevent duplicate auto-generated transactions for the same recurring rule and date
    uniqueIndex('idx_transactions_recurring_unique')
      .on(table.recurringId, table.date)
      .where(sql`${table.recurringId} IS NOT NULL`),
  ]
);

// 7. Transaction Tags Junction Table (Many-to-Many)
export const transactionTags = sqliteTable(
  'transaction_tags',
  {
    transactionId: integer('transaction_id')
      .notNull()
      .references(() => transactions.id, { onDelete: 'cascade' }),
    tagId: integer('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.transactionId, table.tagId] }),
  ]
);

// Inferred TypeScript types
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

export type Account = typeof accounts.$inferSelect;
export type NewAccount = typeof accounts.$inferInsert;

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;

export type Tag = typeof tags.$inferSelect;
export type NewTag = typeof tags.$inferInsert;

export type RecurringTransaction = typeof recurringTransactions.$inferSelect;
export type NewRecurringTransaction = typeof recurringTransactions.$inferInsert;

export type Transaction = typeof transactions.$inferSelect;
export type NewTransaction = typeof transactions.$inferInsert;