import { z } from 'zod/v4';
import { VALIDATION, SORTABLE_TICKET_FIELDS } from './constants.js';
import { TicketStatus, TicketPriority, TicketCategory } from './enums.js';

// ─── Reusable field schemas ─────────────────────────────

export const uuidSchema = z.uuid();

export const emailSchema = z
  .string()
  .transform((v) => v.toLowerCase().trim())
  .pipe(z.email().max(VALIDATION.EMAIL_MAX));

export const passwordSchema = z
  .string()
  .min(VALIDATION.PASSWORD_MIN)
  .max(VALIDATION.PASSWORD_MAX)
  .refine((val) => new TextEncoder().encode(val).length <= VALIDATION.PASSWORD_MAX, {
    message: `Password must not exceed ${VALIDATION.PASSWORD_MAX} UTF-8 bytes`,
  });

export const nameSchema = z.string().trim().min(VALIDATION.NAME_MIN).max(VALIDATION.NAME_MAX);

export const titleSchema = z.string().trim().min(VALIDATION.TITLE_MIN).max(VALIDATION.TITLE_MAX);

export const descriptionSchema = z
  .string()
  .trim()
  .min(VALIDATION.DESCRIPTION_MIN)
  .max(VALIDATION.DESCRIPTION_MAX);

export const commentSchema = z.string().trim().min(VALIDATION.COMMENT_MIN).max(VALIDATION.COMMENT_MAX);

// ─── Auth schemas ───────────────────────────────────────

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
}).strict();

export const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
}).strict();

// ─── Ticket schemas ─────────────────────────────────────

export const createTicketSchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
  category: z.nativeEnum(TicketCategory),
  priority: z.nativeEnum(TicketPriority).optional().default(TicketPriority.MEDIUM),
}).strict();

export const updateTicketSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    category: z.nativeEnum(TicketCategory).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
  });

export const updateStatusSchema = z.object({
  status: z.nativeEnum(TicketStatus),
}).strict();

export const updatePrioritySchema = z.object({
  priority: z.nativeEnum(TicketPriority),
}).strict();

// ─── Comment schemas ────────────────────────────────────

export const createCommentSchema = z.object({
  message: commentSchema,
}).strict();

export const commentQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// ─── Query schemas ──────────────────────────────────────

export const ticketQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  status: z.nativeEnum(TicketStatus).optional(),
  priority: z.nativeEnum(TicketPriority).optional(),
  category: z.nativeEnum(TicketCategory).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(VALIDATION.PAGE_SIZE_MAX)
    .default(VALIDATION.PAGE_SIZE_DEFAULT),
  sortBy: z.enum(SORTABLE_TICKET_FIELDS).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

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
