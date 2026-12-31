import { asc, eq } from 'drizzle-orm';
import { db } from '@/db';
import { accounts, categories, tags, users } from '@/db/schema';
import { requireSession } from '@/lib/auth';
import { SettingsClient } from '@/components/settings/settings-client';

export default async function SettingsPage() {
  const session = await requireSession();

  const user = db
    .select({
      username: users.username,
      avatarUrl: users.avatarUrl,
    })
    .from(users)
    .where(eq(users.id, session.userId))
    .get();

  const userAccounts = db
    .select()
    .from(accounts)
    .where(eq(accounts.userId, session.userId))
    .orderBy(asc(accounts.name))
    .all();

  const userCategories = db
    .select()
    .from(categories)
    .where(eq(categories.userId, session.userId))
    .orderBy(asc(categories.name))
    .all();

  const userTags = db
    .select()
    .from(tags)
    .where(eq(tags.userId, session.userId))
    .orderBy(asc(tags.name))
    .all();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-100">
          Settings
        </h2>
        <p className="text-sm text-slate-400">
          Manage your profile, categories, accounts, tags, and data
        </p>
      </div>

      <SettingsClient
        accounts={userAccounts}
        categories={userCategories}
        tags={userTags}
        profile={{
          username: user?.username ?? '',
          avatarUrl: user?.avatarUrl ?? null,
        }}
      />
    </div>
  );
}