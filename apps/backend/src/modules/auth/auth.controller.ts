import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../../middlewares/index.js';
import { sendSuccess } from '../../utils/index.js';
import * as authService from './auth.service.js';

export async function registerHandler(req: Request, res: Response): Promise<void> {
  const result = await authService.register(req.body);
  sendSuccess(res, result, 201);
}

export async function loginHandler(req: Request, res: Response): Promise<void> {
  const result = await authService.login(req.body);
  sendSuccess(res, result);
}

export async function getMeHandler(req: Request, res: Response): Promise<void> {
  const authReq = req as AuthenticatedRequest;
  const result = await authService.getMe(authReq.user.id);
  sendSuccess(res, result);
}
