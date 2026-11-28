import { type NextRequest, NextResponse } from 'next/server';
import { apiRegister } from '@/lib/api';
import { ApiError } from '@/lib/api';

export async function POST(req: NextRequest) {
  try {
    const { name, email, password } = (await req.json()) as {
      name: string;
      email: string;
      password: string;
    };

    const result = await apiRegister(name, email, password);
    return NextResponse.json({ user: result.user }, { status: 201 });
  } catch (err) {
    if (err instanceof ApiError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
  }
}
