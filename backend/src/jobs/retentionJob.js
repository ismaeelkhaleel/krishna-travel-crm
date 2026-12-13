import cron from 'node-cron';
import { env } from '../config/env.js';
import { processDeletionQueue, runRetentionCleanup } from '../services/retentionService.js';
import { logger } from '../utils/logger.js';

let dailyTask = null;
let retryTask = null;

export function startRetentionScheduler() {
  if (env.isTest) return;

  // Daily full retention scan + cleanup (UTC)
  dailyTask = cron.schedule(
    env.retention.cron,
    async () => {
      try {
        await runRetentionCleanup();
      } catch (err) {
        logger.error('Scheduled retention job failed', { code: err?.code || 'RETENTION_JOB_ERR' });
      }
    },
    { timezone: 'UTC' }
  );

  // Periodic retry pass for any failed R2 deletions
  retryTask = cron.schedule(
    env.retention.retryCron,
    async () => {
      try {
        await processDeletionQueue();
      } catch (err) {
        logger.error('Retention retry job failed', { code: err?.code || 'RETENTION_RETRY_ERR' });
      }
    },
    { timezone: 'UTC' }
  );

  // Resume pending/due cleanup immediately on server startup
  setImmediate(async () => {
    try {
      await runRetentionCleanup();
    } catch (err) {
      logger.error('Startup retention recovery failed', { code: err?.code || 'STARTUP_RECOVERY_ERR' });
    }
  });

  logger.info('Retention scheduler started', {
    cron: env.retention.cron,
    retryCron: env.retention.retryCron,
    retentionDays: env.retention.days,
  });
}

export function stopRetentionScheduler() {
  if (dailyTask) {
    dailyTask.stop();
    dailyTask = null;
  }
  if (retryTask) {
    retryTask.stop();
    retryTask = null;
  }
}
