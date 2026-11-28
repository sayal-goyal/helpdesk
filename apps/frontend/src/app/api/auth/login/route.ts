import { type NextRequest } from 'next/server';
import { apiLogin, ApiError } from '@/lib/api';
import { setAuthCookie } from '@/lib/auth';
import { enforceMutationCsrf, jsonNoStore } from '@/lib/security';

export async function POST(req: NextRequest) {
  const csrfError = enforceMutationCsrf(req);
  if (csrfError) return csrfError;

  try {
    const { email, password } = (await req.json()) as { email: string; password: string };

    const result = await apiLogin(email, password);
    await setAuthCookie(result.token);

    return jsonNoStore({ user: result.user });
  } catch (err) {
    if (err instanceof ApiError) {
      return jsonNoStore({ error: err.message }, { status: err.status });
    }
    return jsonNoStore({ error: 'Login failed' }, { status: 500 });
  }
}
