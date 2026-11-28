/**
 * Secure reverse proxy to the Express API.
 *
 * Security properties:
 * - Explicit endpoint + method allowlist (not broad /api/* check)
 * - Auth routes are NOT proxied here (use /api/auth/* dedicated routes)
 * - Requires authenticated session for all requests
 * - Rejects path traversal and unknown segments
 * - Origin header check on all state-changing methods (CSRF mitigation)
 * - Never forwards cookies or JWT to the browser
 * - No-cache headers on all responses
 * - Validates API_BASE_URL is not localhost in production
 */

import { type NextRequest, NextResponse } from 'next/server';
import { getToken } from '@/lib/auth';

const API_BASE = process.env.API_BASE_URL;

// ─── Allowlist ────────────────────────────────────────────
// Maps allowed path patterns → allowed HTTP methods.
// Path patterns use :param placeholders matching [a-f0-9-]{36} (UUID).
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

const ALLOWED_ROUTES: { pattern: RegExp; methods: string[] }[] = [
  // Tickets
  { pattern: new RegExp(`^api/tickets$`), methods: ['GET', 'POST'] },
  { pattern: new RegExp(`^api/tickets/${UUID}$`), methods: ['GET', 'PATCH', 'DELETE'] },
  { pattern: new RegExp(`^api/tickets/${UUID}/status$`), methods: ['PATCH'] },
  { pattern: new RegExp(`^api/tickets/${UUID}/priority$`), methods: ['PATCH'] },
  // Comments
  { pattern: new RegExp(`^api/tickets/${UUID}/comments$`), methods: ['GET', 'POST'] },
  // Activity
  { pattern: new RegExp(`^api/tickets/${UUID}/activity$`), methods: ['GET'] },
  // Dashboard
  { pattern: new RegExp(`^api/dashboard/stats$`), methods: ['GET'] },
];

function isAllowed(path: string, method: string): boolean {
  for (const route of ALLOWED_ROUTES) {
    if (route.pattern.test(path) && route.methods.includes(method)) return true;
  }
  return false;
}

function getApiBase(): string | null {
  const base = API_BASE ?? '';
  if (!base) return null;
  if (process.env.NODE_ENV === 'production' && /localhost|127\.0\.0\.1/.test(base)) return null;
  return base;
}

function isSafeOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (!origin || !host) return false;
  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}

async function proxy(
  method: string,
  req: NextRequest,
  params: { path: string[] },
): Promise<NextResponse> {
  // Build the API path
  const pathSegments = (params.path ?? []).map((s) => s.trim());

  // Reject path traversal
  if (pathSegments.some((s) => s === '..' || s === '.' || s.includes('/') || s.includes('\0'))) {
    return NextResponse.json({ error: 'Invalid path' }, { status: 400 });
  }

  const apiPath = pathSegments.join('/');

  // Check allowlist
  if (!isAllowed(apiPath, method)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // Validate API base URL
  const base = getApiBase();
  if (!base) {
    return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
  }

  // Require authentication
  const token = await getToken();
  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // CSRF check for state-changing methods
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
    if (!isSafeOrigin(req)) {
      return NextResponse.json({ error: 'CSRF check failed' }, { status: 403 });
    }
  }

  const url = `${base}/${apiPath}${req.nextUrl.search}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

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
      redirect: 'error',
      cache: 'no-store',
    });

    const data: unknown = await upstream.json();

    return NextResponse.json(data, {
      status: upstream.status,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Pragma': 'no-cache',
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    if (msg.includes('redirect')) {
      return NextResponse.json({ error: 'Unexpected redirect from upstream' }, { status: 502 });
    }
    return NextResponse.json({ error: 'Upstream request failed' }, { status: 502 });
  }
}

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
