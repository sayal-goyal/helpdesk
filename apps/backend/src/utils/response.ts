import type { Response } from 'express';
import type { ApiResponse, PaginationMeta } from '@helpdesk/contracts';

export function sendSuccess<T>(res: Response, data: T, statusCode = 200, meta?: PaginationMeta): void {
  const response: ApiResponse<T> = {
    success: true,
    data,
    ...(meta && { meta }),
  };
  res.status(statusCode).json(response);
}
