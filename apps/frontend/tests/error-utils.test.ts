import { describe, it, expect } from 'bun:test';
import { extractApiErrorMessage } from '@/lib/error-utils';

describe('extractApiErrorMessage', () => {
  it('extracts string error from BFF route payloads', () => {
    expect(extractApiErrorMessage({ error: 'CSRF check failed' }, 'Fallback')).toBe(
      'CSRF check failed',
    );
  });

  it('extracts message string from Express structured error objects', () => {
    expect(
      extractApiErrorMessage(
        {
          success: false,
          error: { code: 'FORBIDDEN', message: 'Admins cannot create tickets' },
        },
        'Fallback',
      ),
    ).toBe('Admins cannot create tickets');
  });

  it('falls back safely for null, empty, or unexpected shapes', () => {
    expect(extractApiErrorMessage(null, 'Fallback')).toBe('Fallback');
    expect(extractApiErrorMessage({ error: {} }, 'Fallback')).toBe('Fallback');
    expect(extractApiErrorMessage({ error: '' }, 'Fallback')).toBe('Fallback');
  });
});
