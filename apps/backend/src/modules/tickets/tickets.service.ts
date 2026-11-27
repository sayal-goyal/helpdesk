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
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt: Date | null;
  user?: { id: string; name: string; email: string };
  _count?: { comments: number };
};

function toTicketResponse(ticket: TicketRow): TicketResponse {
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
    tickets: (tickets as TicketRow[]).map(toTicketResponse),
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
  data: { title: string; description: string; category: string; priority: string },
): Promise<TicketResponse> {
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

  return toTicketResponse(ticket as TicketRow);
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
  return toTicketResponse(ticket as TicketRow);
}

export async function updateTicket(
  ticketId: string,
  userId: string,
  isAdmin: boolean,
  data: { title?: string; description?: string; category?: string },
): Promise<TicketResponse> {
  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketId, deletedAt: null },
  });

  if (!ticket) throw new NotFoundError('Ticket not found');

  if (!isAdmin) {
    if (ticket.userId !== userId) throw new ForbiddenError('You can only edit your own tickets');
    if (ticket.status !== TicketStatus.OPEN) {
      throw new BadRequestError('Only OPEN tickets can be edited');
    }
  }

  const updated = await prisma.$transaction(async (tx: TransactionClient) => {
    const result = await tx.ticket.update({
      where: { id: ticketId },
      data: data as Record<string, string>,
      select: ticketSelect,
    });

    await eventDispatcher.dispatch(
      {
        type: ActivityEventType.TICKET_UPDATED,
        ticketId,
        actorId: userId,
        metadata: { changes: Object.keys(data) },
      },
      tx,
    );

    return result;
  });

  return toTicketResponse(updated as TicketRow);
}

export async function deleteTicket(
  ticketId: string,
  userId: string,
  isAdmin: boolean,
): Promise<void> {
  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketId, deletedAt: null },
  });

  if (!ticket) throw new NotFoundError('Ticket not found');

  if (!isAdmin) {
    if (ticket.userId !== userId) throw new ForbiddenError('You can only delete your own tickets');
    if (ticket.status !== TicketStatus.OPEN) {
      throw new BadRequestError('Only OPEN tickets can be deleted');
    }
  }

  await prisma.$transaction(async (tx: TransactionClient) => {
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
  });
}

export async function updateTicketStatus(
  ticketId: string,
  userId: string,
  newStatus: TicketStatus,
): Promise<TicketResponse> {
  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketId, deletedAt: null },
  });

  if (!ticket) throw new NotFoundError('Ticket not found');

  const currentStatus = ticket.status as TicketStatus;
  const allowed = ALLOWED_STATUS_TRANSITIONS[currentStatus];

  if (!allowed.includes(newStatus)) {
    throw new BadRequestError(
      `Cannot transition from ${currentStatus} to ${newStatus}. Allowed: ${allowed.join(', ') || 'none (terminal state)'}`,
    );
  }

  // Manage resolvedAt consistently
  let resolvedAt: Date | null = ticket.resolvedAt;
  if (newStatus === TicketStatus.RESOLVED) {
    resolvedAt = resolvedAt ?? new Date();
  } else if (newStatus === TicketStatus.CLOSED) {
    resolvedAt = resolvedAt ?? new Date();
  } else {
    // Reopening: clear resolvedAt
    resolvedAt = null;
  }

  const updated = await prisma.$transaction(async (tx: TransactionClient) => {
    const result = await tx.ticket.update({
      where: { id: ticketId },
      data: { status: newStatus as never, resolvedAt },
      select: ticketSelect,
    });

    const eventType =
      newStatus === TicketStatus.RESOLVED
        ? ActivityEventType.TICKET_RESOLVED
        : ActivityEventType.STATUS_CHANGED;

    await eventDispatcher.dispatch(
      {
        type: eventType,
        ticketId,
        actorId: userId,
        metadata: { from: currentStatus, to: newStatus },
      },
      tx,
    );

    return result;
  });

  return toTicketResponse(updated as TicketRow);
}

export async function updateTicketPriority(
  ticketId: string,
  userId: string,
  newPriority: string,
): Promise<TicketResponse> {
  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketId, deletedAt: null },
  });

  if (!ticket) throw new NotFoundError('Ticket not found');

  const updated = await prisma.$transaction(async (tx: TransactionClient) => {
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
  });

  return toTicketResponse(updated as TicketRow);
}
