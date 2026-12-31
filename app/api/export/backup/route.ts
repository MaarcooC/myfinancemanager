import { getSession } from '@/lib/auth';
import { userBackup } from '@/lib/export';
import { localToday } from '@/lib/dates';

export async function GET() {
  const session = await getSession();
  if (!session) return new Response('Unauthorized', { status: 401 });

  return new Response(new Uint8Array(await userBackup(session.userId)), {
    headers: {
      'Content-Type': 'application/vnd.sqlite3',
      'Content-Disposition': `attachment; filename="finance-backup-${localToday()}.db"`,
      'Cache-Control': 'no-store',
    },
  });
}
