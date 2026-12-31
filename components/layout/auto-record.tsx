'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, X } from 'lucide-react';
import { recordDuePaymentsAction } from '@/lib/actions/subscriptions';
import { localToday } from '@/lib/dates';

// Records overdue subscription payments when the app is opened, and again when
// a tab left open comes back into view.
export function AutoRecord() {
  const [recorded, setRecorded] = useState(0);

  useEffect(() => {
    const run = async () => {
      if (document.visibilityState !== 'visible') return;
      const count = await recordDuePaymentsAction(localToday());
      if (count > 0) setRecorded(count);
    };
    run();
    document.addEventListener('visibilitychange', run);
    return () => document.removeEventListener('visibilitychange', run);
  }, []);

  if (recorded === 0) return null;

  return (
    <div
      role="status"
      className="mb-6 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300"
    >
      <CheckCircle2 className="h-4 w-4 shrink-0" />
      <span>
        {recorded} due subscription payment{recorded === 1 ? '' : 's'} recorded
        automatically.{' '}
        <Link href="/transactions" className="underline">
          Review
        </Link>
      </span>
      <button
        type="button"
        aria-label="Dismiss"
        onClick={() => setRecorded(0)}
        className="ml-auto text-emerald-300/70 hover:text-emerald-200"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
