import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const TEMP_UPLOAD_DIR = path.resolve(__dirname, '../../tmp/uploads');

fs.mkdirSync(TEMP_UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, TEMP_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname || '').toLowerCase() === '.pdf' ? '.pdf' : '';
    cb(null, `${Date.now()}-${crypto.randomUUID()}${safeExt}`);
  },
});

function fileFilter(_req, file, cb) {
  const isPdfMime =
    file.mimetype === 'application/pdf' || file.mimetype === 'application/x-pdf';
  const hasPdfExt = path.extname(file.originalname || '').toLowerCase() === '.pdf';

  if (!isPdfMime || !hasPdfExt) {
    return cb(new AppError('Only PDF files (.pdf) are allowed.', 400, 'INVALID_FILE_TYPE'));
  }
  return cb(null, true);
}

export const uploadTicketPdfs = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.upload.maxFileSizeBytes,
    files: env.upload.maxAttachments,
  },
}).array('tickets', env.upload.maxAttachments);

/**
 * Verifies the PDF magic header (%PDF-) from the temp file on disk
 * without loading the entire file into memory.
 */
export async function assertValidPdfFile(filePath) {
  const handle = await fs.promises.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(5);
    const { bytesRead } = await handle.read(buffer, 0, 5, 0);
    if (bytesRead < 5 || buffer.toString('ascii') !== '%PDF-') {
      throw new AppError(
        'Invalid or corrupted PDF file signature. Only genuine PDF documents are accepted.',
        400,
        'INVALID_PDF_SIGNATURE'
      );
    }
  } finally {
    await handle.close();
  }
}

export async function cleanupTempFiles(files = []) {
  await Promise.all(
    files.map(async (f) => {
      if (f?.path) {
        try {
          await fs.promises.unlink(f.path);
        } catch {
          // Ignore already removed temp files
        }
      }
    })
  );
}
