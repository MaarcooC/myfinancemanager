'use server';

import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from '@/db';
import { users } from '@/db/schema';
import {
  createSession,
  destroySession,
  hashPassword,
  verifyPassword,
} from '@/lib/auth';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = z.object({
  username: z.string().min(2, 'Username must be at least 2 characters').max(30),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export type AuthActionState = {
  error?: string;
} | undefined;

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid input' };
  }

  const { email, password } = parsed.data;
  const user = db
    .select()
    .from(users)
    .where(eq(users.email, email.toLowerCase()))
    .get();

  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: 'Invalid email or password' };
  }

  await createSession({
    id: user.id,
    username: user.username,
    email: user.email,
  });

  redirect('/');
}

export async function registerAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = registerSchema.safeParse({
    username: formData.get('username'),
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid input' };
  }

  const { username, email, password } = parsed.data;
  const normalizedEmail = email.toLowerCase();

  const existing = db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .get();

  if (existing) {
    return { error: 'An account with this email already exists' };
  }

  const passwordHash = await hashPassword(password);

  const [created] = db
    .insert(users)
    .values({
      username,
      email: normalizedEmail,
      passwordHash,
    })
    .returning({
      id: users.id,
      username: users.username,
      email: users.email,
    })
    .all();

  await createSession(created);
  redirect('/');
}

export async function logoutAction() {
  await destroySession();
  redirect('/login');
}