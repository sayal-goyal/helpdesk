import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

describe('Auth Endpoints - Validation', () => {
  describe('POST /api/auth/register', () => {
    it('rejects missing fields with 422', async () => {
      const response = await request(app).post('/api/auth/register').send({});
      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects short password with 422', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Test User',
        email: 'test@example.com',
        password: 'short',
      });
      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
    });

    it('rejects invalid email format with 422', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Test User',
        email: 'not-an-email',
        password: 'validpassword123',
      });
      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
    });

    it('rejects name too short with 422', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'valid@example.com',
        password: 'validpassword123',
      });
      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
    });

    it('rejects password over 72 characters with 422', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Test User',
        email: 'test@example.com',
        password: 'a'.repeat(73),
      });
      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/auth/login', () => {
    it('rejects missing credentials with 422', async () => {
      const response = await request(app).post('/api/auth/login').send({});
      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects invalid email format with 422', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: 'invalid',
        password: 'password123',
      });
      expect(response.status).toBe(422);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/auth/me', () => {
    it('rejects unauthenticated request with 401', async () => {
      const response = await request(app).get('/api/auth/me');
      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects invalid Bearer token with 401', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.token.here');
      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    it('rejects malformed Authorization header with 401', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Basic somevalue');
      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });
  });
});
