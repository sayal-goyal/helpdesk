import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

describe('Comments Endpoints - Auth Guards', () => {
  const fakeTicketId = '00000000-0000-0000-0000-000000000001';

  it('GET /api/tickets/:ticketId/comments rejects unauthenticated request with 401', async () => {
    const response = await request(app).get(`/api/tickets/${fakeTicketId}/comments`);
    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('POST /api/tickets/:ticketId/comments rejects unauthenticated request with 401', async () => {
    const response = await request(app)
      .post(`/api/tickets/${fakeTicketId}/comments`)
      .send({ message: 'A comment' });
    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });
});

describe('Activity Endpoints - Auth Guards', () => {
  const fakeTicketId = '00000000-0000-0000-0000-000000000001';

  it('GET /api/tickets/:ticketId/activity rejects unauthenticated request with 401', async () => {
    const response = await request(app).get(`/api/tickets/${fakeTicketId}/activity`);
    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });
});
