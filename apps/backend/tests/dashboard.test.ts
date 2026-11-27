import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

describe('Dashboard Endpoints - Auth Guards', () => {
  it('GET /api/dashboard/stats rejects unauthenticated request with 401', async () => {
    const response = await request(app).get('/api/dashboard/stats');
    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });
});
