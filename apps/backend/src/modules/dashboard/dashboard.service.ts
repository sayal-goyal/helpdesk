import type { DashboardStats } from '@helpdesk/contracts';
import { prisma } from '../../database/index.js';

export async function getDashboardStats(): Promise<DashboardStats> {
  const [
    totalTickets,
    openTickets,
    inProgressTickets,
    resolvedTickets,
    closedTickets,
    priorityCounts,
    categoryCounts,
    recentActivity,
  ] = await Promise.all([
    prisma.ticket.count({ where: { deletedAt: null } }),
    prisma.ticket.count({ where: { deletedAt: null, status: 'OPEN' } }),
    prisma.ticket.count({ where: { deletedAt: null, status: 'IN_PROGRESS' } }),
    prisma.ticket.count({ where: { deletedAt: null, status: 'RESOLVED' } }),
    prisma.ticket.count({ where: { deletedAt: null, status: 'CLOSED' } }),
    prisma.ticket.groupBy({
      by: ['priority'],
      where: { deletedAt: null },
      _count: { _all: true },
    }),
    prisma.ticket.groupBy({
      by: ['category'],
      where: { deletedAt: null },
      _count: { _all: true },
    }),
    prisma.activityLog.findMany({
      take: 10,
      orderBy: { createdAt: 'desc' },
      include: { actor: { select: { id: true, name: true } } },
    }),
  ]);

  const byPriority: Record<string, number> = {};
  for (const p of priorityCounts) {
    byPriority[p.priority] = p._count._all;
  }

  const byCategory: Record<string, number> = {};
  for (const c of categoryCounts) {
    byCategory[c.category] = c._count._all;
  }

  return {
    totalTickets,
    openTickets,
    inProgressTickets,
    resolvedTickets,
    closedTickets,
    byPriority,
    byCategory,
    recentActivity: recentActivity.map((a) => ({
      id: a.id,
      ticketId: a.ticketId,
      actorId: a.actorId,
      eventType: a.eventType,
      metadata: a.metadata as Record<string, unknown> | null,
      actor: a.actor,
      createdAt: a.createdAt.toISOString(),
    })),
  };
}
