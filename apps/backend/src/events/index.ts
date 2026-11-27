import { ActivityEventType } from '@helpdesk/contracts';
import { eventDispatcher } from './dispatcher.js';
import { activityLogHandler } from './handlers.js';

/**
 * Register all event handlers.
 * Called once during application bootstrap.
 */
export function registerEventHandlers(): void {
  // Register the activity log handler for all event types
  for (const eventType of Object.values(ActivityEventType)) {
    eventDispatcher.on(eventType, activityLogHandler);
  }
}

export { eventDispatcher } from './dispatcher.js';
export type { DomainEvent, TransactionClient, EventHandler } from './dispatcher.js';
