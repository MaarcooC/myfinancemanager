import Database from 'better-sqlite3';
import * as schema from './schema';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import path from 'path';

const dbPath = path.join(process.cwd(), 'data', 'finance.db');
const sqlite = new Database(dbPath);

sqlite.pragma('foreign_keys = ON');
sqlite.pragma('journal_mode = WAL');

export const db = drizzle(sqlite, { schema });