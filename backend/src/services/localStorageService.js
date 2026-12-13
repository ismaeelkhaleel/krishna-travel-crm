import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { env, isPathInside } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { logger } from '../utils/logger.js';
import { compressPdfIfPossible } from '../utils/pdfCompressor.js';

function sanitizeFilename(name) {
  const base = path.basename(name || 'ticket.pdf');
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  return cleaned.toLowerCase().endsWith('.pdf') ? cleaned : `${cleaned}.pdf`;
}

export function getStorageRoot() {
  return path.resolve(env.storageDir);
}

export async function ensureStorageDir() {
  await fs.promises.mkdir(getStorageRoot(), { recursive: true });
}

/**
 * Resolves a stored relative path strictly inside STORAGE_DIR.
 * Prevents path traversal (../, null bytes, absolute paths, or symlink escapes).
 */
export function resolveSafeStoragePath(relativePath) {
  if (!relativePath || typeof relativePath !== 'string' || relativePath.includes('\0')) {
    throw new AppError('Invalid file reference.', 400, 'INVALID_FILE_PATH');
  }

  const normalizedRel = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (path.isAbsolute(relativePath) || normalizedRel.split('/').includes('..')) {
    throw new AppError('Invalid file path.', 400, 'INVALID_FILE_PATH');
  }

  const rootDir = getStorageRoot();
  const resolved = path.resolve(rootDir, normalizedRel);

  if (!isPathInside(rootDir, resolved) || resolved === rootDir) {
    throw new AppError('Access outside configured storage directory is forbidden.', 400, 'INVALID_FILE_PATH');
  }

  return resolved;
}

export function categorizeStorageError(err) {
  const code = err?.code || '';
  if (code === 'INVALID_FILE_PATH') return 'FS_INVALID_PATH';
  if (code === 'EACCES' || code === 'EPERM') return 'FS_PERMISSION_ERROR';
  if (code === 'ENOSPC') return 'FS_DISK_FULL';
  return 'FS_IO_ERROR';
}

async function moveFileAtomically(srcPath, destPath) {
  const partPath = `${destPath}.${crypto.randomUUID()}.part`;
  try {
    await fs.promises.copyFile(srcPath, partPath);
    await fs.promises.rename(partPath, destPath);
  } catch (err) {
    try {
      await fs.promises.unlink(partPath);
    } catch {
      // Ignore cleanup error for temp .part file
    }
    throw err;
  }
}

function sanitizeSegment(value, fallback = 'UNKNOWN') {
  const cleaned = String(value || '')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 40);
  return cleaned || fallback;
}

function buildBookingFolderName({ pnr, passengerName, bookingId }) {
  const safePnr = sanitizeSegment(pnr, 'PNR').toUpperCase();
  const safeName = sanitizeSegment(passengerName, 'PASSENGER');
  const uniqueSuffix = String(bookingId || crypto.randomUUID()).slice(-6);
  return `${safePnr}_${safeName}_${uniqueSuffix}`;
}

export async function savePdfToLocalStorage({
  filePath,
  originalName,
  size,
  bookingId,
  pnr,
  passengerName,
}) {
  await ensureStorageDir();

  const folderName = buildBookingFolderName({ pnr, passengerName, bookingId });
  const safeName = sanitizeFilename(originalName);
  const uniqueFileName = `${crypto.randomUUID().slice(0, 8)}-${safeName}`;

  const relativePath = path.posix.join(folderName, uniqueFileName);
  const destPath = resolveSafeStoragePath(relativePath);

  await fs.promises.mkdir(path.dirname(destPath), { recursive: true });

  const { outputPath, finalSize, cleanup } = await compressPdfIfPossible(filePath, size);
  try {
    await moveFileAtomically(outputPath, destPath);
  } finally {
    await cleanup();
  }

  return {
    relativePath,
    originalName: path.basename(originalName || 'ticket.pdf').slice(0, 255),
    mimeType: 'application/pdf',
    size: finalSize,
    uploadedAt: new Date(),
  };
}

export async function getFileReadStream(relativePath) {
  const safePath = resolveSafeStoragePath(relativePath);
  try {
    const stat = await fs.promises.stat(safePath);
    if (!stat.isFile()) {
      throw new AppError('Ticket file not found.', 404, 'FILE_NOT_FOUND');
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err?.code === 'ENOENT') {
      throw new AppError('Ticket file not found on disk.', 404, 'FILE_NOT_FOUND');
    }
    throw err;
  }

  return fs.createReadStream(safePath);
}

export async function deleteLocalFile(relativePath) {
  if (!relativePath) return;
  const safePath = resolveSafeStoragePath(relativePath);
  try {
    await fs.promises.unlink(safePath);
  } catch (err) {
    if (err?.code === 'ENOENT') {
      return; // Already deleted
    }
    throw err;
  }
}

export async function deleteLocalFiles(relativePaths = []) {
  const uniquePaths = [...new Set(relativePaths.filter(Boolean))];
  let deletedCount = 0;

  for (const rel of uniquePaths) {
    await deleteLocalFile(rel);
    deletedCount += 1;
  }

  return { deletedCount };
}

/**
 * Monitors local/VPS filesystem disk space using Node's fs.promises.statfs.
 * Logs warnings when disk usage is high or free space drops below thresholds.
 */
export async function getDiskSpaceStatus() {
  await ensureStorageDir();
  const rootDir = getStorageRoot();
  const stats = await fs.promises.statfs(rootDir);

  const blockSize = Number(stats.bsize || 4096);
  const totalBytes = Number(stats.blocks || 0) * blockSize;
  const freeBytes = Number(stats.bavail || 0) * blockSize;
  const usedBytes = Math.max(0, totalBytes - freeBytes);
  const usedPercent = totalBytes > 0 ? Math.round((usedBytes / totalBytes) * 100) : 0;
  const freeGb = Number((freeBytes / (1024 * 1024 * 1024)).toFixed(2));

  let warningLevel = 'OK';
  let warningMessage = '';

  if (usedPercent >= 90 || freeGb < 2) {
    warningLevel = 'CRITICAL';
    warningMessage = `Low disk space critical: ${freeGb} GB free (${usedPercent}% used) in ${rootDir}.`;
    logger.warn('Disk space critical', { freeGb, usedPercent });
  } else if (usedPercent >= 80 || freeGb < 5) {
    warningLevel = 'WARNING';
    warningMessage = `Disk space warning: ${freeGb} GB free (${usedPercent}% used) in ${rootDir}.`;
    logger.warn('Disk space warning', { freeGb, usedPercent });
  }

  return {
    storageDir: env.isProd ? '/var/lib/krishna-travels/uploads' : rootDir,
    totalBytes,
    freeBytes,
    usedBytes,
    usedPercent,
    freeGb,
    warningLevel,
    warningMessage,
  };
}

export const localStorageService = {
  ensureStorageDir,
  resolveSafeStoragePath,
  savePdfToLocalStorage,
  getFileReadStream,
  deleteLocalFile,
  deleteLocalFiles,
  getDiskSpaceStatus,
  categorizeStorageError,
};
