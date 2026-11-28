import type { CommentResponse, PaginationMeta } from '@helpdesk/contracts';
import { ActivityEventType, TicketStatus } from '@helpdesk/contracts';
import { prisma, lockTicket, withSerializableRetry } from '../../database/index.js';
import { eventDispatcher, type TransactionClient } from '../../events/index.js';
import { NotFoundError, BadRequestError } from '../../errors/index.js';

const commentSelect = {
  id: true,
  ticketId: true,
  userId: true,
  message: true,
  createdAt: true,
  updatedAt: true,
  user: { select: { id: true, name: true, role: true } },
} as const;

type CommentRow = {
  id: string;
  ticketId: string;
  userId: string;
  message: string;
  createdAt: Date;
  updatedAt: Date;
  user?: { id: string; name: string; role?: string };
};

function toCommentResponse(comment: CommentRow): CommentResponse {
  return {
    id: comment.id,
    ticketId: comment.ticketId,
    userId: comment.userId,
    message: comment.message,
    user: comment.user,
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
  };
}

// Fix 9: pagination params
interface CommentListParams {
  page: number;
  limit: number;
}

export async function listComments(
  ticketId: string,
  userId: string,
  isAdmin: boolean,
  params: CommentListParams = { page: 1, limit: 20 },
): Promise<{ comments: CommentResponse[]; meta: PaginationMeta }> {
  // Verify ticket exists and user has access
  const ticket = await prisma.ticket.findFirst({
    where: {
      id: ticketId,
      deletedAt: null,
      ...(!isAdmin ? { userId } : {}),
    },
  });

  if (!ticket) throw new NotFoundError('Ticket not found');

  const [comments, totalCount] = await Promise.all([
    prisma.comment.findMany({
      where: { ticketId },
      select: commentSelect,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      skip: (params.page - 1) * params.limit,
      take: params.limit,
    }),
    prisma.comment.count({ where: { ticketId } }),
  ]);

  const totalPages = Math.ceil(totalCount / params.limit);

  return {
    comments: (comments as CommentRow[]).map(toCommentResponse),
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

export async function createComment(
  ticketId: string,
  userId: string,
  isAdmin: boolean,
  message: string,
): Promise<CommentResponse> {
  // Lock the parent ticket row inside a Serializable transaction so concurrent
  // status transitions (e.g. closing) or soft-deletions cannot race with comment writes.
  const comment = await withSerializableRetry(() =>
    prisma.$transaction(
      async (tx: TransactionClient) => {
        const ticket = await lockTicket(tx, ticketId);

        if (!ticket || ticket.deletedAt) throw new NotFoundError('Ticket not found');
        if (!isAdmin && ticket.userId !== userId) throw new NotFoundError('Ticket not found');

        // Reject comments on CLOSED tickets
        if (ticket.status === TicketStatus.CLOSED) {
          throw new BadRequestError('Cannot comment on a closed ticket');
        }

        const created = await tx.comment.create({
          data: { ticketId, userId, message },
          select: commentSelect,
        });

        await eventDispatcher.dispatch(
          {
            type: ActivityEventType.COMMENT_ADDED,
            ticketId,
            actorId: userId,
            metadata: { commentId: created.id },
          },
          tx,
        );

        return created;
      },
      { isolationLevel: 'Serializable' },
    ),
  );

  return toCommentResponse(comment as CommentRow);
}
