import { getSession } from '@/lib/auth';
import { transactionsCsv } from '@/lib/export';
import { localToday } from '@/lib/dates';

export async function GET() {
  const session = await getSession();
  if (!session) return new Response('Unauthorized', { status: 401 });

  return new Response(transactionsCsv(session.userId), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="transactions-${localToday()}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
