/**
 * SSRF-safe reverse proxy to the Express API.
 * Only forwards requests to /api/* paths at API_BASE_URL.
 * Never follows redirects to external hosts.
 */

import { type NextRequest, NextResponse } from 'next/server';
import { getToken } from '@/lib/auth';

const API_BASE = process.env.API_BASE_URL ?? 'http://localhost:4000';

export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxy('GET', req, await params);
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxy('POST', req, await params);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxy('PATCH', req, await params);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxy('DELETE', req, await params);
}

async function proxy(
  method: string,
  req: NextRequest,
  params: { path: string[] },
): Promise<NextResponse> {
  const pathSegments = params.path ?? [];
  const apiPath = pathSegments.join('/');

  // SSRF guard: only forward to /api/* paths
  if (!apiPath.startsWith('api/')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const token = await getToken();
  const search = req.nextUrl.search;
  const url = `${API_BASE}/${apiPath}${search}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let body: string | undefined;
  if (method !== 'GET' && method !== 'DELETE') {
    try {
      body = JSON.stringify(await req.json());
    } catch {
      body = undefined;
    }
  }

  try {
    const upstream = await fetch(url, {
      method,
      headers,
      body,
      redirect: 'error', // never follow redirects
      cache: 'no-store',
    });

    const data: unknown = await upstream.json();
    return NextResponse.json(data, { status: upstream.status });
  } catch {
    return NextResponse.json({ error: 'Upstream request failed' }, { status: 502 });
  }
}
