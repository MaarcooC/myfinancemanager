import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { users } from '@/db/schema';
import { requireSession } from '@/lib/auth';
import { Navbar } from '@/components/layout/navbar';
import { AutoRecord } from '@/components/layout/auto-record';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();

  const user = db
    .select({ avatarUrl: users.avatarUrl })
    .from(users)
    .where(eq(users.id, session.userId))
    .get();

  // Pass null if the default placeholder image doesn't exist yet so initials show cleanly
  const avatarUrl =
    user?.avatarUrl && user.avatarUrl !== '/images/default-avatar.png'
      ? user.avatarUrl
      : null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar username={session.username} avatarUrl={avatarUrl} />
      <main className="mx-auto max-w-7xl px-6 py-8">
        <AutoRecord />
        {children}
      </main>
    </div>
  );
}