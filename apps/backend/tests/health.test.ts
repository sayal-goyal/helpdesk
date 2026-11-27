import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

describe('Health Endpoint', () => {
  it('GET /api/health returns 200 with healthy status', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('healthy');
    expect(response.body.data.timestamp).toBeDefined();
    expect(response.body.data.uptime).toBeGreaterThanOrEqual(0);
    expect(response.body.data.environment).toBeDefined();
  });

  it('GET /api/health response matches ApiResponse shape', async () => {
    const response = await request(app).get('/api/health');

    expect(response.body).toHaveProperty('success');
    expect(response.body).toHaveProperty('data');
    expect(response.body).not.toHaveProperty('error');
  });
});

describe('Error Handling', () => {
  it('returns 404 for unknown API routes', async () => {
    const response = await request(app).get('/api/nonexistent');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('NOT_FOUND');
    expect(response.body.error.message).toBeDefined();
  });

  it('returns JSON content type for API errors', async () => {
    const response = await request(app).get('/api/nonexistent');

    expect(response.headers['content-type']).toMatch(/application\/json/);
  });

  it('applies security headers via Helmet', async () => {
    const response = await request(app).get('/api/health');

    // Helmet sets various security headers
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBeDefined();
  });

  it('rejects oversized JSON bodies', async () => {
    // Create a payload > 1MB
    const largeBody = { data: 'x'.repeat(1024 * 1024 + 1) };

    const response = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send(largeBody);

    // Express body-parser returns 413 for oversized payloads
    expect(response.status).toBe(413);
    expect(response.body.success).toBe(false);
  });
});

describe('CORS', () => {
  it('includes CORS headers for allowed origin', async () => {
    const response = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:3000');

    expect(response.headers['access-control-allow-origin']).toBeDefined();
  });
});
