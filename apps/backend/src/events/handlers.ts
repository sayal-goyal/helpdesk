import type { DomainEvent, TransactionClient } from './dispatcher.js';

/**
 * Persists domain events as activity log entries.
 * Runs inside the same transaction as the originating mutation.
 */
export async function activityLogHandler(event: DomainEvent, tx: TransactionClient): Promise<void> {
  await tx.activityLog.create({
    data: {
      ticketId: event.ticketId,
      actorId: event.actorId,
      eventType: event.type,
      metadata: (event.metadata ?? {}) as Record<string, string | number | boolean | null>,
    },
  });
}
