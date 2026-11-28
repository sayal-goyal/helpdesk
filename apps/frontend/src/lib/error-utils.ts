/**
 * Extracts a safe displayable string message from either BFF (`{ error: string }`)
 * or Express API (`{ error: { code, message } }`) JSON error payloads.
 */
export function extractApiErrorMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') return fallback;
  const err = (payload as { error?: unknown; message?: unknown }).error;
  if (typeof err === 'string' && err.trim()) return err;
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) return msg;
  }
  const topMsg = (payload as { message?: unknown }).message;
  if (typeof topMsg === 'string' && topMsg.trim()) return topMsg;
  return fallback;
}
