import { type NextRequest } from 'next/server';
import { clearAuthCookie } from '@/lib/auth';
import { enforceMutationCsrf, jsonNoStore } from '@/lib/security';

export async function POST(req: NextRequest) {
  const csrfError = enforceMutationCsrf(req);
  if (csrfError) return csrfError;

  await clearAuthCookie();
  return jsonNoStore({ ok: true });
}
