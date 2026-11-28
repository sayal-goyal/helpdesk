import { type NextRequest } from 'next/server';
import { apiRegister, ApiError } from '@/lib/api';
import { enforceMutationCsrf, jsonNoStore } from '@/lib/security';

export async function POST(req: NextRequest) {
  const csrfError = enforceMutationCsrf(req);
  if (csrfError) return csrfError;

  try {
    const { name, email, password } = (await req.json()) as {
      name: string;
      email: string;
      password: string;
    };

    const result = await apiRegister(name, email, password);
    return jsonNoStore({ user: result.user }, { status: 201 });
  } catch (err) {
    if (err instanceof ApiError) {
      return jsonNoStore({ error: err.message }, { status: err.status });
    }
    return jsonNoStore({ error: 'Registration failed' }, { status: 500 });
  }
}
