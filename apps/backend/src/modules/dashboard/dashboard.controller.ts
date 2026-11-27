import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/index.js';
import * as dashboardService from './dashboard.service.js';

export async function getDashboardHandler(_req: Request, res: Response): Promise<void> {
  const stats = await dashboardService.getDashboardStats();
  sendSuccess(res, stats);
}
