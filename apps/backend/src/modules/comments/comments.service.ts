import type { CommentResponse } from '@helpdesk/contracts';
import { ActivityEventType } from '@helpdesk/contracts';
import { prisma } from '../../database/index.js';
import { eventDispatcher, type TransactionClient } from '../../events/index.js';
import { NotFoundError } from '../../errors/index.js';

const commentSelect = {
  id: true,
  ticketId: true,
  userId: true,
  message: true,
  createdAt: true,
  updatedAt: true,
  user: { select: { id: true, name: true } },
} as const;

type CommentRow = {
  id: string;
  ticketId: string;
  userId: string;
  message: string;
  createdAt: Date;
  updatedAt: Date;
  user?: { id: string; name: string };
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

export async function listComments(
  ticketId: string,
  userId: string,
  isAdmin: boolean,
): Promise<CommentResponse[]> {
  // Verify ticket exists and user has access
  const ticket = await prisma.ticket.findFirst({
    where: {
      id: ticketId,
      deletedAt: null,
      ...(!isAdmin ? { userId } : {}),
    },
  });

  if (!ticket) throw new NotFoundError('Ticket not found');

  const comments = await prisma.comment.findMany({
    where: { ticketId },
    select: commentSelect,
    orderBy: { createdAt: 'asc' },
  });

  return (comments as CommentRow[]).map(toCommentResponse);
}

export async function createComment(
  ticketId: string,
  userId: string,
  isAdmin: boolean,
  message: string,
): Promise<CommentResponse> {
  // Verify ticket exists and user has access
  const ticket = await prisma.ticket.findFirst({
    where: {
      id: ticketId,
      deletedAt: null,
      ...(!isAdmin ? { userId } : {}),
    },
  });

  if (!ticket) throw new NotFoundError('Ticket not found');

  const comment = await prisma.$transaction(async (tx: TransactionClient) => {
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
  });

  return toCommentResponse(comment as CommentRow);
}
