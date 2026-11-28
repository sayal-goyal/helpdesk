/**
 * Real PostgreSQL Integration Tests.
 *
 * Requires a live PostgreSQL database pointed to by DATABASE_URL with Prisma
 * migrations already applied (`bunx prisma migrate deploy`).
 *
 * Never uses mocked persistence — fails loudly if DATABASE_URL is absent or unreachable.
 */
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { ActivityEventType, TicketStatus } from '@helpdesk/contracts';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required to run PostgreSQL integration tests');
}
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  process.env.JWT_SECRET = 'integration-test-jwt-secret-key-min-32-chars';
}

import app from '../../src/app.js';
import { prisma, disconnectDatabase, lockTicket } from '../../src/database/index.js';
import { eventDispatcher } from '../../src/events/index.js';
import * as authService from '../../src/modules/auth/auth.service.js';
import * as ticketsService from '../../src/modules/tickets/tickets.service.js';
import * as commentsService from '../../src/modules/comments/comments.service.js';

async function cleanDatabase() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "helpdesk"."activity_logs", "helpdesk"."comments", "helpdesk"."tickets", "helpdesk"."users" RESTART IDENTITY CASCADE',
  );
}

async function seedUser(name: string, email: string, password = 'Password123!') {
  return authService.register({ name, email: email.trim().toLowerCase(), password });
}

async function createAdminAccount(name: string, email: string, password = 'AdminPassword123!') {
  const passwordHash = await bcrypt.hash(password, 4);
  const admin = await prisma.user.create({
    data: { name, email: email.toLowerCase(), passwordHash, role: 'ADMIN' },
  });
  const loginRes = await authService.login({ email: email.toLowerCase(), password });
  return {
    token: loginRes.token,
    user: admin,
  };
}

describe('Helpdesk PostgreSQL Integration Tests', () => {
  beforeAll(async () => {
    await prisma.$queryRaw`SELECT 1`;
    const tableCheck = await prisma.$queryRaw<{ exists: boolean }[]>`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'helpdesk' AND table_name = 'tickets'
      ) AS exists
    `;
    expect(tableCheck[0]?.exists).toBe(true);
  });

  beforeEach(async () => {
    await cleanDatabase();
  });

  afterAll(async () => {
    await cleanDatabase();
    await disconnectDatabase();
  });

  it('registers with normalized email, prevents duplicate email & role escalation, and authenticates /me', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Alice User',
      email: '  Alice.Test@Example.COM  ',
      password: 'Password123!',
    });
    expect(regRes.status).toBe(201);
    const reg = regRes.body.data as { token: string; user: { id: string; email: string; role: string } };
    expect(reg.user.email).toBe('alice.test@example.com');
    expect(reg.user.role).toBe('USER');
    expect((reg.user as Record<string, unknown>).passwordHash).toBeUndefined();

    const dup = await request(app).post('/api/auth/register').send({
      name: 'Alice Two',
      email: 'alice.test@example.com',
      password: 'Password123!',
    });
    expect(dup.status).toBe(409);

    const roleEscalation = await request(app).post('/api/auth/register').send({
      name: 'Mallory',
      email: 'mallory@example.com',
      password: 'Password123!',
      role: 'ADMIN',
    });
    expect(roleEscalation.status).toBe(422);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe('alice.test@example.com');
  });

  it('enforces RBAC and cross-user ticket isolation', async () => {
    const userA = await seedUser('User A', 'usera@example.com');
    const userB = await seedUser('User B', 'userb@example.com');
    const admin = await createAdminAccount('Admin', 'admin@example.com');

    // ADMIN cannot create tickets
    const adminCreate = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        title: 'Admin attempted ticket',
        description: 'Admins must not create tickets',
        category: 'GENERAL',
      });
    expect(adminCreate.status).toBe(403);

    // USER A creates ticket
    const createRes = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'VPN failure',
        description: 'Cannot connect to corporate VPN from home',
        category: 'TECHNICAL',
        priority: 'HIGH',
      });
    expect(createRes.status).toBe(201);
    const ticketId = createRes.body.data.id as string;

    // USER B cannot view, edit, delete, comment, or view activity
    expect(
      (await request(app).get(`/api/tickets/${ticketId}`).set('Authorization', `Bearer ${userB.token}`)).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .patch(`/api/tickets/${ticketId}`)
          .set('Authorization', `Bearer ${userB.token}`)
          .send({ title: 'Hijack' })
      ).status,
    ).toBe(403);
    expect(
      (await request(app).delete(`/api/tickets/${ticketId}`).set('Authorization', `Bearer ${userB.token}`)).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post(`/api/tickets/${ticketId}/comments`)
          .set('Authorization', `Bearer ${userB.token}`)
          .send({ message: 'Intruder comment' })
      ).status,
    ).toBe(404);

    // USER A cannot change status or priority
    expect(
      (
        await request(app)
          .patch(`/api/tickets/${ticketId}/status`)
          .set('Authorization', `Bearer ${userA.token}`)
          .send({ status: 'RESOLVED' })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch(`/api/tickets/${ticketId}/priority`)
          .set('Authorization', `Bearer ${userA.token}`)
          .send({ priority: 'URGENT' })
      ).status,
    ).toBe(403);

    // ADMIN cannot edit or delete user tickets
    expect(
      (
        await request(app)
          .patch(`/api/tickets/${ticketId}`)
          .set('Authorization', `Bearer ${admin.token}`)
          .send({ title: 'Admin edit' })
      ).status,
    ).toBe(403);
    expect(
      (await request(app).delete(`/api/tickets/${ticketId}`).set('Authorization', `Bearer ${admin.token}`)).status,
    ).toBe(403);
  });

  it('acquires real PostgreSQL FOR UPDATE row locks on helpdesk.tickets, resolves with both events, and blocks closed comments', async () => {
    const user = await seedUser('Bob', 'bob@example.com');
    const admin = await createAdminAccount('Admin', 'admin2@example.com');

    const created = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${user.token}`)
      .send({
        title: 'Email bounce issue',
        description: 'Outgoing emails bounce with 550 error',
        category: 'ACCOUNT',
      });
    const ticketId = created.body.data.id as string;

    // Direct lockTicket execution against real PostgreSQL UUID column
    const locked = await prisma.$transaction(
      async (tx) => lockTicket(tx, ticketId),
      { isolationLevel: 'Serializable' },
    );
    expect(locked?.id).toBe(ticketId);

    // No-op edit should not create activity log
    await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ title: 'Email bounce issue' })
      .expect(200);

    let logs = await prisma.activityLog.findMany({ where: { ticketId } });
    expect(logs).toHaveLength(1); // Only TICKET_CREATED

    // Edit changes title -> TICKET_UPDATED
    await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ title: 'Email bounce error 550' })
      .expect(200);

    // Admin comments
    const c1 = await request(app)
      .post(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ message: 'Investigating SPF records.' });
    expect(c1.status).toBe(201);
    expect(c1.body.data.user.role).toBe('ADMIN');

    // Admin resolves -> persists BOTH STATUS_CHANGED and TICKET_RESOLVED
    const resolveRes = await request(app)
      .patch(`/api/tickets/${ticketId}/status`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'RESOLVED' });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.resolvedAt).toBeTruthy();

    logs = await prisma.activityLog.findMany({
      where: { ticketId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    const eventTypes = logs.map((l) => l.eventType);
    expect(eventTypes).toContain(ActivityEventType.STATUS_CHANGED);
    expect(eventTypes).toContain(ActivityEventType.TICKET_RESOLVED);

    // Admin closes ticket -> commenting must be rejected
    await request(app)
      .patch(`/api/tickets/${ticketId}/status`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ status: 'CLOSED' })
      .expect(200);

    const closedComment = await request(app)
      .post(`/api/tickets/${ticketId}/comments`)
      .set('Authorization', `Bearer ${user.token}`)
      .send({ message: 'Too late comment' });
    expect(closedComment.status).toBe(400);
  });

  it('soft deletes tickets and isolates dashboard statistics for both USER and ADMIN', async () => {
    const userA = await seedUser('Alice', 'alice-dash@example.com');
    const userB = await seedUser('Bob', 'bob-dash@example.com');
    const admin = await createAdminAccount('Admin', 'admin-dash@example.com');

    const t1 = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Active ticket A', description: 'Needs attention soon', category: 'GENERAL' });
    const t2 = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Deleted ticket A', description: 'Will be soft deleted', category: 'GENERAL' });
    await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ title: 'Active ticket B', description: 'Belongs to user B', category: 'BILLING' });

    const deletedId = t2.body.data.id as string;
    await request(app)
      .delete(`/api/tickets/${deletedId}`)
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);

    // User A dashboard sees only 1 active ticket and activity for t1 only
    const userADash = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${userA.token}`)
      .expect(200);
    expect(userADash.body.data.totalTickets).toBe(1);
    expect(
      userADash.body.data.recentActivity.every((a: { ticketId: string }) => a.ticketId !== deletedId),
    ).toBe(true);

    // Admin dashboard sees 2 active tickets (t1 + userB ticket) and excludes deleted ticket activity
    const adminDash = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);
    expect(adminDash.body.data.totalTickets).toBe(2);
    expect(
      adminDash.body.data.recentActivity.every((a: { ticketId: string }) => a.ticketId !== deletedId),
    ).toBe(true);
    expect(t1.body.data.id).toBeTruthy();
  });

  it('rolls back ticket mutation in PostgreSQL if activity event dispatch fails', async () => {
    const user = await seedUser('Rollback User', 'rollback@example.com');
    const admin = await createAdminAccount('Rollback Admin', 'admin-rb@example.com');

    const created = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ title: 'Rollback test', description: 'Verify atomic tx rollback', category: 'TECHNICAL' });
    const ticketId = created.body.data.id as string;

    const spy = vi
      .spyOn(eventDispatcher, 'dispatch')
      .mockRejectedValueOnce(new Error('Simulated activity failure'));

    await expect(
      ticketsService.updateTicketStatus(ticketId, admin.user.id, TicketStatus.IN_PROGRESS),
    ).rejects.toThrow('Simulated activity failure');

    spy.mockRestore();

    const persisted = await prisma.ticket.findUnique({ where: { id: ticketId } });
    expect(persisted?.status).toBe(TicketStatus.OPEN);
  });

  it('handles concurrent mutations and comment vs close races safely under Serializable + FOR UPDATE', async () => {
    const user = await seedUser('Concurrent User', 'concurrent@example.com');
    const admin = await createAdminAccount('Concurrent Admin', 'admin-conc@example.com');

    const created = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ title: 'Concurrency ticket', description: 'Testing concurrent row locks', category: 'TECHNICAL' });
    const ticketId = created.body.data.id as string;

    // Move to RESOLVED first so CLOSED transition is allowed
    await ticketsService.updateTicketStatus(ticketId, admin.user.id, TicketStatus.RESOLVED);

    // Race: admin closes ticket while user posts a comment concurrently
    const [closeOutcome, commentOutcome] = await Promise.allSettled([
      ticketsService.updateTicketStatus(ticketId, admin.user.id, TicketStatus.CLOSED),
      commentsService.createComment(ticketId, user.user.id, false, 'Concurrent comment'),
    ]);

    // Closing must succeed (retries P2034 if serialized behind comment)
    expect(closeOutcome.status).toBe('fulfilled');

    const finalTicket = await prisma.ticket.findUnique({ where: { id: ticketId } });
    expect(finalTicket?.status).toBe(TicketStatus.CLOSED);

    // If comment won the lock first, it succeeded before CLOSED; if close won first, comment was rejected with 400.
    // Either way, invariant holds and no unexpected 500/serialization crash leaked.
    if (commentOutcome.status === 'rejected') {
      expect((commentOutcome.reason as { statusCode?: number }).statusCode).toBe(400);
    } else {
      const comments = await prisma.comment.findMany({ where: { ticketId } });
      expect(comments).toHaveLength(1);
    }

    // Also test concurrent priority updates converging via bounded retry
    const t2 = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${user.token}`)
      .send({ title: 'Priority race', description: 'Concurrent priority updates', category: 'GENERAL' });
    const t2Id = t2.body.data.id as string;

    const results = await Promise.all([
      ticketsService.updateTicketPriority(t2Id, admin.user.id, 'HIGH'),
      ticketsService.updateTicketPriority(t2Id, admin.user.id, 'URGENT'),
    ]);
    expect(results).toHaveLength(2);
    const finalT2 = await prisma.ticket.findUnique({ where: { id: t2Id } });
    expect(['HIGH', 'URGENT']).toContain(finalT2?.priority);
  });
});
