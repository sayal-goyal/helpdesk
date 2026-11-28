import { NextResponse } from 'next/server';
import { getToken } from '@/lib/auth';
import { apiGetMe, ApiError } from '@/lib/api';

export async function GET() {
  const token = await getToken();
  if (!token) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  try {
    const user = await apiGetMe(token);
    return NextResponse.json(
      { user },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } },
    );
  } catch (err) {
    if (err instanceof ApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to fetch user' }, { status: 500 });
  }
}
