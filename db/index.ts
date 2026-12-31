import Database from 'better-sqlite3';
import * as schema from './schema';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import path from 'path';
import { migrate } from './migrate';

const dataDir = path.join(process.cwd(), 'data');
export const sqlite = new Database(path.join(dataDir, '../data/finance.db'));

sqlite.pragma('foreign_keys = ON');
sqlite.pragma('journal_mode = WAL');
migrate(sqlite, dataDir);

export const db = drizzle(sqlite, { schema });