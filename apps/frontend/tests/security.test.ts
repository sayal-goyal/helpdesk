import { describe, it, expect, beforeEach, afterEach, mock } from 'bun:test';
import { NextRequest } from 'next/server';

const mockApiLogin = mock(async () => ({
  token: 'jwt-secret-token-value',
  user: {
    id: 'user-1',
    name: 'Test User',
    email: 'user@example.com',
    role: 'USER',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
}));

const mockApiRegister = mock(async () => ({
  user: {
    id: 'user-1',
    name: 'Test User',
    email: 'user@example.com',
    role: 'USER',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
}));

const mockApiGetMe = mock(async () => ({
  id: 'user-1',
  name: 'Test User',
  email: 'user@example.com',
  role: 'USER',
  createdAt: '2026-01-01T00:00:00.000Z',
}));

let mockCookieToken: string | null = 'valid-session-jwt';
const mockSetAuthCookie = mock(async () => undefined);
const mockClearAuthCookie = mock(async () => {
  mockCookieToken = null;
});
const mockGetToken = mock(async () => mockCookieToken);

mock.module('@/lib/api', () => ({
  ApiError: class ApiError extends Error {
    constructor(
      public readonly status: number,
      public readonly code: string,
      message: string,
    ) {
      super(message);
    }
  },
  apiLogin: mockApiLogin,
  apiRegister: mockApiRegister,
  apiGetMe: mockApiGetMe,
}));

mock.module('@/lib/auth', () => ({
  setAuthCookie: mockSetAuthCookie,
  clearAuthCookie: mockClearAuthCookie,
  getToken: mockGetToken,
}));

import { isSafeOrigin } from '@/lib/security';
import { POST as loginPost } from '@/app/api/auth/login/route';
import { POST as registerPost } from '@/app/api/auth/register/route';
import { POST as logoutPost } from '@/app/api/auth/logout/route';
import { GET as meGet } from '@/app/api/auth/me/route';
import { POST as proxyPost, GET as proxyGet } from '@/app/api/proxy/[...path]/route';

function makeRequest(
  url: string,
  init: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
  } = {},
): NextRequest {
  return new NextRequest(url, {
    method: init.method ?? 'POST',
    headers: init.headers,
    body: init.body,
  });
}

function assertNoStore(res: Response) {
  const cc = res.headers.get('cache-control') ?? '';
  expect(cc).toContain('no-store');
  expect(res.headers.get('pragma')).toBe('no-cache');
}

describe('Complete Origin / CSRF validation', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.TRUSTED_ORIGINS;
    delete process.env.APP_URL;
    delete process.env.VERCEL_URL;
    delete process.env.VERCEL_BRANCH_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('rejects requests without Origin header', () => {
    const req = makeRequest('https://helpdesk.example.com/api/auth/login', {
      headers: { host: 'helpdesk.example.com', 'x-forwarded-proto': 'https' },
    });
    expect(isSafeOrigin(req)).toBe(false);
  });

  it('rejects same-host scheme downgrade (http origin vs https server)', () => {
    const req = makeRequest('https://helpdesk.example.com/api/auth/login', {
      headers: {
        origin: 'http://helpdesk.example.com',
        host: 'helpdesk.example.com',
        'x-forwarded-proto': 'https',
      },
    });
    expect(isSafeOrigin(req)).toBe(false);
  });

  it('rejects different port on same host', () => {
    const req = makeRequest('https://helpdesk.example.com/api/auth/login', {
      headers: {
        origin: 'https://helpdesk.example.com:8443',
        host: 'helpdesk.example.com',
        'x-forwarded-proto': 'https',
      },
    });
    expect(isSafeOrigin(req)).toBe(false);
  });

  it('rejects cross-site sec-fetch-site even if headers look similar', () => {
    const req = makeRequest('https://helpdesk.example.com/api/auth/login', {
      headers: {
        origin: 'https://helpdesk.example.com',
        host: 'helpdesk.example.com',
        'x-forwarded-proto': 'https',
        'sec-fetch-site': 'cross-site',
      },
    });
    expect(isSafeOrigin(req)).toBe(false);
  });

  it('accepts matching complete origin (scheme + host)', () => {
    const req = makeRequest('https://helpdesk.example.com/api/auth/login', {
      headers: {
        origin: 'https://helpdesk.example.com',
        host: 'helpdesk.example.com',
        'x-forwarded-proto': 'https',
      },
    });
    expect(isSafeOrigin(req)).toBe(true);
  });

  it('accepts explicitly configured APP_URL complete origin', () => {
    process.env.APP_URL = 'https://portal.helpdesk.example.com/app';
    const req = makeRequest('http://internal/api/auth/login', {
      headers: {
        origin: 'https://portal.helpdesk.example.com',
        host: 'internal',
      },
    });
    expect(isSafeOrigin(req)).toBe(true);
  });
});

describe('Auth & Proxy CSRF enforcement and no-store headers', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv, API_BASE_URL: 'https://api.example.com' };
    mockCookieToken = 'valid-session-jwt';
    mockSetAuthCookie.mockClear();
    mockClearAuthCookie.mockClear();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('login rejects cross-origin and scheme-downgrade POSTs with 403 + no-store', async () => {
    const req = makeRequest('https://helpdesk.example.com/api/auth/login', {
      headers: {
        origin: 'http://helpdesk.example.com',
        host: 'helpdesk.example.com',
        'x-forwarded-proto': 'https',
      },
      body: JSON.stringify({ email: 'u@example.com', password: 'password123' }),
    });
    const res = await loginPost(req);
    expect(res.status).toBe(403);
    assertNoStore(res);
    expect(mockSetAuthCookie).not.toHaveBeenCalled();
  });

  it('login returns 200 with no-store headers on matching complete origin', async () => {
    const req = makeRequest('https://helpdesk.example.com/api/auth/login', {
      headers: {
        origin: 'https://helpdesk.example.com',
        host: 'helpdesk.example.com',
        'x-forwarded-proto': 'https',
      },
      body: JSON.stringify({ email: 'u@example.com', password: 'password123' }),
    });
    const res = await loginPost(req);
    expect(res.status).toBe(200);
    assertNoStore(res);
    expect(mockSetAuthCookie).toHaveBeenCalledTimes(1);
  });

  it('register rejects CSRF mismatch with 403 + no-store, and returns no-store on 201', async () => {
    const badReq = makeRequest('https://helpdesk.example.com/api/auth/register', {
      headers: {
        origin: 'https://evil.example.com',
        host: 'helpdesk.example.com',
        'x-forwarded-proto': 'https',
      },
      body: JSON.stringify({ name: 'User', email: 'u@example.com', password: 'password123' }),
    });
    const badRes = await registerPost(badReq);
    expect(badRes.status).toBe(403);
    assertNoStore(badRes);

    const goodReq = makeRequest('https://helpdesk.example.com/api/auth/register', {
      headers: {
        origin: 'https://helpdesk.example.com',
        host: 'helpdesk.example.com',
        'x-forwarded-proto': 'https',
      },
      body: JSON.stringify({ name: 'User', email: 'u@example.com', password: 'password123' }),
    });
    const goodRes = await registerPost(goodReq);
    expect(goodRes.status).toBe(201);
    assertNoStore(goodRes);
  });

  it('logout rejects CSRF mismatch without clearing cookie and adds no-store on all responses', async () => {
    const badReq = makeRequest('https://helpdesk.example.com/api/auth/logout', {
      headers: {
        origin: 'http://helpdesk.example.com',
        host: 'helpdesk.example.com',
        'x-forwarded-proto': 'https',
      },
    });
    const badRes = await logoutPost(badReq);
    expect(badRes.status).toBe(403);
    assertNoStore(badRes);
    expect(mockClearAuthCookie).not.toHaveBeenCalled();

    const goodReq = makeRequest('https://helpdesk.example.com/api/auth/logout', {
      headers: {
        origin: 'https://helpdesk.example.com',
        host: 'helpdesk.example.com',
        'x-forwarded-proto': 'https',
      },
    });
    const goodRes = await logoutPost(goodReq);
    expect(goodRes.status).toBe(200);
    assertNoStore(goodRes);
    expect(mockClearAuthCookie).toHaveBeenCalledTimes(1);
  });

  it('me adds no-store headers on both 401 and 200 responses', async () => {
    mockCookieToken = null;
    const unauthRes = await meGet();
    expect(unauthRes.status).toBe(401);
    assertNoStore(unauthRes);

    mockCookieToken = 'valid-session-jwt';
    const okRes = await meGet();
    expect(okRes.status).toBe(200);
    assertNoStore(okRes);
  });

  it('proxy rejects path traversal, disallowed routes, and scheme-mismatched CSRF with no-store', async () => {
    const traversalReq = makeRequest('https://helpdesk.example.com/api/proxy/api/tickets/..', {
      method: 'GET',
    });
    const traversalRes = await proxyGet(traversalReq, {
      params: Promise.resolve({ path: ['api', 'tickets', '..'] }),
    });
    expect(traversalRes.status).toBe(400);
    assertNoStore(traversalRes);

    const authProxyReq = makeRequest('https://helpdesk.example.com/api/proxy/api/auth/login', {
      method: 'POST',
      headers: {
        origin: 'https://helpdesk.example.com',
        host: 'helpdesk.example.com',
        'x-forwarded-proto': 'https',
      },
    });
    const authProxyRes = await proxyPost(authProxyReq, {
      params: Promise.resolve({ path: ['api', 'auth', 'login'] }),
    });
    expect(authProxyRes.status).toBe(403);
    assertNoStore(authProxyRes);

    const csrfProxyReq = makeRequest('https://helpdesk.example.com/api/proxy/api/tickets', {
      method: 'POST',
      headers: {
        origin: 'http://helpdesk.example.com',
        host: 'helpdesk.example.com',
        'x-forwarded-proto': 'https',
      },
      body: JSON.stringify({ title: 'Test', description: 'Test description', category: 'GENERAL' }),
    });
    const csrfProxyRes = await proxyPost(csrfProxyReq, {
      params: Promise.resolve({ path: ['api', 'tickets'] }),
    });
    expect(csrfProxyRes.status).toBe(403);
    assertNoStore(csrfProxyRes);
  });
});
