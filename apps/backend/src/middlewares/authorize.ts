import type { Request, Response, NextFunction } from 'express';
import { ForbiddenError } from '../errors/index.js';
import type { AuthenticatedRequest } from './authenticate.js';

export function authorize(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = (req as AuthenticatedRequest).user;
    if (!user) throw new ForbiddenError('Not authenticated');
    if (!roles.includes(user.role)) throw new ForbiddenError('Insufficient permissions');
    next();
  };
}
