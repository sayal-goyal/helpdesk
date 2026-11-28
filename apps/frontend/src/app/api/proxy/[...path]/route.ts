/**
 * Secure reverse proxy to the Express API.
 *
 * Security properties:
 * - Explicit endpoint + method allowlist (not broad /api/* check)
 * - Auth routes are NOT proxied here (use /api/auth/* dedicated routes)
 * - Requires authenticated session for all requests
 * - Rejects path traversal and unknown segments
 * - Shared complete-origin CSRF validation on all state-changing methods
 * - Never forwards cookies or JWT to the browser
 * - No-store headers on all responses
 * - Validates API_BASE_URL is not localhost in production
 */

import { type NextRequest, type NextResponse } from 'next/server';
import { getToken } from '@/lib/auth';
import { enforceMutationCsrf, getApiBaseUrl, jsonNoStore } from '@/lib/security';

// ─── Allowlist ────────────────────────────────────────────
// Maps allowed path patterns → allowed HTTP methods.
// Path patterns use UUID matching [a-f0-9-]{36}.
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

const ALLOWED_ROUTES: { pattern: RegExp; methods: string[] }[] = [
  // Tickets
  { pattern: /^api\/tickets$/, methods: ['GET', 'POST'] },
  { pattern: new RegExp(`^api/tickets/${UUID}$`), methods: ['GET', 'PATCH', 'DELETE'] },
  { pattern: new RegExp(`^api/tickets/${UUID}/status$`), methods: ['PATCH'] },
  { pattern: new RegExp(`^api/tickets/${UUID}/priority$`), methods: ['PATCH'] },
  // Comments
  { pattern: new RegExp(`^api/tickets/${UUID}/comments$`), methods: ['GET', 'POST'] },
  // Activity
  { pattern: new RegExp(`^api/tickets/${UUID}/activity$`), methods: ['GET'] },
  // Dashboard
  { pattern: /^api\/dashboard\/stats$/, methods: ['GET'] },
];

function isAllowed(path: string, method: string): boolean {
  for (const route of ALLOWED_ROUTES) {
    if (route.pattern.test(path) && route.methods.includes(method)) return true;
  }
  return false;
}

async function proxy(
  method: string,
  req: NextRequest,
  params: { path: string[] },
): Promise<NextResponse> {
  // Build the API path
  const pathSegments = (params.path ?? []).map((s) => s.trim());

  // Reject path traversal or malformed segments
  if (
    pathSegments.length === 0 ||
    pathSegments.some(
      (s) => !s || s === '..' || s === '.' || s.includes('/') || s.includes('\\') || s.includes('\0'),
    )
  ) {
    return jsonNoStore({ error: 'Invalid path' }, { status: 400 });
  }

  const apiPath = pathSegments.join('/');

  // Check allowlist
  if (!isAllowed(apiPath, method)) {
    return jsonNoStore({ error: 'Forbidden' }, { status: 403 });
  }

  // CSRF check for state-changing methods
  const csrfError = enforceMutationCsrf(req);
  if (csrfError) return csrfError;

  // Validate API base URL
  const base = getApiBaseUrl();
  if (!base) {
    return jsonNoStore({ error: 'Service unavailable' }, { status: 503 });
  }

  // Require authentication
  const token = await getToken();
  if (!token) {
    return jsonNoStore({ error: 'Unauthorized' }, { status: 401 });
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

    return jsonNoStore(data, { status: upstream.status });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    if (msg.includes('redirect')) {
      return jsonNoStore({ error: 'Unexpected redirect from upstream' }, { status: 502 });
    }
    return jsonNoStore({ error: 'Upstream request failed' }, { status: 502 });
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
