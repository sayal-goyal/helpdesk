import app from './app.js';
import { env } from './config/index.js';
import { disconnectDatabase } from './database/index.js';

const server = app.listen(env.PORT, () => {
  console.log(`🚀 Helpdesk API running on port ${env.PORT}`);
  console.log(`📚 API docs: http://localhost:${env.PORT}/api/docs`);
  console.log(`🏥 Health: http://localhost:${env.PORT}/api/health`);
});

// ─── Graceful Shutdown ──────────────────────────────────

function gracefulShutdown(signal: string): void {
  console.log(`\n📦 ${signal} received. Shutting down gracefully...`);

  server.close(async () => {
    console.log('🔌 HTTP server closed');

    try {
      await disconnectDatabase();
      console.log('🗄️  Database connection closed');
    } catch (err) {
      console.error('Error closing database connection:', err);
    }

    process.exit(0);
  });

  // Force shutdown after 10 seconds
  setTimeout(() => {
    console.error('⚠️  Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 10_000);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

export default server;
