import { type NextRequest, NextResponse } from 'next/server';
import { apiLogin } from '@/lib/api';
import { setAuthCookie } from '@/lib/auth';
import { ApiError } from '@/lib/api';

export async function POST(req: NextRequest) {
  try {
    const { email, password } = (await req.json()) as { email: string; password: string };

    const result = await apiLogin(email, password);
    await setAuthCookie(result.token);

    return NextResponse.json(
      { user: result.user },
      { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' } },
    );
  } catch (err) {
    if (err instanceof ApiError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}
