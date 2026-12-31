export type Frequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

// Today as 'YYYY-MM-DD' in local time (toISOString() would give the UTC day).
export function localToday(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function dayOfMonth(isoDate: string): number {
  return Number(isoDate.slice(8, 10));
}

// Monthly and yearly rules keep their original day (anchorDay) and fall back to
// the last day of shorter months: 31 Jan -> 28 Feb -> 31 Mar.
export function advanceDate(
  isoDate: string,
  frequency: Frequency,
  anchorDay: number = dayOfMonth(isoDate)
): string {
  const [year, month, day] = isoDate.split('-').map(Number);

  if (frequency === 'daily' || frequency === 'weekly') {
    const step = frequency === 'daily' ? 1 : 7;
    return new Date(Date.UTC(year, month - 1, day + step))
      .toISOString()
      .slice(0, 10);
  }

  const monthIndex = month - 1 + (frequency === 'monthly' ? 1 : 12);
  // Day 0 of the following month is the last day of the target month
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, monthIndex, Math.min(anchorDay, lastDay)))
    .toISOString()
    .slice(0, 10);
}
