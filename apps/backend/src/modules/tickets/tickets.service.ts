import type { PaginationMeta, TicketResponse } from '@helpdesk/contracts';
import { TicketStatus, ActivityEventType, ALLOWED_STATUS_TRANSITIONS } from '@helpdesk/contracts';
import { prisma } from '../../database/index.js';
import { eventDispatcher, type TransactionClient } from '../../events/index.js';
import { NotFoundError, ForbiddenError, BadRequestError } from '../../errors/index.js';

// ─── Select shape ────────────────────────────────────────

const ticketSelect = {
  id: true,
  title: true,
  description: true,
  category: true,
  priority: true,
  status: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
  resolvedAt: true,
  user: { select: { id: true, name: true, email: true } },
  _count: { select: { comments: true } },
} as const;

type TicketRow = {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  userId: true;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt: Date | null;
  user?: { id: string; name: string; email: string };
  _count?: { comments: number };
};

// ─── Type workaround for userId ──────────────────────────
type TicketRowFixed = Omit<TicketRow, 'userId'> & { userId: string };

function toTicketResponse(ticket: TicketRowFixed): TicketResponse {
  return {
    id: ticket.id,
    title: ticket.title,
    description: ticket.description,
    category: ticket.category,
    priority: ticket.priority,
    status: ticket.status,
    userId: ticket.userId,
    user: ticket.user,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    resolvedAt: ticket.resolvedAt?.toISOString() ?? null,
    _count: ticket._count,
  };
}

// ─── Row-lock helper ─────────────────────────────────────
// Acquires a FOR UPDATE lock on the ticket row within an existing transaction.
// Falls back gracefully if the ticket is not found (returns null).
async function lockTicket(tx: TransactionClient, ticketId: string) {
  // Use raw SQL to lock the row; Prisma does not expose SELECT FOR UPDATE directly.
  await (tx as unknown as { $executeRaw: (...args: unknown[]) => Promise<number> }).$executeRaw`
    SELECT id FROM helpdesk."Ticket" WHERE id = ${ticketId} FOR UPDATE
  `;
  return tx.ticket.findUnique({ where: { id: ticketId } });
}

// ─── Serializable-transaction retry wrapper ──────────────
const MAX_RETRIES = 3;

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      // Postgres serialization failure code 40001
      if (msg.includes('40001') || msg.includes('could not serialize')) {
        lastErr = err;
        // Brief backoff before retry
        await new Promise((r) => setTimeout(r, 50 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

// ─── Service methods ─────────────────────────────────────

interface ListTicketsParams {
  userId?: string;
  isAdmin: boolean;
  search?: string;
  status?: string;
  priority?: string;
  category?: string;
  page: number;
  limit: number;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export async function listTickets(
  params: ListTicketsParams,
): Promise<{ tickets: TicketResponse[]; meta: PaginationMeta }> {
  const where: Record<string, unknown> = { deletedAt: null };

  // Ownership filter: users only see their own tickets
  if (!params.isAdmin) where.userId = params.userId;

  if (params.status) where.status = params.status;
  if (params.priority) where.priority = params.priority;
  if (params.category) where.category = params.category;

  if (params.search) {
    where.OR = [
      { title: { contains: params.search, mode: 'insensitive' } },
      { description: { contains: params.search, mode: 'insensitive' } },
    ];
  }

  const [tickets, totalCount] = await Promise.all([
    prisma.ticket.findMany({
      where,
      select: ticketSelect,
      orderBy: [
        { [params.sortBy]: params.sortOrder },
        { id: 'asc' }, // deterministic tie-breaker
      ],
      skip: (params.page - 1) * params.limit,
      take: params.limit,
    }),
    prisma.ticket.count({ where }),
  ]);

  const totalPages = Math.ceil(totalCount / params.limit);

  return {
    tickets: (tickets as unknown as TicketRowFixed[]).map(toTicketResponse),
    meta: {
      page: params.page,
      pageSize: params.limit,
      totalCount,
      totalPages,
      hasNextPage: params.page < totalPages,
      hasPreviousPage: params.page > 1,
    },
  };
}

export async function createTicket(
  userId: string,
  isAdmin: boolean,
  data: { title: string; description: string; category: string; priority: string },
): Promise<TicketResponse> {
  // Only USERs can create tickets
  if (isAdmin) throw new ForbiddenError('Admins cannot create tickets');

  const ticket = await prisma.$transaction(async (tx: TransactionClient) => {
    const created = await tx.ticket.create({
      data: {
        userId,
        title: data.title,
        description: data.description,
        category: data.category as never,
        priority: data.priority as never,
        status: 'OPEN',
      },
      select: ticketSelect,
    });

    await eventDispatcher.dispatch(
      {
        type: ActivityEventType.TICKET_CREATED,
        ticketId: created.id,
        actorId: userId,
        metadata: { title: data.title, category: data.category, priority: data.priority },
      },
      tx,
    );

    return created;
  });

  return toTicketResponse(ticket as unknown as TicketRowFixed);
}

export async function getTicketById(
  ticketId: string,
  userId: string,
  isAdmin: boolean,
): Promise<TicketResponse> {
  const ticket = await prisma.ticket.findFirst({
    where: {
      id: ticketId,
      deletedAt: null,
      ...(!isAdmin ? { userId } : {}),
    },
    select: ticketSelect,
  });

  if (!ticket) throw new NotFoundError('Ticket not found');
  return toTicketResponse(ticket as unknown as TicketRowFixed);
}

export async function updateTicket(
  ticketId: string,
  userId: string,
  isAdmin: boolean,
  data: { title?: string; description?: string; category?: string },
): Promise<TicketResponse> {
  // Admins cannot edit ticket content (only status/priority)
  if (isAdmin) throw new ForbiddenError('Admins cannot edit ticket content');

  return withRetry(() =>
    prisma.$transaction(
      async (tx: TransactionClient) => {
        // Lock the row to prevent concurrent edits
        const ticket = await lockTicket(tx, ticketId);

        if (!ticket || ticket.deletedAt) throw new NotFoundError('Ticket not found');
        if (ticket.userId !== userId) throw new ForbiddenError('You can only edit your own tickets');
        if (ticket.status !== TicketStatus.OPEN) {
          throw new BadRequestError('Only OPEN tickets can be edited');
        }

        // No-op: skip update if nothing actually changed
        const changedFields: Record<string, string> = {};
        if (data.title !== undefined && data.title !== ticket.title) {
          changedFields['title'] = data.title;
        }
        if (data.description !== undefined && data.description !== ticket.description) {
          changedFields['description'] = data.description;
        }
        if (data.category !== undefined && data.category !== ticket.category) {
          changedFields['category'] = data.category;
        }

        if (Object.keys(changedFields).length === 0) {
          const current = await tx.ticket.findUnique({
            where: { id: ticketId },
            select: ticketSelect,
          });
          return current!;
        }

        const result = await tx.ticket.update({
          where: { id: ticketId },
          data: changedFields as Record<string, string>,
          select: ticketSelect,
        });

        await eventDispatcher.dispatch(
          {
            type: ActivityEventType.TICKET_UPDATED,
            ticketId,
            actorId: userId,
            metadata: { changes: Object.keys(changedFields) },
          },
          tx,
        );

        return result;
      },
      { isolationLevel: 'Serializable' },
    ),
  ).then((r) => toTicketResponse(r as unknown as TicketRowFixed));
}

export async function deleteTicket(
  ticketId: string,
  userId: string,
  isAdmin: boolean,
): Promise<void> {
  // Admins cannot delete user tickets
  if (isAdmin) throw new ForbiddenError('Admins cannot delete tickets');

  await withRetry(() =>
    prisma.$transaction(
      async (tx: TransactionClient) => {
        const ticket = await lockTicket(tx, ticketId);

        if (!ticket || ticket.deletedAt) throw new NotFoundError('Ticket not found');
        if (ticket.userId !== userId) throw new ForbiddenError('You can only delete your own tickets');
        if (ticket.status !== TicketStatus.OPEN) {
          throw new BadRequestError('Only OPEN tickets can be deleted');
        }

        await tx.ticket.update({
          where: { id: ticketId },
          data: { deletedAt: new Date() },
        });

        await eventDispatcher.dispatch(
          {
            type: ActivityEventType.TICKET_DELETED,
            ticketId,
            actorId: userId,
            metadata: { title: ticket.title },
          },
          tx,
        );
      },
      { isolationLevel: 'Serializable' },
    ),
  );
}

export async function updateTicketStatus(
  ticketId: string,
  userId: string,
  newStatus: TicketStatus,
): Promise<TicketResponse> {
  return withRetry(() =>
    prisma.$transaction(
      async (tx: TransactionClient) => {
        const ticket = await lockTicket(tx, ticketId);

        if (!ticket || ticket.deletedAt) throw new NotFoundError('Ticket not found');

        const currentStatus = ticket.status as TicketStatus;
        const allowed = ALLOWED_STATUS_TRANSITIONS[currentStatus];

        if (!allowed.includes(newStatus)) {
          throw new BadRequestError(
            `Cannot transition from ${currentStatus} to ${newStatus}. Allowed: ${allowed.join(', ') || 'none (terminal state)'}`,
          );
        }

        let resolvedAt: Date | null = ticket.resolvedAt;
        if (newStatus === TicketStatus.RESOLVED || newStatus === TicketStatus.CLOSED) {
          resolvedAt = resolvedAt ?? new Date();
        } else {
          resolvedAt = null;
        }

        const result = await tx.ticket.update({
          where: { id: ticketId },
          data: { status: newStatus as never, resolvedAt },
          select: ticketSelect,
        });

        if (newStatus === TicketStatus.RESOLVED) {
          await eventDispatcher.dispatch(
            {
              type: ActivityEventType.STATUS_CHANGED,
              ticketId,
              actorId: userId,
              metadata: { from: currentStatus, to: newStatus },
            },
            tx,
          );
          await eventDispatcher.dispatch(
            {
              type: ActivityEventType.TICKET_RESOLVED,
              ticketId,
              actorId: userId,
              metadata: { from: currentStatus, to: newStatus },
            },
            tx,
          );
        } else {
          await eventDispatcher.dispatch(
            {
              type: ActivityEventType.STATUS_CHANGED,
              ticketId,
              actorId: userId,
              metadata: { from: currentStatus, to: newStatus },
            },
            tx,
          );
        }

        return result;
      },
      { isolationLevel: 'Serializable' },
    ),
  ).then((r) => toTicketResponse(r as unknown as TicketRowFixed));
}

export async function updateTicketPriority(
  ticketId: string,
  userId: string,
  newPriority: string,
): Promise<TicketResponse> {
  return withRetry(() =>
    prisma.$transaction(
      async (tx: TransactionClient) => {
        const ticket = await lockTicket(tx, ticketId);

        if (!ticket || ticket.deletedAt) throw new NotFoundError('Ticket not found');

        // No-op if priority unchanged
        if (newPriority === ticket.priority) {
          const current = await tx.ticket.findUnique({
            where: { id: ticketId },
            select: ticketSelect,
          });
          return current!;
        }

        const result = await tx.ticket.update({
          where: { id: ticketId },
          data: { priority: newPriority as never },
          select: ticketSelect,
        });

        await eventDispatcher.dispatch(
          {
            type: ActivityEventType.PRIORITY_CHANGED,
            ticketId,
            actorId: userId,
            metadata: { from: ticket.priority, to: newPriority },
          },
          tx,
        );

        return result;
      },
      { isolationLevel: 'Serializable' },
    ),
  ).then((r) => toTicketResponse(r as unknown as TicketRowFixed));
}
