import type { ActivityLogResponse, PaginationMeta } from '@helpdesk/contracts';
import { prisma } from '../../database/index.js';
import { NotFoundError } from '../../errors/index.js';

// Fix 9: pagination params
interface ActivityListParams {
  page: number;
  limit: number;
}

export async function getActivityLogs(
  ticketId: string,
  userId: string,
  isAdmin: boolean,
  params: ActivityListParams = { page: 1, limit: 20 },
): Promise<{ logs: ActivityLogResponse[]; meta: PaginationMeta }> {
  // Verify ticket exists and user has access
  const ticket = await prisma.ticket.findFirst({
    where: {
      id: ticketId,
      deletedAt: null,
      ...(!isAdmin ? { userId } : {}),
    },
  });

  if (!ticket) throw new NotFoundError('Ticket not found');

  const [logs, totalCount] = await Promise.all([
    prisma.activityLog.findMany({
      where: { ticketId },
      include: { actor: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (params.page - 1) * params.limit,
      take: params.limit,
    }),
    prisma.activityLog.count({ where: { ticketId } }),
  ]);

  const totalPages = Math.ceil(totalCount / params.limit);

  return {
    logs: logs.map((log) => ({
      id: log.id,
      ticketId: log.ticketId,
      actorId: log.actorId,
      eventType: log.eventType,
      metadata: log.metadata as Record<string, unknown> | null,
      actor: log.actor,
      createdAt: log.createdAt.toISOString(),
    })),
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
