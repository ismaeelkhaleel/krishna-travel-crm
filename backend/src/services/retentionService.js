import crypto from 'crypto';
import { assertSafeCleanupEnvironment, env } from '../config/env.js';
import { Booking } from '../models/Booking.js';
import { DeletionJob } from '../models/DeletionJob.js';
import { JobLock } from '../models/JobLock.js';
import { getRetentionCutoffDate } from '../utils/dateUtils.js';
import { logger } from '../utils/logger.js';
import { localStorageService as defaultStorageService } from './localStorageService.js';

const LOCK_NAME = 'booking-retention-cleanup';
const LOCK_LEASE_MS = 10 * 60 * 1000; // 10 minutes

async function acquireLock(ownerId) {
  const now = new Date();
  const lockedUntil = new Date(now.getTime() + LOCK_LEASE_MS);

  try {
    const lock = await JobLock.findOneAndUpdate(
      {
        name: LOCK_NAME,
        $or: [{ lockedUntil: { $lte: now } }, { ownerId }],
      },
      {
        $set: {
          name: LOCK_NAME,
          lockedUntil,
          ownerId,
        },
      },
      {
        upsert: true,
        new: true,
      }
    );
    return lock?.ownerId === ownerId;
  } catch (err) {
    if (err?.code === 11000) {
      return false;
    }
    throw err;
  }
}

async function releaseLock(ownerId) {
  await JobLock.deleteOne({ name: LOCK_NAME, ownerId });
}

function computeNextRetryAt(attempts) {
  const delayMinutes = Math.min(5 * Math.pow(2, Math.max(0, attempts - 1)), 360);
  return new Date(Date.now() + delayMinutes * 60 * 1000);
}

/**
 * Discovers expired bookings (travelDate <= cutoffDate) and queues them for deletion
 * without deleting agency master records, users, or system configuration.
 */
export async function queueExpiredBookings(referenceDate = new Date()) {
  assertSafeCleanupEnvironment();
  const cutoffDate = getRetentionCutoffDate(referenceDate, env.retention.days);

  const expiredBookings = await Booking.find({
    travelDate: { $lte: cutoffDate },
    deletionStatus: 'ACTIVE',
  })
    .select('_id travelDate attachments.relativePath')
    .lean();

  let queuedCount = 0;

  for (const booking of expiredBookings) {
    const paths = (booking.attachments || [])
      .map((a) => a.relativePath)
      .filter(Boolean);

    await Booking.updateOne(
      { _id: booking._id, deletionStatus: 'ACTIVE' },
      { $set: { deletionStatus: 'PENDING_DELETION' } }
    );

    await DeletionJob.updateOne(
      { bookingId: booking._id },
      {
        $setOnInsert: {
          bookingId: booking._id,
          travelDateSnapshot: booking.travelDate,
          attachmentPaths: paths,
          status: 'PENDING',
          attempts: 0,
          nextRetryAt: new Date(),
        },
      },
      { upsert: true }
    );

    queuedCount += 1;
  }

  return { cutoffDate, queuedCount };
}

/**
 * Executes pending/retryable DeletionJobs:
 * 1. Deletes all associated PDF files from local/VPS storage first.
 * 2. Only if filesystem deletion succeeds, permanently deletes the Booking from MongoDB.
 * 3. On filesystem failure, records errorCategory and schedules exponential backoff retry.
 */
export async function processDeletionQueue({
  storage = defaultStorageService,
  forceRetryAll = false,
} = {}) {
  assertSafeCleanupEnvironment();

  const now = new Date();
  const query = forceRetryAll
    ? { status: { $in: ['PENDING', 'FAILED'] } }
    : { status: { $in: ['PENDING', 'FAILED'] }, nextRetryAt: { $lte: now } };

  const jobs = await DeletionJob.find(query).sort({ nextRetryAt: 1 }).limit(100);

  let completedCount = 0;
  let failedCount = 0;

  for (const job of jobs) {
    job.status = 'PROCESSING';
    job.lastAttemptAt = new Date();
    job.attempts += 1;
    await job.save();

    try {
      const booking = await Booking.findById(job.bookingId)
        .select('attachments.relativePath')
        .lean();

      const pathsToDelete = [
        ...new Set([
          ...(job.attachmentPaths || []),
          ...((booking?.attachments || []).map((a) => a.relativePath).filter(Boolean)),
        ]),
      ];

      if (pathsToDelete.length > 0) {
        await storage.deleteLocalFiles(pathsToDelete);
      }

      // Delete MongoDB booking ONLY after filesystem deletion succeeded
      await Booking.deleteOne({ _id: job.bookingId });

      job.status = 'COMPLETED';
      job.completedAt = new Date();
      job.errorCategory = '';
      await job.save();

      completedCount += 1;
    } catch (err) {
      const errorCategory = storage.categorizeStorageError
        ? storage.categorizeStorageError(err)
        : 'FS_IO_ERROR';

      job.status = 'FAILED';
      job.errorCategory = errorCategory;
      job.nextRetryAt = computeNextRetryAt(job.attempts);
      await job.save();

      failedCount += 1;
      logger.error('Retention deletion job failed; scheduled for retry', {
        jobId: String(job._id),
        attempts: job.attempts,
        errorCategory,
        nextRetryAt: job.nextRetryAt.toISOString(),
      });
    }
  }

  return {
    processedCount: jobs.length,
    completedCount,
    failedCount,
  };
}

export async function runRetentionCleanup({
  referenceDate = new Date(),
  storage = defaultStorageService,
  forceRetryAll = false,
} = {}) {
  assertSafeCleanupEnvironment();

  const ownerId = crypto.randomUUID();
  const acquired = await acquireLock(ownerId);

  if (!acquired) {
    logger.warn('Retention cleanup skipped because another instance holds the lock');
    return { skipped: true };
  }

  try {
    const queueResult = await queueExpiredBookings(referenceDate);
    const processResult = await processDeletionQueue({ storage, forceRetryAll });

    logger.info('Retention cleanup completed', {
      cutoffDate: queueResult.cutoffDate.toISOString(),
      queuedCount: queueResult.queuedCount,
      processedCount: processResult.processedCount,
      completedCount: processResult.completedCount,
      failedCount: processResult.failedCount,
    });

    return {
      skipped: false,
      ...queueResult,
      ...processResult,
    };
  } finally {
    await releaseLock(ownerId);
  }
}
