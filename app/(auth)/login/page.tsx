'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { Wallet, AlertCircle, Loader2 } from 'lucide-react';
import { loginAction } from '@/lib/actions/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export default function LoginPage() {
  const [state, action, isPending] = useActionState(loginAction, undefined);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400 ring-1 ring-blue-500/30">
            <Wallet className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">
            myFinanceManager
          </h1>
          <p className="text-sm text-slate-400">
            Sign in to access your personal dashboard
          </p>
        </div>

        <Card className="border-slate-800 bg-slate-900/70 backdrop-blur">
          <CardHeader>
            <CardTitle className="text-xl text-slate-100">Log in</CardTitle>
            <CardDescription className="text-slate-400">
              Enter your email and password to continue
            </CardDescription>
          </CardHeader>

          <form action={action}>
            <CardContent className="space-y-4 pb-6">
              {state?.error && (
                <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{state.error}</span>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email" className="text-slate-300">
                  Email
                </Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  required
                  autoComplete="email"
                  className="border-slate-700 bg-slate-950/60 text-slate-100 placeholder:text-slate-500 focus-visible:ring-blue-500"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-slate-300">
                  Password
                </Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                  className="border-slate-700 bg-slate-950/60 text-slate-100 placeholder:text-slate-500 focus-visible:ring-blue-500"
                />
              </div>
            </CardContent>

            <CardFooter className="flex flex-col gap-4">
              <Button
                type="submit"
                disabled={isPending}
                className="w-full bg-blue-600 text-white hover:bg-blue-500"
              >
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  'Log in'
                )}
              </Button>

              <p className="text-center text-sm text-slate-400">
                Don&apos;t have an account yet?{' '}
                <Link
                  href="/register"
                  className="font-medium text-blue-400 hover:text-blue-300 hover:underline"
                >
                  Register here
                </Link>
              </p>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  );
}