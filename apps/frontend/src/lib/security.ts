import { type NextRequest, NextResponse } from 'next/server';

export const NO_STORE_HEADERS: Readonly<Record<string, string>> = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  Pragma: 'no-cache',
  Expires: '0',
};

/**
 * Returns a NextResponse.json payload with strict no-store caching headers.
 */
export function jsonNoStore(
  body: unknown,
  init?: Omit<ResponseInit, 'headers'> & { headers?: HeadersInit },
): NextResponse {
  const headers = new Headers(init?.headers);
  for (const [key, value] of Object.entries(NO_STORE_HEADERS)) {
    headers.set(key, value);
  }
  return NextResponse.json(body, { ...init, headers });
}

/**
 * Parses a raw Origin header value and ensures it is a pure http(s) origin
 * (scheme + host + optional port, no path/query/hash, non-opaque).
 */
export function normalizeOrigin(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (parsed.origin === 'null') return null;
    if (trimmed !== parsed.origin) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function addParsedOrigin(target: Set<string>, candidate: string | undefined): void {
  if (!candidate) return;
  const trimmed = candidate.trim();
  if (!trimmed) return;
  try {
    const parsed = new URL(trimmed);
    if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.origin !== 'null') {
      target.add(parsed.origin);
    }
  } catch {
    // Ignore malformed optional environment entries
  }
}

/**
 * Collects complete trusted origins (scheme + host + port) for the current request.
 */
export function getTrustedOrigins(req: NextRequest): Set<string> {
  const trusted = new Set<string>();

  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  const urlProto = req.nextUrl?.protocol?.replace(/:$/, '').toLowerCase();
  const proto = forwardedProto || urlProto;

  const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const headerHost = req.headers.get('host')?.trim();
  const urlHost = req.nextUrl?.host;
  const host = forwardedHost || headerHost || urlHost;

  if ((proto === 'http' || proto === 'https') && host) {
    addParsedOrigin(trusted, `${proto}://${host}`);
  }

  if (process.env.TRUSTED_ORIGINS) {
    for (const entry of process.env.TRUSTED_ORIGINS.split(',')) {
      addParsedOrigin(trusted, entry);
    }
  }

  addParsedOrigin(trusted, process.env.APP_URL);
  if (process.env.VERCEL_URL) addParsedOrigin(trusted, `https://${process.env.VERCEL_URL}`);
  if (process.env.VERCEL_BRANCH_URL) {
    addParsedOrigin(trusted, `https://${process.env.VERCEL_BRANCH_URL}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    addParsedOrigin(trusted, `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }

  return trusted;
}

/**
 * Validates that a mutation request originates from a complete trusted origin
 * (comparing full scheme + host + port, not host alone).
 */
export function isSafeOrigin(req: NextRequest): boolean {
  const secFetchSite = req.headers.get('sec-fetch-site')?.trim().toLowerCase();
  if (secFetchSite === 'cross-site') return false;

  const origin = normalizeOrigin(req.headers.get('origin'));
  if (!origin) return false;

  const trustedOrigins = getTrustedOrigins(req);
  return trustedOrigins.has(origin);
}

const MUTATION_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

/**
 * Enforces origin/CSRF protection for state-changing requests.
 * Returns a 403 no-store response when validation fails, or null when valid.
 */
export function enforceMutationCsrf(req: NextRequest): NextResponse | null {
  if (!MUTATION_METHODS.has(req.method.toUpperCase())) return null;
  if (!isSafeOrigin(req)) {
    return jsonNoStore({ error: 'CSRF check failed' }, { status: 403 });
  }
  return null;
}

/**
 * Resolves and validates the server-only Express API base URL.
 * Rejects missing or loopback URLs in production.
 */
export function getApiBaseUrl(options: { allowDevFallback?: boolean } = {}): string | null {
  const raw = process.env.API_BASE_URL?.trim();
  const base = raw || (options.allowDevFallback && process.env.NODE_ENV !== 'production' ? 'http://localhost:4000' : '');
  if (!base) return null;

  try {
    const parsed = new URL(base);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (
      process.env.NODE_ENV === 'production' &&
      ['localhost', '127.0.0.1', '0.0.0.0', '::1', '[::1]'].includes(parsed.hostname.toLowerCase())
    ) {
      return null;
    }
    return base.replace(/\/+$/, '');
  } catch {
    return null;
  }
}
