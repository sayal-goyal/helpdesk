// ─── Validation constants ────────────────────────────────

export const VALIDATION = {
  NAME_MIN: 2,
  NAME_MAX: 100,
  EMAIL_MAX: 255,
  PASSWORD_MIN: 8,
  PASSWORD_MAX: 72, // bcrypt 72-byte limit
  TITLE_MIN: 5,
  TITLE_MAX: 200,
  DESCRIPTION_MIN: 10,
  DESCRIPTION_MAX: 5000,
  COMMENT_MIN: 1,
  COMMENT_MAX: 2000,
  PAGE_SIZE_DEFAULT: 20,
  PAGE_SIZE_MAX: 100,
} as const;

export const SORTABLE_TICKET_FIELDS = ['createdAt', 'updatedAt', 'priority', 'status', 'title'] as const;
