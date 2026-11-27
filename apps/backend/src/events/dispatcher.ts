import type { PrismaClient } from '@prisma/client';
import type { ActivityEventType } from '@helpdesk/contracts';

// ─── Domain Event Types ─────────────────────────────────

export interface DomainEvent {
  type: ActivityEventType;
  ticketId: string;
  actorId: string;
  metadata?: Record<string, unknown>;
}

export type EventHandler = (event: DomainEvent, tx: TransactionClient) => Promise<void>;

// Prisma transaction client type
export type TransactionClient = Omit<
  PrismaClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>;

// ─── Event Dispatcher ───────────────────────────────────

class EventDispatcher {
  private handlers = new Map<string, EventHandler[]>();

  /**
   * Register a handler for a specific event type.
   * Handlers run inside the same database transaction as the mutation.
   */
  on(eventType: ActivityEventType, handler: EventHandler): void {
    const existing = this.handlers.get(eventType) ?? [];
    existing.push(handler);
    this.handlers.set(eventType, existing);
  }

  /**
   * Dispatch an event to all registered handlers.
   * Must be called within a Prisma transaction to ensure atomicity.
   */
  async dispatch(event: DomainEvent, tx: TransactionClient): Promise<void> {
    const handlers = this.handlers.get(event.type) ?? [];
    for (const handler of handlers) {
      await handler(event, tx);
    }
  }
}

// Singleton dispatcher
export const eventDispatcher = new EventDispatcher();
