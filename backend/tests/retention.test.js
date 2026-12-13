import fs from 'fs';
import path from 'path';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import bcrypt from 'bcryptjs';
import { startTestDb, clearTestDb, stopTestDb } from './setup.js';
import { assertSafeCleanupEnvironment, env } from '../src/config/env.js';
import { Agency } from '../src/models/Agency.js';
import { Booking } from '../src/models/Booking.js';
import { DeletionJob } from '../src/models/DeletionJob.js';
import { User } from '../src/models/User.js';
import { localStorageService } from '../src/services/localStorageService.js';
import { runRetentionCleanup } from '../src/services/retentionService.js';
import { getRetentionCutoffDate, toUtcMidnight } from '../src/utils/dateUtils.js';

beforeAll(async () => {
  await startTestDb();
});

afterAll(async () => {
  await fs.promises.rm(env.storageDir, { recursive: true, force: true });
  await stopTestDb();
});

beforeEach(async () => {
  await fs.promises.rm(env.storageDir, { recursive: true, force: true });
  await localStorageService.ensureStorageDir();
  await clearTestDb();
});

describe('30-Day Automatic Retention & Local Filesystem Retry System', () => {
  it('computes exact UTC date-only 30-day cutoff and blocks dev cleanup from production storage', () => {
    const cutoffDec31 = getRetentionCutoffDate(new Date('2025-12-31T10:30:00Z'), 30);
    expect(cutoffDec31.toISOString()).toBe('2025-12-01T00:00:00.000Z');

    const cutoffJan9 = getRetentionCutoffDate(new Date('2026-01-09T00:00:00Z'), 30);
    expect(cutoffJan9.toISOString()).toBe('2025-12-10T00:00:00.000Z');

    expect(() => assertSafeCleanupEnvironment('/var/lib/krishna-travels/uploads')).toThrow(
      /Safety block/
    );
  });

  it('deletes expired bookings & local PDF files after 30 days while preserving agencies, users, and non-expired bookings', async () => {
    const agency = await Agency.create({
      agencyName: 'Preserved Agency',
      agencyCode: 'PRES01',
      mobileNumber: '9800000000',
    });

    const user = await User.create({
      name: 'Staff Member',
      username: 'staff1',
      passwordHash: await bcrypt.hash('Password123!', 10),
      role: 'EMPLOYEE',
    });

    // Write real PDF files to test storageDir
    const expiredRel1 = '2025/12/exp/t1.pdf';
    const expiredRel2 = '2025/12/exp/t2.pdf';
    const activeRel1 = '2025/12/act/a1.pdf';

    for (const rel of [expiredRel1, expiredRel2, activeRel1]) {
      const fullPath = localStorageService.resolveSafeStoragePath(rel);
      await fs.promises.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.promises.writeFile(fullPath, '%PDF-1.4\nTest PDF');
    }

    const expiredBooking = await Booking.create({
      passengerName: 'Expired Passenger',
      airlineName: 'IndiGo',
      pnr: 'EXP123',
      travelDate: toUtcMidnight('2025-12-01'),
      bookingDate: toUtcMidnight('2025-11-20'),
      invoiceId: 'INV-EXP',
      platform: 'EaseMyTrip',
      bookingType: 'B2B',
      bookedBy: 'Staff Member',
      bookingAmount: 5000,
      agencyId: agency._id,
      attachments: [
        { relativePath: expiredRel1, originalName: 't1.pdf', mimeType: 'application/pdf', size: 1000 },
        { relativePath: expiredRel2, originalName: 't2.pdf', mimeType: 'application/pdf', size: 2000 },
      ],
    });

    const activeBooking = await Booking.create({
      passengerName: 'Active Passenger',
      airlineName: 'Air India',
      pnr: 'ACT456',
      travelDate: toUtcMidnight('2025-12-02'),
      bookingDate: toUtcMidnight('2025-11-25'),
      invoiceId: 'INV-ACT',
      platform: 'Airline Direct',
      bookingType: 'B2C',
      bookedBy: 'Staff Member',
      bookingAmount: 8000,
      agencyId: agency._id,
      attachments: [
        { relativePath: activeRel1, originalName: 'a1.pdf', mimeType: 'application/pdf', size: 1000 },
      ],
    });

    const result = await runRetentionCleanup({
      referenceDate: new Date('2025-12-31T01:00:00Z'),
    });

    expect(result.queuedCount).toBe(1);
    expect(result.completedCount).toBe(1);

    expect(fs.existsSync(localStorageService.resolveSafeStoragePath(expiredRel1))).toBe(false);
    expect(fs.existsSync(localStorageService.resolveSafeStoragePath(expiredRel2))).toBe(false);
    expect(fs.existsSync(localStorageService.resolveSafeStoragePath(activeRel1))).toBe(true);

    expect(await Booking.findById(expiredBooking._id)).toBeNull();
    expect(await Booking.findById(activeBooking._id)).not.toBeNull();
    expect(await Agency.findById(agency._id)).not.toBeNull();
    expect(await User.findById(user._id)).not.toBeNull();

    const job = await DeletionJob.findOne({ bookingId: expiredBooking._id }).lean();
    expect(job.status).toBe('COMPLETED');
    expect(job.passengerName).toBeUndefined();
    expect(job.pnr).toBeUndefined();
  });

  it('retains MongoDB booking in PENDING_DELETION when disk deletion fails and completes on retry', async () => {
    const agency = await Agency.create({
      agencyName: 'Retry Agency',
      agencyCode: 'RET01',
      mobileNumber: '9811111111',
    });

    const booking = await Booking.create({
      passengerName: 'Retry Passenger',
      airlineName: 'Vistara',
      pnr: 'RET999',
      travelDate: toUtcMidnight('2025-12-01'),
      bookingDate: toUtcMidnight('2025-11-15'),
      invoiceId: 'INV-RET',
      platform: 'Other B2B Portal',
      bookingType: 'B2B',
      bookedBy: 'Admin',
      bookingAmount: 9500,
      agencyId: agency._id,
      attachments: [
        { relativePath: '2025/12/retry/r1.pdf', originalName: 'r1.pdf', mimeType: 'application/pdf', size: 1500 },
      ],
    });

    const failingStorage = {
      deleteLocalFiles: async () => {
        const err = new Error('Simulated permission error');
        err.code = 'EACCES';
        throw err;
      },
      categorizeStorageError: () => 'FS_PERMISSION_ERROR',
    };

    const firstRun = await runRetentionCleanup({
      referenceDate: new Date('2025-12-31T01:00:00Z'),
      storage: failingStorage,
    });

    expect(firstRun.failedCount).toBe(1);
    const pendingBooking = await Booking.findById(booking._id).lean();
    expect(pendingBooking).not.toBeNull();
    expect(pendingBooking.deletionStatus).toBe('PENDING_DELETION');

    const failedJob = await DeletionJob.findOne({ bookingId: booking._id }).lean();
    expect(failedJob.status).toBe('FAILED');
    expect(failedJob.errorCategory).toBe('FS_PERMISSION_ERROR');
    expect(failedJob.attempts).toBe(1);

    const retryRun = await runRetentionCleanup({
      referenceDate: new Date('2025-12-31T02:00:00Z'),
      forceRetryAll: true,
    });

    expect(retryRun.completedCount).toBe(1);
    expect(await Booking.findById(booking._id)).toBeNull();

    const completedJob = await DeletionJob.findOne({ bookingId: booking._id }).lean();
    expect(completedJob.status).toBe('COMPLETED');
    expect(completedJob.attempts).toBe(2);
  });
});
