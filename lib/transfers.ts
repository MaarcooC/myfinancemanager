import type { Transaction } from '@/db/schema';

// Pairs the two rows of each transfer: negative is "from", positive is "to".
export function transferSides(
  rows: Transaction[],
  accountNames: Map<number, string>
) {
  const sides = new Map<
    string,
    {
      id: string;
      fromAccountId: number;
      toAccountId: number;
      fromName: string;
      toName: string;
    }
  >();

  for (const row of rows) {
    if (!row.transferId) continue;
    const entry = sides.get(row.transferId) ?? {
      id: row.transferId,
      fromAccountId: 0,
      toAccountId: 0,
      fromName: 'Unknown',
      toName: 'Unknown',
    };
    const name = accountNames.get(row.accountId) ?? 'Unknown';
    if (row.amount < 0) {
      entry.fromAccountId = row.accountId;
      entry.fromName = name;
    } else {
      entry.toAccountId = row.accountId;
      entry.toName = name;
    }
    sides.set(row.transferId, entry);
  }
  return sides;
}
