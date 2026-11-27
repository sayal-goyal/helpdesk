import { describe, it, expect } from 'vitest';
import {
  UserRole,
  TicketStatus,
  TicketPriority,
  TicketCategory,
  ActivityEventType,
  ALLOWED_STATUS_TRANSITIONS,
  VALIDATION,
} from '@helpdesk/contracts';

describe('Contracts - Enums', () => {
  it('UserRole has correct values', () => {
    expect(UserRole.USER).toBe('USER');
    expect(UserRole.ADMIN).toBe('ADMIN');
  });

  it('TicketStatus has correct values', () => {
    expect(TicketStatus.OPEN).toBe('OPEN');
    expect(TicketStatus.IN_PROGRESS).toBe('IN_PROGRESS');
    expect(TicketStatus.RESOLVED).toBe('RESOLVED');
    expect(TicketStatus.CLOSED).toBe('CLOSED');
  });

  it('TicketPriority has correct values', () => {
    expect(TicketPriority.LOW).toBe('LOW');
    expect(TicketPriority.MEDIUM).toBe('MEDIUM');
    expect(TicketPriority.HIGH).toBe('HIGH');
    expect(TicketPriority.URGENT).toBe('URGENT');
  });

  it('TicketCategory has correct values', () => {
    expect(TicketCategory.TECHNICAL).toBe('TECHNICAL');
    expect(TicketCategory.BILLING).toBe('BILLING');
  });

  it('ActivityEventType has all required events', () => {
    expect(ActivityEventType.TICKET_CREATED).toBe('TICKET_CREATED');
    expect(ActivityEventType.TICKET_UPDATED).toBe('TICKET_UPDATED');
    expect(ActivityEventType.STATUS_CHANGED).toBe('STATUS_CHANGED');
    expect(ActivityEventType.COMMENT_ADDED).toBe('COMMENT_ADDED');
    expect(ActivityEventType.TICKET_RESOLVED).toBe('TICKET_RESOLVED');
  });
});

describe('Contracts - Status Transitions', () => {
  it('OPEN can transition to IN_PROGRESS and RESOLVED', () => {
    expect(ALLOWED_STATUS_TRANSITIONS[TicketStatus.OPEN]).toContain(TicketStatus.IN_PROGRESS);
    expect(ALLOWED_STATUS_TRANSITIONS[TicketStatus.OPEN]).toContain(TicketStatus.RESOLVED);
  });

  it('CLOSED has no allowed transitions', () => {
    expect(ALLOWED_STATUS_TRANSITIONS[TicketStatus.CLOSED]).toEqual([]);
  });

  it('RESOLVED can transition to IN_PROGRESS and CLOSED', () => {
    expect(ALLOWED_STATUS_TRANSITIONS[TicketStatus.RESOLVED]).toContain(TicketStatus.IN_PROGRESS);
    expect(ALLOWED_STATUS_TRANSITIONS[TicketStatus.RESOLVED]).toContain(TicketStatus.CLOSED);
  });
});

describe('Contracts - Validation Constants', () => {
  it('has expected password constraints', () => {
    expect(VALIDATION.PASSWORD_MIN).toBe(8);
    expect(VALIDATION.PASSWORD_MAX).toBe(72); // bcrypt 72-byte limit
  });

  it('has expected pagination defaults', () => {
    expect(VALIDATION.PAGE_SIZE_DEFAULT).toBe(20);
    expect(VALIDATION.PAGE_SIZE_MAX).toBe(100);
  });
});
