import { env, validateRequiredEnv } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { startRetentionScheduler, stopRetentionScheduler } from './jobs/retentionJob.js';
import { logger } from './utils/logger.js';

async function startServer() {
  validateRequiredEnv();
  await connectDatabase();

  const app = createApp();
  const server = app.listen(env.port, () => {
    logger.info('Krishna Travels CRM backend listening', {
      port: env.port,
      nodeEnv: env.nodeEnv,
    });
  });

  startRetentionScheduler();

  const shutdown = async (signal) => {
    logger.info('Shutdown signal received', { signal });
    stopRetentionScheduler();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  logger.error('Failed to start server', { message: err.message });
  process.exit(1);
});
