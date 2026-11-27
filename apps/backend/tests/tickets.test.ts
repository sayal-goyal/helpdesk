import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

describe('Tickets Endpoints - Auth Guards', () => {
  it('GET /api/tickets rejects unauthenticated request with 401', async () => {
    const response = await request(app).get('/api/tickets');
    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('POST /api/tickets rejects unauthenticated request with 401', async () => {
    const response = await request(app).post('/api/tickets').send({
      title: 'Test ticket',
      description: 'This is a test ticket description',
      category: 'TECHNICAL',
    });
    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it('GET /api/tickets/:id rejects unauthenticated request with 401', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000001';
    const response = await request(app).get(`/api/tickets/${fakeId}`);
    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it('PATCH /api/tickets/:id rejects unauthenticated request with 401', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000001';
    const response = await request(app).patch(`/api/tickets/${fakeId}`).send({ title: 'New title' });
    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it('DELETE /api/tickets/:id rejects unauthenticated request with 401', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000001';
    const response = await request(app).delete(`/api/tickets/${fakeId}`);
    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it('PATCH /api/tickets/:id/status rejects unauthenticated request with 401', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000001';
    const response = await request(app)
      .patch(`/api/tickets/${fakeId}/status`)
      .send({ status: 'IN_PROGRESS' });
    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it('PATCH /api/tickets/:id/priority rejects unauthenticated request with 401', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000001';
    const response = await request(app)
      .patch(`/api/tickets/${fakeId}/priority`)
      .send({ priority: 'HIGH' });
    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });
});
