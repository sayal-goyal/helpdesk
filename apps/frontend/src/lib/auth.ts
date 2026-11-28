/**
 * Server-side auth utilities.
 * Cookie management for JWT HttpOnly tokens.
 */

import { cookies } from 'next/headers';
import { apiGetMe, ApiError } from './api';
import type { UserResponse } from '@helpdesk/contracts';

const COOKIE_NAME = 'hd_token';
const COOKIE_MAX_AGE = 60 * 60; // 1 hour (matches JWT expiry)

export async function setAuthCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: COOKIE_MAX_AGE,
    path: '/',
  });
}

export async function clearAuthCookie(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(COOKIE_NAME)?.value ?? null;
}

export async function getAuthUser(): Promise<UserResponse | null> {
  const token = await getToken();
  if (!token) return null;

  try {
    return await apiGetMe(token);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      return null;
    }
    return null;
  }
}
