/**
 * Test: Verify that commenting on a CLOSED ticket returns 400 BAD REQUEST.
 *
 * This is a unit-level integration test using the service directly with a mocked
 * Prisma client, so it does not require a live database.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TicketStatus } from '@helpdesk/contracts';

// Mock the database module before importing the service
vi.mock('../src/database/index.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/database/locking.js')>();
  return {
    lockTicket: actual.lockTicket,
    isSerializationConflict: actual.isSerializationConflict,
    withSerializableRetry: actual.withSerializableRetry,
    prisma: {
      ticket: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
      },
      comment: {
        create: vi.fn(),
      },
      activityLog: {
        create: vi.fn(),
      },
      $transaction: vi.fn(),
    },
  };
});

// Mock the event dispatcher
vi.mock('../src/events/index.js', () => ({
  eventDispatcher: {
    dispatch: vi.fn().mockResolvedValue(undefined),
    on: vi.fn(),
  },
}));

import { prisma } from '../src/database/index.js';
import { createComment } from '../src/modules/comments/comments.service.js';

describe('Comments Service - closed ticket guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('throws BadRequestError (400) when commenting on a CLOSED ticket', async () => {
    const closedTicket = {
      id: 'ticket-1',
      userId: 'user-1',
      status: TicketStatus.CLOSED,
      deletedAt: null,
    };

    (prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
      async (fn: (tx: typeof prisma) => Promise<unknown>) => {
        const mockTx = {
          $queryRaw: vi.fn().mockResolvedValue([{ id: closedTicket.id }]),
          ticket: {
            findFirst: vi.fn().mockResolvedValue(closedTicket),
            findUnique: vi.fn().mockResolvedValue(closedTicket),
          },
          comment: {
            create: vi.fn(),
          },
          activityLog: {
            create: vi.fn(),
          },
        };
        return fn(mockTx as unknown as typeof prisma);
      },
    );

    await expect(
      createComment('ticket-1', 'user-1', false, 'Hello!'),
    ).rejects.toMatchObject({
      message: 'Cannot comment on a closed ticket',
      statusCode: 400,
    });
  });

  it('throws BadRequestError (400) when ADMIN comments on a CLOSED ticket', async () => {
    const closedTicket = {
      id: 'ticket-1',
      userId: 'other-user',
      status: TicketStatus.CLOSED,
      deletedAt: null,
    };

    (prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
      async (fn: (tx: typeof prisma) => Promise<unknown>) => {
        const mockTx = {
          $queryRaw: vi.fn().mockResolvedValue([{ id: closedTicket.id }]),
          ticket: {
            findFirst: vi.fn().mockResolvedValue(closedTicket),
            findUnique: vi.fn().mockResolvedValue(closedTicket),
          },
          comment: {
            create: vi.fn(),
          },
          activityLog: {
            create: vi.fn(),
          },
        };
        return fn(mockTx as unknown as typeof prisma);
      },
    );

    await expect(
      createComment('ticket-1', 'admin-1', true, 'Admin comment'),
    ).rejects.toMatchObject({
      message: 'Cannot comment on a closed ticket',
      statusCode: 400,
    });
  });

  it('allows commenting on an OPEN ticket', async () => {
    const openTicket = {
      id: 'ticket-1',
      userId: 'user-1',
      status: TicketStatus.OPEN,
      deletedAt: null,
    };

    const createdComment = {
      id: 'comment-1',
      ticketId: 'ticket-1',
      userId: 'user-1',
      message: 'Hello!',
      createdAt: new Date('2024-01-01T00:00:00Z'),
      updatedAt: new Date('2024-01-01T00:00:00Z'),
      user: { id: 'user-1', name: 'Test User', role: 'USER' },
    };

    (prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
      async (fn: (tx: typeof prisma) => Promise<unknown>) => {
        const mockTx = {
          $queryRaw: vi.fn().mockResolvedValue([{ id: openTicket.id }]),
          ticket: {
            findFirst: vi.fn().mockResolvedValue(openTicket),
            findUnique: vi.fn().mockResolvedValue(openTicket),
          },
          comment: {
            create: vi.fn().mockResolvedValue(createdComment),
          },
          activityLog: {
            create: vi.fn(),
          },
        };
        return fn(mockTx as unknown as typeof prisma);
      },
    );

    const result = await createComment('ticket-1', 'user-1', false, 'Hello!');
    expect(result.message).toBe('Hello!');
    expect(result.id).toBe('comment-1');
  });
});
