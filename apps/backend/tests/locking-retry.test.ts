/**
 * Regression tests for PostgreSQL row locking (helpdesk.tickets + ::uuid + $queryRaw)
 * and Prisma P2034 / Postgres 40001 serialization conflict retry logic.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TicketStatus } from '@helpdesk/contracts';

const { mockDispatch } = vi.hoisted(() => ({ mockDispatch: vi.fn() }));

vi.mock('../src/database/index.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/database/locking.js')>();
  return {
    lockTicket: actual.lockTicket,
    isSerializationConflict: actual.isSerializationConflict,
    withSerializableRetry: actual.withSerializableRetry,
    prisma: {
      ticket: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      comment: {
        create: vi.fn(),
      },
      $transaction: vi.fn(),
    },
  };
});

vi.mock('../src/events/index.js', () => ({
  eventDispatcher: {
    dispatch: mockDispatch,
    on: vi.fn(),
  },
}));

import { prisma, lockTicket, isSerializationConflict, withSerializableRetry } from '../src/database/index.js';
import { updateTicketStatus } from '../src/modules/tickets/tickets.service.js';
import { createComment } from '../src/modules/comments/comments.service.js';
import type { TransactionClient } from '../src/events/index.js';

const TICKET_UUID = '11111111-1111-4111-8111-111111111111';

describe('lockTicket helper', () => {
  it('executes parameterized $queryRaw against helpdesk.tickets with ::uuid FOR UPDATE', async () => {
    const mockTicket = { id: TICKET_UUID, status: TicketStatus.OPEN };
    const queryRawMock = vi.fn().mockResolvedValue([{ id: TICKET_UUID }]);
    const findUniqueMock = vi.fn().mockResolvedValue(mockTicket);

    const tx = {
      $queryRaw: queryRawMock,
      ticket: { findUnique: findUniqueMock },
    } as unknown as TransactionClient;

    const result = await lockTicket(tx, TICKET_UUID);

    expect(result).toEqual(mockTicket);
    expect(queryRawMock).toHaveBeenCalledTimes(1);

    const [strings, ...params] = queryRawMock.mock.calls[0] as [TemplateStringsArray, ...unknown[]];
    const sql = strings.join('?');
    expect(sql).toContain('helpdesk.tickets');
    expect(sql).not.toContain('helpdesk."Ticket"');
    expect(sql).toContain('::uuid');
    expect(sql).toContain('FOR UPDATE');
    expect(params).toEqual([TICKET_UUID]);
    expect(findUniqueMock).toHaveBeenCalledWith({ where: { id: TICKET_UUID } });
  });
});

describe('isSerializationConflict & withSerializableRetry', () => {
  it('identifies Prisma P2034, Postgres 40001, and serialization error messages', () => {
    expect(isSerializationConflict({ code: 'P2034', message: 'Transaction failed' })).toBe(true);
    expect(isSerializationConflict({ code: '40001', message: 'serialization failure' })).toBe(true);
    expect(isSerializationConflict({ meta: { code: '40001' } })).toBe(true);
    expect(isSerializationConflict(new Error('ERROR: could not serialize access'))).toBe(true);

    expect(isSerializationConflict({ code: 'P2002', message: 'Unique constraint' })).toBe(false);
    expect(isSerializationConflict(new Error('Something else'))).toBe(false);
    expect(isSerializationConflict(null)).toBe(false);
  });

  it('retries Prisma P2034 errors and succeeds when a retry commits', async () => {
    let attempts = 0;
    const result = await withSerializableRetry(async () => {
      attempts++;
      if (attempts < 3) {
        const err = new Error('Transaction failed due to a write conflict or a deadlock');
        (err as { code?: string }).code = 'P2034';
        throw err;
      }
      return 'committed';
    }, 3);

    expect(result).toBe('committed');
    expect(attempts).toBe(3);
  });

  it('stops after bounded maxRetries on persistent P2034 conflicts', async () => {
    let attempts = 0;
    await expect(
      withSerializableRetry(async () => {
        attempts++;
        const err = new Error('Write conflict');
        (err as { code?: string }).code = 'P2034';
        throw err;
      }, 2),
    ).rejects.toMatchObject({ code: 'P2034' });

    expect(attempts).toBe(3); // initial + 2 retries
  });

  it('does not retry non-serialization errors', async () => {
    let attempts = 0;
    await expect(
      withSerializableRetry(async () => {
        attempts++;
        throw new Error('Validation failed');
      }, 3),
    ).rejects.toThrow('Validation failed');

    expect(attempts).toBe(1);
  });
});

describe('Service row locking & P2034 retry integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDispatch.mockResolvedValue(undefined);
  });

  it('createComment uses Serializable isolation, locks helpdesk.tickets, and retries P2034', async () => {
    let txAttempts = 0;
    const queryRawCalls: unknown[][] = [];

    (prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>, opts: { isolationLevel?: string }) => {
        expect(opts?.isolationLevel).toBe('Serializable');
        txAttempts++;
        if (txAttempts === 1) {
          const err = new Error('Transaction failed due to a write conflict');
          (err as { code?: string }).code = 'P2034';
          throw err;
        }

        const mockTx = {
          $queryRaw: vi.fn(async (...args: unknown[]) => {
            queryRawCalls.push(args);
            return [{ id: TICKET_UUID }];
          }),
          ticket: {
            findUnique: vi.fn().mockResolvedValue({
              id: TICKET_UUID,
              userId: 'user-1',
              status: TicketStatus.OPEN,
              deletedAt: null,
            }),
          },
          comment: {
            create: vi.fn().mockResolvedValue({
              id: 'comment-1',
              ticketId: TICKET_UUID,
              userId: 'user-1',
              message: 'Locked comment',
              createdAt: new Date('2026-01-01T00:00:00Z'),
              updatedAt: new Date('2026-01-01T00:00:00Z'),
              user: { id: 'user-1', name: 'User', role: 'USER' },
            }),
          },
        };
        return fn(mockTx);
      },
    );

    const comment = await createComment(TICKET_UUID, 'user-1', false, 'Locked comment');

    expect(comment.message).toBe('Locked comment');
    expect(txAttempts).toBe(2);
    expect(queryRawCalls).toHaveLength(1);
    const [strings, ...params] = queryRawCalls[0] as [TemplateStringsArray, ...unknown[]];
    expect(strings.join('?')).toContain('helpdesk.tickets');
    expect(strings.join('?')).toContain('::uuid FOR UPDATE');
    expect(params).toEqual([TICKET_UUID]);
  });

  it('updateTicketStatus uses Serializable isolation, locks helpdesk.tickets, and retries P2034', async () => {
    let txAttempts = 0;
    const queryRawCalls: unknown[][] = [];

    (prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>, opts: { isolationLevel?: string }) => {
        expect(opts?.isolationLevel).toBe('Serializable');
        txAttempts++;
        if (txAttempts === 1) {
          const err = new Error('Transaction failed due to a write conflict');
          (err as { code?: string }).code = 'P2034';
          throw err;
        }

        const updated = {
          id: TICKET_UUID,
          title: 'Ticket',
          description: 'Description',
          category: 'TECHNICAL',
          priority: 'MEDIUM',
          status: TicketStatus.IN_PROGRESS,
          userId: 'user-1',
          createdAt: new Date('2026-01-01T00:00:00Z'),
          updatedAt: new Date('2026-01-01T00:00:00Z'),
          resolvedAt: null,
          deletedAt: null,
          user: { id: 'user-1', name: 'User', email: 'u@example.com' },
          _count: { comments: 0 },
        };

        const mockTx = {
          $queryRaw: vi.fn(async (...args: unknown[]) => {
            queryRawCalls.push(args);
            return [{ id: TICKET_UUID }];
          }),
          ticket: {
            findUnique: vi.fn().mockResolvedValue({ ...updated, status: TicketStatus.OPEN }),
            update: vi.fn().mockResolvedValue(updated),
          },
        };
        return fn(mockTx);
      },
    );

    const ticket = await updateTicketStatus(TICKET_UUID, 'admin-1', TicketStatus.IN_PROGRESS);

    expect(ticket.status).toBe(TicketStatus.IN_PROGRESS);
    expect(txAttempts).toBe(2);
    expect(queryRawCalls).toHaveLength(1);
    const [strings] = queryRawCalls[0] as [TemplateStringsArray, ...unknown[]];
    expect(strings.join('?')).toContain('helpdesk.tickets');
  });
});
