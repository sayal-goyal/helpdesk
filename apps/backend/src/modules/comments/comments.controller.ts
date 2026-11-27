import type { Request, Response } from 'express';
import { UserRole } from '@helpdesk/contracts';
import type { AuthenticatedRequest } from '../../middlewares/index.js';
import { sendSuccess } from '../../utils/index.js';
import * as commentsService from './comments.service.js';

export async function listCommentsHandler(req: Request, res: Response): Promise<void> {
  const authReq = req as AuthenticatedRequest;
  const comments = await commentsService.listComments(
    String(req.params['ticketId']),
    authReq.user.id,
    authReq.user.role === UserRole.ADMIN,
  );
  sendSuccess(res, comments);
}

export async function createCommentHandler(req: Request, res: Response): Promise<void> {
  const authReq = req as AuthenticatedRequest;
  const comment = await commentsService.createComment(
    String(req.params['ticketId']),
    authReq.user.id,
    authReq.user.role === UserRole.ADMIN,
    req.body.message,
  );
  sendSuccess(res, comment, 201);
}
