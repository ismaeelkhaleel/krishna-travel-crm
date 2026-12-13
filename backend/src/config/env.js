import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const backendRoot = path.resolve(__dirname, '../..');
const repoRoot = path.resolve(__dirname, '../../..');
const defaultDevStorageDir = path.resolve(backendRoot, 'storage/uploads');

// Load backend/.env first, fallback to root .env
dotenv.config({ path: path.resolve(backendRoot, '.env') });
dotenv.config({ path: path.resolve(repoRoot, '.env') });

const toInt = (val, fallback) => {
  const parsed = Number.parseInt(val, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const toBool = (val, fallback = false) => {
  if (val === undefined || val === null || val === '') return fallback;
  return String(val).toLowerCase() === 'true';
};

const configuredStorageDir = (process.env.STORAGE_DIR || '').trim();

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: toInt(process.env.PORT, 5000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',

  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/krishna_travels_crm',

  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'test' ? 'test_jwt_secret_at_least_32_characters_long' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  cookieName: process.env.COOKIE_NAME || 'krishna_crm_token',
  cookieSecure: toBool(process.env.COOKIE_SECURE, process.env.NODE_ENV === 'production'),

  storageDir: configuredStorageDir
    ? path.resolve(configuredStorageDir)
    : defaultDevStorageDir,
  hasExplicitStorageDir: Boolean(configuredStorageDir),

  upload: {
    maxFileSizeMb: toInt(process.env.MAX_FILE_SIZE_MB, 10),
    maxFileSizeBytes: toInt(process.env.MAX_FILE_SIZE_MB, 10) * 1024 * 1024,
    maxAttachments: toInt(process.env.MAX_ATTACHMENTS_PER_BOOKING, 10),
  },

  pdfCompression: {
    enabled: toBool(process.env.PDF_COMPRESSION_ENABLED, true),
    quality: (process.env.PDF_COMPRESSION_QUALITY || 'lossless').trim().toLowerCase(),
    bin: (process.env.PDF_COMPRESS_BIN || '').trim(),
  },

  retention: {
    days: toInt(process.env.RETENTION_DAYS, 30),
    cron: process.env.RETENTION_CRON || '0 1 * * *',
    retryCron: process.env.RETENTION_RETRY_CRON || '*/30 * * * *',
  },
};

export function isPathInside(parentDir, childPath) {
  const rel = path.relative(path.resolve(parentDir), path.resolve(childPath));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

export function validateRequiredEnv() {
  if (!env.jwtSecret || env.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be set and at least 32 characters long.');
  }
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI must be set.');
  }
  if (env.isProd) {
    if (!env.hasExplicitStorageDir) {
      throw new Error(
        'STORAGE_DIR must be explicitly set in production (e.g. /var/lib/krishna-travels/uploads).'
      );
    }
    if (isPathInside(repoRoot, env.storageDir)) {
      throw new Error(
        'In production, STORAGE_DIR must NOT be inside the application source directory.'
      );
    }
  }
}

export function assertSafeCleanupEnvironment(storageDir = env.storageDir) {
  const normalized = path
    .resolve(storageDir)
    .replace(/\\/g, '/')
    .replace(/^[a-z]:/i, '')
    .toLowerCase();
  if (!env.isProd && normalized.startsWith('/var/lib/krishna-travels')) {
    throw new Error(
      'Safety block: Non-production cleanup cannot access production storage directory (/var/lib/krishna-travels).'
    );
  }
}
