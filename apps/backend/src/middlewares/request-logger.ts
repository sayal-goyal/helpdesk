import morgan from 'morgan';
import type { StreamOptions } from 'morgan';

// Redact sensitive fields from request logs
const stream: StreamOptions = {
  write: (message: string) => {
    // Redact common sensitive patterns
    const redacted = message
      .replace(/"password"\s*:\s*"[^"]*"/gi, '"password":"[REDACTED]"')
      .replace(/"token"\s*:\s*"[^"]*"/gi, '"token":"[REDACTED]"')
      .replace(/"authorization"\s*:\s*"[^"]*"/gi, '"authorization":"[REDACTED]"')
      .replace(/Bearer\s+\S+/gi, 'Bearer [REDACTED]');

    console.log(redacted.trim());
  },
};

export const requestLogger = morgan('short', {
  stream,
  skip: () => process.env.NODE_ENV === 'test',
});
