import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import type { AuthTokenPayload } from '@helpdesk/contracts';
import { UnauthorizedError } from '../errors/index.js';
import { prisma } from '../database/index.js';

export interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    role: string;
    name: string;
  };
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing or invalid authorization header');
  }

  const token = authHeader.slice(7);
  if (!token) throw new UnauthorizedError('Missing token');

  const secret = process.env.JWT_SECRET;
  if (!secret) throw new UnauthorizedError('Server configuration error');

  let payload: AuthTokenPayload;
  try {
    payload = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: 'helpdesk-api',
      audience: 'helpdesk-client',
    }) as AuthTokenPayload;
  } catch {
    throw new UnauthorizedError('Invalid or expired token');
  }

  // Load current user from DB to ensure role is current
  prisma.user
    .findUnique({ where: { id: payload.userId } })
    .then((user) => {
      if (!user) return next(new UnauthorizedError('User no longer exists'));
      (req as AuthenticatedRequest).user = {
        id: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
      };
      next();
    })
    .catch(next);
}
