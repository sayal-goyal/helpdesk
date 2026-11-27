import { z } from 'zod/v4';
import { VALIDATION } from './constants.js';

// ─── Reusable field schemas ─────────────────────────────

export const uuidSchema = z.uuid();

export const emailSchema = z.email().max(VALIDATION.EMAIL_MAX).transform((v) => v.toLowerCase().trim());

export const passwordSchema = z.string().min(VALIDATION.PASSWORD_MIN).max(VALIDATION.PASSWORD_MAX);

export const nameSchema = z.string().min(VALIDATION.NAME_MIN).max(VALIDATION.NAME_MAX).trim();

export const titleSchema = z.string().min(VALIDATION.TITLE_MIN).max(VALIDATION.TITLE_MAX).trim();

export const descriptionSchema = z
  .string()
  .min(VALIDATION.DESCRIPTION_MIN)
  .max(VALIDATION.DESCRIPTION_MAX)
  .trim();

export const commentSchema = z
  .string()
  .min(VALIDATION.COMMENT_MIN)
  .max(VALIDATION.COMMENT_MAX)
  .trim();

// ─── Pagination schema ──────────────────────────────────

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(VALIDATION.PAGE_SIZE_MAX)
    .default(VALIDATION.PAGE_SIZE_DEFAULT),
});

export type PaginationInput = z.input<typeof paginationSchema>;
