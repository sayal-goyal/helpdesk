import { getToken } from '@/lib/auth';
import { apiGetMe, ApiError } from '@/lib/api';
import { jsonNoStore } from '@/lib/security';

export async function GET() {
  const token = await getToken();
  if (!token) {
    return jsonNoStore({ error: 'Not authenticated' }, { status: 401 });
  }

  try {
    const user = await apiGetMe(token);
    return jsonNoStore({ user });
  } catch (err) {
    if (err instanceof ApiError) {
      return jsonNoStore({ error: err.message }, { status: err.status });
    }
    return jsonNoStore({ error: 'Failed to fetch user' }, { status: 500 });
  }
}
