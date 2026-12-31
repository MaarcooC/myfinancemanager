import Database from 'better-sqlite3';
import { mkdtemp, readFile, rm } from 'fs/promises';
import { tmpdir } from 'os';
import path from 'path';
import { asc, eq } from 'drizzle-orm';
import { db, sqlite } from '@/db';
import {
  accounts,
  categories,
  tags,
  transactions,
  transactionTags,
} from '@/db/schema';
import { transferSides } from '@/lib/transfers';

// Semicolon separator and decimal comma, as Italian spreadsheets expect
function csvText(value: string) {
  // Stop spreadsheets from running text as a formula
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

const csvAmount = (cents: number) =>
  (cents / 100).toFixed(2).replace('.', ',');

export function transactionsCsv(userId: number): string {
  const rows = db
    .select()
    .from(transactions)
    .where(eq(transactions.userId, userId))
    .orderBy(asc(transactions.date), asc(transactions.id))
    .all();

  const accountNames = new Map(
    db
      .select()
      .from(accounts)
      .where(eq(accounts.userId, userId))
      .all()
      .map((a) => [a.id, a.name])
  );
  const categoryMap = new Map(
    db
      .select()
      .from(categories)
      .where(eq(categories.userId, userId))
      .all()
      .map((c) => [c.id, c])
  );

  const tagsByTx = new Map<number, string[]>();
  const links = db
    .select({ txId: transactionTags.transactionId, name: tags.name })
    .from(transactionTags)
    .innerJoin(tags, eq(tags.id, transactionTags.tagId))
    .where(eq(tags.userId, userId))
    .all();
  for (const { txId, name } of links) {
    tagsByTx.set(txId, [...(tagsByTx.get(txId) ?? []), name]);
  }

  const transfers = transferSides(rows, accountNames);
  const lines = [
    'Date;Type;Description;Amount;Account;To account;Category;Subcategory;Tags',
  ];

  for (const row of rows) {
    const transfer = row.transferId ? transfers.get(row.transferId) : undefined;
    // One line per transfer
    if (transfer && row.amount > 0) continue;

    const category = row.categoryId
      ? categoryMap.get(row.categoryId)
      : undefined;
    const parent = category?.parentId
      ? categoryMap.get(category.parentId)
      : undefined;

    lines.push(
      [
        row.date,
        transfer ? 'Transfer' : row.amount < 0 ? 'Expense' : 'Income',
        csvText(row.description),
        csvAmount(transfer ? Math.abs(row.amount) : row.amount),
        csvText(
          transfer
            ? transfer.fromName
            : (accountNames.get(row.accountId) ?? 'Unknown')
        ),
        csvText(transfer?.toName ?? ''),
        csvText(parent?.name ?? category?.name ?? ''),
        csvText(parent ? category!.name : ''),
        csvText((tagsByTx.get(row.id) ?? []).join(', ')),
      ].join(';')
    );
  }

  // The BOM makes Excel read the file as UTF-8
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

// A complete SQLite database holding only this user's data, so it can be put
// back as data/finance.db.
export async function userBackup(userId: number): Promise<Buffer> {
  const dir = await mkdtemp(path.join(tmpdir(), 'finance-backup-'));
  try {
    const file = path.join(dir, 'backup.db');
    await sqlite.backup(file);

    const copy = new Database(file);
    try {
      copy.pragma('journal_mode = DELETE');
      copy.pragma('foreign_keys = ON');
      copy.transaction(() => {
        // Order matters: accounts cannot be deleted while still referenced
        for (const table of [
          'transactions',
          'recurring_transactions',
          'tags',
          'categories',
          'accounts',
        ]) {
          copy.prepare(`DELETE FROM ${table} WHERE user_id != ?`).run(userId);
        }
        copy.prepare('DELETE FROM users WHERE id != ?').run(userId);
      })();
      // Removes the deleted rows from the file itself
      copy.exec('VACUUM');
    } finally {
      copy.close();
    }

    return await readFile(file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
