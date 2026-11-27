import type { Request, Response, NextFunction } from 'express';
import type { ApiResponse } from '@helpdesk/contracts';
import { AppError } from '../errors/index.js';

interface HttpError extends Error {
  status?: number;
  statusCode?: number;
}

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    const response: ApiResponse = {
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
    };
    res.status(err.statusCode).json(response);
    return;
  }

  // Handle errors from body-parser and other middleware that set status/statusCode
  const httpError = err as HttpError;
  const statusCode = httpError.status ?? httpError.statusCode;
  if (statusCode && statusCode >= 400 && statusCode < 600) {
    const response: ApiResponse = {
      success: false,
      error: {
        code: statusCode === 413 ? 'PAYLOAD_TOO_LARGE' : 'BAD_REQUEST',
        message: err.message,
      },
    };
    res.status(statusCode).json(response);
    return;
  }

  // Log unexpected errors
  console.error('Unexpected error:', err);

  const response: ApiResponse = {
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message:
        process.env.NODE_ENV === 'production'
          ? 'An unexpected error occurred'
          : err.message || 'An unexpected error occurred',
    },
  };

  res.status(500).json(response);
}
