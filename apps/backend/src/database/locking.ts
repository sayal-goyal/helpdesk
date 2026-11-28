import type { TransactionClient } from '../events/index.js';

const MAX_SERIALIZATION_RETRIES = 3;

/**
 * Acquires a PostgreSQL FOR UPDATE row lock on the target ticket inside an
 * active transaction, then returns the current row via Prisma.
 *
 * Uses parameterized $queryRaw with explicit ::uuid casting against the actual
 * mapped table `helpdesk.tickets`.
 */
export async function lockTicket(tx: TransactionClient, ticketId: string) {
  await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM helpdesk.tickets WHERE id = ${ticketId}::uuid FOR UPDATE
  `;
  return tx.ticket.findUnique({ where: { id: ticketId } });
}

/**
 * Detects PostgreSQL serialization / write-conflict failures surfaced either
 * directly as SQLSTATE 40001 or as Prisma known request error P2034.
 */
export function isSerializationConflict(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { code?: unknown; meta?: { code?: unknown }; message?: unknown };
  if (record.code === 'P2034' || record.code === '40001') return true;
  if (record.meta && record.meta.code === '40001') return true;
  if (typeof record.message === 'string') {
    const msg = record.message;
    if (msg.includes('P2034') || msg.includes('40001') || msg.includes('could not serialize')) {
      return true;
    }
  }
  return false;
}

/**
 * Runs a serializable transaction function with bounded retries on P2034 / 40001
 * serialization conflicts.
 */
export async function withSerializableRetry<T>(
  fn: () => Promise<T>,
  maxRetries = MAX_SERIALIZATION_RETRIES,
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (isSerializationConflict(err) && attempt < maxRetries) {
        lastErr = err;
        await new Promise((r) => setTimeout(r, 25 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}
