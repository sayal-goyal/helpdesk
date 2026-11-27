import type { Request, Response } from 'express';
import { UserRole } from '@helpdesk/contracts';
import type { AuthenticatedRequest } from '../../middlewares/index.js';
import { sendSuccess } from '../../utils/index.js';
import * as activityService from './activity.service.js';

export async function getActivityLogsHandler(req: Request, res: Response): Promise<void> {
  const authReq = req as AuthenticatedRequest;
  const logs = await activityService.getActivityLogs(
    String(req.params['ticketId']),
    authReq.user.id,
    authReq.user.role === UserRole.ADMIN,
  );
  sendSuccess(res, logs);
}
