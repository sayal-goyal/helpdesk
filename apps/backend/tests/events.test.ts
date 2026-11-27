import { describe, it, expect } from 'vitest';
import { eventDispatcher } from '../src/events/index.js';
import { ActivityEventType } from '@helpdesk/contracts';
import type { DomainEvent, TransactionClient } from '../src/events/index.js';

describe('Event Dispatcher', () => {
  it('dispatches events to registered handlers', async () => {
    const calls: DomainEvent[] = [];

    eventDispatcher.on(ActivityEventType.TICKET_CREATED, async (event) => {
      calls.push(event);
    });

    const event: DomainEvent = {
      type: ActivityEventType.TICKET_CREATED,
      ticketId: 'test-ticket-id',
      actorId: 'test-actor-id',
      metadata: { title: 'Test ticket' },
    };

    // Use an empty object as mock transaction client for unit testing
    await eventDispatcher.dispatch(event, {} as TransactionClient);

    expect(calls).toHaveLength(1);
    expect(calls[0]!.type).toBe(ActivityEventType.TICKET_CREATED);
    expect(calls[0]!.ticketId).toBe('test-ticket-id');
  });
});
