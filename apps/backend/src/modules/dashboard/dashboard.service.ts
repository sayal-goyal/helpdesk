import type { DashboardStats } from '@helpdesk/contracts';
import { prisma } from '../../database/index.js';

interface DashboardParams {
  userId?: string;
  isAdmin: boolean;
}

export async function getDashboardStats(params: DashboardParams): Promise<DashboardStats> {
  const { userId, isAdmin } = params;

  // Admin sees system-wide stats; user sees only their own tickets
  const ticketWhere = isAdmin
    ? { deletedAt: null }
    : { deletedAt: null, userId };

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
    prisma.ticket.count({ where: ticketWhere }),
    prisma.ticket.count({ where: { ...ticketWhere, status: 'OPEN' } }),
    prisma.ticket.count({ where: { ...ticketWhere, status: 'IN_PROGRESS' } }),
    prisma.ticket.count({ where: { ...ticketWhere, status: 'RESOLVED' } }),
    prisma.ticket.count({ where: { ...ticketWhere, status: 'CLOSED' } }),
    prisma.ticket.groupBy({
      by: ['priority'],
      where: ticketWhere,
      _count: { _all: true },
    }),
    prisma.ticket.groupBy({
      by: ['category'],
      where: ticketWhere,
      _count: { _all: true },
    }),
    // Exclude activity from deleted tickets for both roles
    isAdmin
      ? prisma.activityLog.findMany({
          take: 10,
          where: { ticket: { deletedAt: null } },
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          include: { actor: { select: { id: true, name: true } } },
        })
      : prisma.activityLog.findMany({
          take: 10,
          where: { ticket: { userId, deletedAt: null } },
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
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

  const stats: DashboardStats = {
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

  // For non-admin users, include per-user breakdown
  if (!isAdmin && userId) {
    stats.myTickets = {
      total: totalTickets,
      open: openTickets,
      inProgress: inProgressTickets,
      resolved: resolvedTickets,
      closed: closedTickets,
    };
  }

  return stats;
}
