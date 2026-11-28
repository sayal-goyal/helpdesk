/**
 * Test: Verify no-op mutations — no event emitted when priority/fields unchanged.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TicketStatus, ActivityEventType } from '@helpdesk/contracts';

const { mockDispatch } = vi.hoisted(() => ({ mockDispatch: vi.fn() }));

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
        update: vi.fn(),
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

import { prisma } from '../src/database/index.js';
import { updateTicketPriority } from '../src/modules/tickets/tickets.service.js';
import { updateTicket } from '../src/modules/tickets/tickets.service.js';

const baseTicket = {
  id: 'ticket-1',
  title: 'My Ticket',
  description: 'Some description',
  category: 'TECHNICAL',
  priority: 'MEDIUM',
  status: TicketStatus.OPEN,
  userId: 'user-1',
  createdAt: new Date('2024-01-01T00:00:00Z'),
  updatedAt: new Date('2024-01-01T00:00:00Z'),
  resolvedAt: null,
  deletedAt: null,
  user: { id: 'user-1', name: 'Test User', email: 'test@example.com' },
  _count: { comments: 0 },
};

function makeMockTx(returnTicket = baseTicket) {
  return {
    // $queryRaw is called by lockTicket for parameterized SELECT FOR UPDATE
    $queryRaw: vi.fn().mockResolvedValue([{ id: returnTicket.id }]),
    ticket: {
      findFirst: vi.fn().mockResolvedValue(returnTicket),
      findUnique: vi.fn().mockResolvedValue(returnTicket),
      update: vi.fn().mockResolvedValue(returnTicket),
    },
  };
}

describe('No-op mutations — updateTicketPriority', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does NOT emit PRIORITY_CHANGED event when priority is unchanged', async () => {
    (prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => fn(makeMockTx()),
    );

    // Priority is already MEDIUM — same as baseTicket
    await updateTicketPriority('ticket-1', 'admin-1', 'MEDIUM');

    // Event should NOT have been dispatched
    expect(mockDispatch).not.toHaveBeenCalled();
  });

  it('DOES emit PRIORITY_CHANGED event when priority actually changes', async () => {
    const mockTx = makeMockTx();
    mockDispatch.mockResolvedValue(undefined);

    (prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => fn(mockTx),
    );

    await updateTicketPriority('ticket-1', 'admin-1', 'HIGH');

    expect(mockDispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: ActivityEventType.PRIORITY_CHANGED,
        metadata: expect.objectContaining({ from: 'MEDIUM', to: 'HIGH' }),
      }),
      expect.anything(),
    );
  });
});

describe('No-op mutations — updateTicket', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does NOT emit TICKET_UPDATED event when no fields changed', async () => {
    (prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => fn(makeMockTx()),
    );

    // Send same values as existing ticket
    await updateTicket('ticket-1', 'user-1', false, {
      title: 'My Ticket',
      description: 'Some description',
      category: 'TECHNICAL',
    });

    expect(mockDispatch).not.toHaveBeenCalled();
  });

  it('DOES emit TICKET_UPDATED event when at least one field changes', async () => {
    const mockTx = makeMockTx();
    mockDispatch.mockResolvedValue(undefined);

    (prisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => fn(mockTx),
    );

    await updateTicket('ticket-1', 'user-1', false, {
      title: 'Updated Title',
    });

    expect(mockDispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: ActivityEventType.TICKET_UPDATED,
        metadata: expect.objectContaining({ changes: ['title'] }),
      }),
      expect.anything(),
    );
  });
});
