import { describe, it, expect, afterEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { buildSwaggerSpec, swaggerSpec } from '../src/config/swagger.js';

const EXPECTED_API_OPERATIONS: Array<[string, string]> = [
  ['/auth/register', 'post'],
  ['/auth/login', 'post'],
  ['/auth/me', 'get'],
  ['/tickets', 'get'],
  ['/tickets', 'post'],
  ['/tickets/{id}', 'get'],
  ['/tickets/{id}', 'patch'],
  ['/tickets/{id}', 'delete'],
  ['/tickets/{id}/status', 'patch'],
  ['/tickets/{id}/priority', 'patch'],
  ['/tickets/{ticketId}/comments', 'get'],
  ['/tickets/{ticketId}/comments', 'post'],
  ['/tickets/{ticketId}/activity', 'get'],
  ['/dashboard/stats', 'get'],
];

describe('API Documentation & OpenAPI Availability', () => {
  const originalVercel = process.env.VERCEL;

  afterEach(() => {
    if (originalVercel === undefined) {
      delete process.env.VERCEL;
    } else {
      process.env.VERCEL = originalVercel;
    }
  });

  it('GET /api/docs.json returns static OpenAPI 3.0.3 spec documenting all 14 API endpoints and /health', async () => {
    const res = await request(app).get('/api/docs.json');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body.openapi).toBe('3.0.3');

    const paths = res.body.paths as Record<string, Record<string, unknown>>;
    expect(paths['/health']?.['get']).toBeDefined();

    for (const [routePath, method] of EXPECTED_API_OPERATIONS) {
      expect(paths[routePath]?.[method], `Missing ${method.toUpperCase()} ${routePath}`).toBeDefined();
    }
    expect(EXPECTED_API_OPERATIONS).toHaveLength(14);
  });

  it('static openapiSpec stays synchronized with @openapi JSDoc annotations', () => {
    const liveSpec = buildSwaggerSpec();
    expect(swaggerSpec).toEqual(liveSpec);
  });

  it('GET /api/docs redirects to /api/docs/', async () => {
    const res = await request(app).get('/api/docs');
    expect(res.status).toBe(301);
    expect(res.headers['location']).toBe('/api/docs/');
  });

  it('GET /api/docs/ serves Swagger UI HTML with external init script and local assets in dev', async () => {
    delete process.env.VERCEL;

    const htmlRes = await request(app).get('/api/docs/');
    expect(htmlRes.status).toBe(200);
    expect(htmlRes.headers['content-type']).toMatch(/text\/html/);
    expect(htmlRes.text).toContain('<div id="swagger-ui"></div>');
    expect(htmlRes.text).toContain('src="./swagger-ui-bundle.js"');
    expect(htmlRes.text).toContain('src="/api/docs/swagger-ui-init.js"');
    expect(htmlRes.text).not.toMatch(/<script>\s*window\.onload/);

    const initRes = await request(app).get('/api/docs/swagger-ui-init.js');
    expect(initRes.status).toBe(200);
    expect(initRes.headers['content-type']).toMatch(/javascript/);
    expect(initRes.text).toContain("url: '/api/docs.json'");

    const bundleRes = await request(app).get('/api/docs/swagger-ui-bundle.js');
    expect(bundleRes.status).toBe(200);

    const cssRes = await request(app).get('/api/docs/swagger-ui.css');
    expect(cssRes.status).toBe(200);
  });

  it('GET /api/docs/ switches to pinned CDN assets in Vercel production without breaking init script', async () => {
    process.env.VERCEL = '1';

    const htmlRes = await request(app).get('/api/docs/');
    expect(htmlRes.status).toBe(200);
    expect(htmlRes.text).toContain('https://cdn.jsdelivr.net/npm/swagger-ui-dist@');
    expect(htmlRes.text).toContain('src="/api/docs/swagger-ui-init.js"');

    const jsonRes = await request(app).get('/api/docs.json');
    expect(jsonRes.status).toBe(200);
    expect(jsonRes.body.paths['/tickets']).toBeDefined();
  });

  it('relaxes CSP only on /api/docs while keeping strict global Helmet CSP on API routes', async () => {
    const docsRes = await request(app).get('/api/docs/');
    const docsCsp = docsRes.headers['content-security-policy'];
    expect(docsCsp).toBeDefined();
    expect(docsCsp).not.toContain('upgrade-insecure-requests');
    expect(docsCsp).toContain('https://cdn.jsdelivr.net');
    expect(docsCsp).toContain("connect-src 'self'");

    const healthRes = await request(app).get('/api/health');
    const apiCsp = healthRes.headers['content-security-policy'];
    expect(apiCsp).toBeDefined();
    expect(apiCsp).toContain("script-src 'self'");
    expect(apiCsp).not.toContain('cdn.jsdelivr.net');
    expect(apiCsp).toContain('upgrade-insecure-requests');
  });
});
