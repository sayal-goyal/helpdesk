import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod/v4';
import type { ZodType } from 'zod/v4';
import { ValidationError } from '../errors/index.js';

interface ValidationTarget {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

export function validate(schemas: ValidationTarget) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const errors: Record<string, string[]> = {};

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        mergeErrors(errors, 'body', result.error);
      } else {
        req.body = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        mergeErrors(errors, 'query', result.error);
      } else {
        // Express 5: req.query is a getter, store parsed on a custom property
        (req as unknown as Record<string, unknown>).validatedQuery = result.data;
      }
    }

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        mergeErrors(errors, 'params', result.error);
      } else {
        (req as unknown as Record<string, unknown>).validatedParams = result.data;
      }
    }

    if (Object.keys(errors).length > 0) return next(new ValidationError('Validation failed', errors));

    next();
  };
}

function mergeErrors(target: Record<string, string[]>, prefix: string, error: ZodError): void {
  const issues = error.issues;
  for (const issue of issues) {
    const path = issue.path.length > 0 ? `${prefix}.${issue.path.join('.')}` : prefix;
    if (!target[path]) target[path] = [];
    target[path]!.push(issue.message);
  }
}
