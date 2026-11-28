import type { Request, Response } from 'express';
import { UserRole } from '@helpdesk/contracts';
import type { AuthenticatedRequest } from '../../middlewares/index.js';
import { sendSuccess } from '../../utils/index.js';
import * as dashboardService from './dashboard.service.js';

export async function getDashboardHandler(req: Request, res: Response): Promise<void> {
  const authReq = req as AuthenticatedRequest;
  const isAdmin = authReq.user.role === UserRole.ADMIN;
  const stats = await dashboardService.getDashboardStats({
    userId: authReq.user.id,
    isAdmin,
  });
  sendSuccess(res, stats);
}
