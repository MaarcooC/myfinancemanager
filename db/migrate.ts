import type { Database } from 'better-sqlite3';
import path from 'path';

// Columns added after the first release
const ADDED_COLUMNS = [
  { table: 'recurring_transactions', column: 'anchor_day', type: 'INTEGER' },
  { table: 'transactions', column: 'transfer_id', type: 'TEXT' },
  { table: 'accounts', column: 'initial_balance_date', type: 'TEXT' },
];

function missingColumns(sqlite: Database) {
  return ADDED_COLUMNS.filter(({ table, column }) => {
    const columns = sqlite
      .prepare('SELECT name FROM pragma_table_info(?)')
      .pluck()
      .all(table) as string[];
    // No columns means the table does not exist yet (schema.sql not applied)
    return columns.length > 0 && !columns.includes(column);
  });
}

export function migrate(sqlite: Database, dataDir: string) {
  if (missingColumns(sqlite).length === 0) return;

  // Safety copy of the database as it was before the upgrade
  const hasData = sqlite.prepare('SELECT 1 FROM users LIMIT 1').get();
  if (hasData) {
    const name = `finance-before-upgrade-${Date.now()}-${process.pid}.db`;
    sqlite.prepare('VACUUM INTO ?').run(path.join(dataDir, name));
  }

  sqlite
    .transaction(() => {
      // Re-checked inside the lock: another process may have migrated already
      for (const { table, column, type } of missingColumns(sqlite)) {
        sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
      }
      sqlite.exec(
        'CREATE INDEX IF NOT EXISTS idx_transactions_transfer ON transactions(transfer_id)'
      );
    })
    .immediate();
}
