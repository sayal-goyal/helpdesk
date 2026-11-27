import type { ActivityLogResponse } from '@helpdesk/contracts';
import { prisma } from '../../database/index.js';
import { NotFoundError } from '../../errors/index.js';

export async function getActivityLogs(
  ticketId: string,
  userId: string,
  isAdmin: boolean,
): Promise<ActivityLogResponse[]> {
  // Verify ticket exists and user has access
  const ticket = await prisma.ticket.findFirst({
    where: {
      id: ticketId,
      deletedAt: null,
      ...(!isAdmin ? { userId } : {}),
    },
  });

  if (!ticket) throw new NotFoundError('Ticket not found');

  const logs = await prisma.activityLog.findMany({
    where: { ticketId },
    include: { actor: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
  });

  return logs.map((log) => ({
    id: log.id,
    ticketId: log.ticketId,
    actorId: log.actorId,
    eventType: log.eventType,
    metadata: log.metadata as Record<string, unknown> | null,
    actor: log.actor,
    createdAt: log.createdAt.toISOString(),
  }));
}
