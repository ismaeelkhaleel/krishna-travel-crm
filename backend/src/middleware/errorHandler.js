import multer from 'multer';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export class AppError extends Error {
  constructor(message, statusCode = 400, code = 'BAD_REQUEST') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        message: `File exceeds the maximum allowed size of ${env.upload.maxFileSizeMb} MB.`,
      });
    }
    if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        message: `Maximum ${env.upload.maxAttachments} PDF attachments are allowed per booking.`,
      });
    }
    return res.status(400).json({ message: err.message });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid resource identifier format.' });
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      message: `A record with this ${field} already exists.`,
    });
  }

  if (err?.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      message: details[0] || 'Validation failed.',
      errors: details,
    });
  }

  const statusCode = err?.statusCode || 500;
  const message =
    statusCode >= 500 && env.isProd
      ? 'An unexpected server error occurred. Please try again.'
      : err?.message || 'An unexpected server error occurred.';

  if (statusCode >= 500) {
    logger.error('Unhandled server error', {
      code: err?.code || 'INTERNAL_ERROR',
      statusCode,
      path: req.originalUrl,
    });
  }

  return res.status(statusCode).json({
    message,
    ...(err?.code ? { code: err.code } : {}),
  });
}
