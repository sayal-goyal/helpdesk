import { describe, it, expect } from 'vitest';
import {
  registerSchema,
  loginSchema,
  createTicketSchema,
  updateTicketSchema,
  updateStatusSchema,
  updatePrioritySchema,
  createCommentSchema,
  ticketQuerySchema,
  VALIDATION,
  ALLOWED_STATUS_TRANSITIONS,
  TicketStatus,
} from '@helpdesk/contracts';

describe('registerSchema', () => {
  it('accepts valid registration data', () => {
    const result = registerSchema.safeParse({
      name: 'Alice Smith',
      email: 'Alice@Example.COM',
      password: 'securepassword1',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe('alice@example.com'); // normalized
      expect(result.data.name).toBe('Alice Smith');
    }
  });

  it('rejects password over 72 characters', () => {
    const result = registerSchema.safeParse({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'a'.repeat(73),
    });
    expect(result.success).toBe(false);
  });

  it('rejects short password', () => {
    const result = registerSchema.safeParse({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'short',
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid email', () => {
    const result = registerSchema.safeParse({
      name: 'Alice',
      email: 'not-email',
      password: 'validpassword123',
    });
    expect(result.success).toBe(false);
  });

  it('PASSWORD_MAX constant is 72 (bcrypt limit)', () => {
    expect(VALIDATION.PASSWORD_MAX).toBe(72);
  });
});

describe('loginSchema', () => {
  it('accepts valid login data', () => {
    const result = loginSchema.safeParse({ email: 'user@example.com', password: 'password123' });
    expect(result.success).toBe(true);
  });

  it('rejects missing password', () => {
    const result = loginSchema.safeParse({ email: 'user@example.com' });
    expect(result.success).toBe(false);
  });
});

describe('createTicketSchema', () => {
  it('accepts valid ticket data', () => {
    const result = createTicketSchema.safeParse({
      title: 'My support ticket',
      description: 'This is a detailed description of the problem',
      category: 'TECHNICAL',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.priority).toBe('MEDIUM'); // default
    }
  });

  it('accepts explicit priority', () => {
    const result = createTicketSchema.safeParse({
      title: 'Urgent ticket here',
      description: 'This is a detailed description of the problem',
      category: 'BILLING',
      priority: 'HIGH',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.priority).toBe('HIGH');
    }
  });

  it('rejects invalid category', () => {
    const result = createTicketSchema.safeParse({
      title: 'My ticket',
      description: 'Description here for the ticket.',
      category: 'INVALID_CATEGORY',
    });
    expect(result.success).toBe(false);
  });

  it('rejects short title', () => {
    const result = createTicketSchema.safeParse({
      title: 'Hi',
      description: 'Description here for the ticket.',
      category: 'GENERAL',
    });
    expect(result.success).toBe(false);
  });
});

describe('updateTicketSchema', () => {
  it('accepts partial update with one field', () => {
    const result = updateTicketSchema.safeParse({ title: 'New updated title here' });
    expect(result.success).toBe(true);
  });

  it('rejects empty object', () => {
    const result = updateTicketSchema.safeParse({});
    expect(result.success).toBe(false);
  });
});

describe('updateStatusSchema', () => {
  it('accepts valid status values', () => {
    for (const status of ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']) {
      const result = updateStatusSchema.safeParse({ status });
      expect(result.success).toBe(true);
    }
  });

  it('rejects invalid status', () => {
    const result = updateStatusSchema.safeParse({ status: 'PENDING' });
    expect(result.success).toBe(false);
  });
});

describe('updatePrioritySchema', () => {
  it('accepts valid priority values', () => {
    for (const priority of ['LOW', 'MEDIUM', 'HIGH', 'URGENT']) {
      const result = updatePrioritySchema.safeParse({ priority });
      expect(result.success).toBe(true);
    }
  });
});

describe('createCommentSchema', () => {
  it('accepts valid comment', () => {
    const result = createCommentSchema.safeParse({ message: 'This is a helpful comment' });
    expect(result.success).toBe(true);
  });

  it('rejects empty message', () => {
    const result = createCommentSchema.safeParse({ message: '' });
    expect(result.success).toBe(false);
  });
});

describe('ticketQuerySchema', () => {
  it('provides defaults for all optional fields', () => {
    const result = ticketQuerySchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(1);
      expect(result.data.limit).toBe(VALIDATION.PAGE_SIZE_DEFAULT);
      expect(result.data.sortBy).toBe('createdAt');
      expect(result.data.sortOrder).toBe('desc');
    }
  });

  it('coerces string page and limit to numbers', () => {
    const result = ticketQuerySchema.safeParse({ page: '2', limit: '50' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(2);
      expect(result.data.limit).toBe(50);
    }
  });

  it('rejects limit over PAGE_SIZE_MAX', () => {
    const result = ticketQuerySchema.safeParse({ limit: '101' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid sortBy field', () => {
    const result = ticketQuerySchema.safeParse({ sortBy: 'userId' });
    expect(result.success).toBe(false);
  });
});

describe('Status Transition Rules', () => {
  it('OPEN can transition to IN_PROGRESS and RESOLVED', () => {
    expect(ALLOWED_STATUS_TRANSITIONS[TicketStatus.OPEN]).toContain(TicketStatus.IN_PROGRESS);
    expect(ALLOWED_STATUS_TRANSITIONS[TicketStatus.OPEN]).toContain(TicketStatus.RESOLVED);
  });

  it('IN_PROGRESS can transition to OPEN and RESOLVED', () => {
    expect(ALLOWED_STATUS_TRANSITIONS[TicketStatus.IN_PROGRESS]).toContain(TicketStatus.OPEN);
    expect(ALLOWED_STATUS_TRANSITIONS[TicketStatus.IN_PROGRESS]).toContain(TicketStatus.RESOLVED);
  });

  it('RESOLVED can transition to IN_PROGRESS and CLOSED', () => {
    expect(ALLOWED_STATUS_TRANSITIONS[TicketStatus.RESOLVED]).toContain(TicketStatus.IN_PROGRESS);
    expect(ALLOWED_STATUS_TRANSITIONS[TicketStatus.RESOLVED]).toContain(TicketStatus.CLOSED);
  });

  it('CLOSED is a terminal state with no transitions', () => {
    expect(ALLOWED_STATUS_TRANSITIONS[TicketStatus.CLOSED]).toEqual([]);
  });
});
