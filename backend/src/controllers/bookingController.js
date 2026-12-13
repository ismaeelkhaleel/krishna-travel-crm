import path from 'path';
import mongoose from 'mongoose';
import archiver from 'archiver';
import { Agency } from '../models/Agency.js';
import { Booking } from '../models/Booking.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { assertValidPdfFile, cleanupTempFiles } from '../middleware/upload.js';
import { localStorageService } from '../services/localStorageService.js';
import { toUtcMidnight } from '../utils/dateUtils.js';
import { logger } from '../utils/logger.js';
import { bookingPayloadSchema } from '../validators/bookingValidator.js';

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseJsonArray(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function validateAndSaveFiles(files, bookingId, userId, { pnr, passengerName } = {}) {
  if (!files || files.length === 0) return [];

  // Validate all PDF signatures before moving any file to STORAGE_DIR
  for (const file of files) {
    await assertValidPdfFile(file.path);
  }

  const saved = [];
  try {
    for (const file of files) {
      const meta = await localStorageService.savePdfToLocalStorage({
        filePath: file.path,
        originalName: file.originalname,
        size: file.size,
        bookingId,
        pnr,
        passengerName,
      });
      saved.push({
        ...meta,
        uploadedBy: userId,
      });
    }
    return saved;
  } catch (err) {
    if (saved.length > 0) {
      try {
        await localStorageService.deleteLocalFiles(saved.map((f) => f.relativePath));
      } catch {
        logger.error('Failed to rollback orphaned local files after batch error', {
          bookingId: String(bookingId),
          orphanedCount: saved.length,
        });
      }
    }
    throw err;
  }
}

export async function createBooking(req, res, next) {
  const files = req.files || [];
  let savedAttachments = [];

  try {
    const parsed = bookingPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || 'Invalid booking data.',
        400,
        'VALIDATION_ERROR'
      );
    }

    const data = parsed.data;
    const travelDate = toUtcMidnight(data.travelDate);
    const bookingDate = toUtcMidnight(data.bookingDate);
    if (!travelDate || !bookingDate) {
      throw new AppError('Invalid travel date or booking date format.', 400, 'INVALID_DATE');
    }

    const agency = await Agency.findById(data.agencyId).lean();
    if (!agency) {
      throw new AppError('Selected travel agency does not exist.', 404, 'AGENCY_NOT_FOUND');
    }

    if (files.length > env.upload.maxAttachments) {
      throw new AppError(
        `Maximum ${env.upload.maxAttachments} PDF attachments are allowed per booking.`,
        400,
        'TOO_MANY_ATTACHMENTS'
      );
    }

    const bookingId = new mongoose.Types.ObjectId();
    savedAttachments = await validateAndSaveFiles(files, bookingId, req.user._id, {
      pnr: data.pnr,
      passengerName: data.passengerName,
    });

    const booking = await Booking.create({
      _id: bookingId,
      passengerName: data.passengerName,
      airlineName: data.airlineName,
      pnr: data.pnr,
      alternativePnr: data.alternativePnr || '',
      travelDate,
      bookingDate,
      invoiceId: data.invoiceId,
      platform: data.platform,
      bookingType: data.bookingType,
      bookedBy: data.bookedBy,
      bookedByUserId: req.user._id,
      bookingAmount: data.bookingAmount,
      agencyId: agency._id,
      attachments: savedAttachments,
      deletionStatus: 'ACTIVE',
    });

    const populated = await Booking.findById(booking._id).populate('agencyId').lean();

    return res.status(201).json({ booking: populated });
  } catch (err) {
    if (savedAttachments.length > 0 && err?.name !== 'AppError') {
      try {
        await localStorageService.deleteLocalFiles(savedAttachments.map((a) => a.relativePath));
      } catch {
        logger.error('Failed to rollback local ticket files after DB save error', {
          count: savedAttachments.length,
        });
      }
    }
    return next(err);
  } finally {
    await cleanupTempFiles(files);
  }
}

export async function searchBookings(req, res, next) {
  try {
    const {
      q = '',
      pnr = '',
      alternativePnr = '',
      agencyName = '',
      agencyCode = '',
      invoiceId = '',
      mobileNumber = '',
      bookingType = '',
      travelDateFrom = '',
      travelDateTo = '',
      bookingDateFrom = '',
      bookingDateTo = '',
    } = req.query;

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 15));
    const skip = (page - 1) * limit;

    const filter = { deletionStatus: 'ACTIVE' };

    if (pnr.trim()) {
      filter.pnr = new RegExp(escapeRegex(pnr.trim()), 'i');
    }
    if (alternativePnr.trim()) {
      filter.alternativePnr = new RegExp(escapeRegex(alternativePnr.trim()), 'i');
    }
    if (invoiceId.trim()) {
      filter.invoiceId = new RegExp(escapeRegex(invoiceId.trim()), 'i');
    }
    if (bookingType === 'B2B' || bookingType === 'B2C') {
      filter.bookingType = bookingType;
    }

    if (travelDateFrom || travelDateTo) {
      filter.travelDate = {};
      if (travelDateFrom) {
        const fromDate = toUtcMidnight(travelDateFrom);
        if (fromDate) filter.travelDate.$gte = fromDate;
      }
      if (travelDateTo) {
        const toDate = toUtcMidnight(travelDateTo);
        if (toDate) filter.travelDate.$lte = toDate;
      }
      if (Object.keys(filter.travelDate).length === 0) {
        delete filter.travelDate;
      }
    }

    if (bookingDateFrom || bookingDateTo) {
      filter.bookingDate = {};
      if (bookingDateFrom) {
        const fromDate = toUtcMidnight(bookingDateFrom);
        if (fromDate) filter.bookingDate.$gte = fromDate;
      }
      if (bookingDateTo) {
        const toDate = toUtcMidnight(bookingDateTo);
        if (toDate) filter.bookingDate.$lte = toDate;
      }
      if (Object.keys(filter.bookingDate).length === 0) {
        delete filter.bookingDate;
      }
    }

    const agencyConditions = [];
    if (agencyName.trim()) {
      agencyConditions.push({ agencyName: new RegExp(escapeRegex(agencyName.trim()), 'i') });
    }
    if (agencyCode.trim()) {
      agencyConditions.push({ agencyCode: new RegExp(escapeRegex(agencyCode.trim()), 'i') });
    }
    if (mobileNumber.trim()) {
      agencyConditions.push({ mobileNumber: new RegExp(escapeRegex(mobileNumber.trim()), 'i') });
    }

    if (agencyConditions.length > 0) {
      const matchingAgencies = await Agency.find({ $and: agencyConditions })
        .select('_id')
        .lean();
      const agencyIds = matchingAgencies.map((a) => a._id);
      if (agencyIds.length === 0) {
        return res.json({
          bookings: [],
          pagination: { page, limit, total: 0, totalPages: 1 },
        });
      }
      filter.agencyId = { $in: agencyIds };
    }

    if (q.trim()) {
      const regex = new RegExp(escapeRegex(q.trim()), 'i');
      const matchingAgencies = await Agency.find({
        $or: [{ agencyName: regex }, { agencyCode: regex }, { mobileNumber: regex }],
      })
        .select('_id')
        .lean();

      const agencyIds = matchingAgencies.map((a) => a._id);
      const orClauses = [{ pnr: regex }, { alternativePnr: regex }, { invoiceId: regex }];
      if (agencyIds.length > 0) {
        orClauses.push({ agencyId: { $in: agencyIds } });
      }
      filter.$or = orClauses;
    }

    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .populate('agencyId', 'agencyName agencyCode mobileNumber email address gstNumber')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Booking.countDocuments(filter),
    ]);

    return res.json({
      bookings,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getBookingById(req, res, next) {
  try {
    const booking = await Booking.findOne({
      _id: req.params.id,
      deletionStatus: 'ACTIVE',
    })
      .populate('agencyId')
      .lean();

    if (!booking) {
      throw new AppError('Booking not found.', 404, 'NOT_FOUND');
    }

    return res.json({ booking });
  } catch (err) {
    return next(err);
  }
}

export async function updateBooking(req, res, next) {
  const files = req.files || [];
  let newlySaved = [];

  try {
    const booking = await Booking.findOne({
      _id: req.params.id,
      deletionStatus: 'ACTIVE',
    });

    if (!booking) {
      throw new AppError('Booking not found.', 404, 'NOT_FOUND');
    }

    const parsed = bookingPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || 'Invalid booking data.',
        400,
        'VALIDATION_ERROR'
      );
    }

    const data = parsed.data;
    const travelDate = toUtcMidnight(data.travelDate);
    const bookingDate = toUtcMidnight(data.bookingDate);
    if (!travelDate || !bookingDate) {
      throw new AppError('Invalid travel date or booking date format.', 400, 'INVALID_DATE');
    }

    const agency = await Agency.findById(data.agencyId).lean();
    if (!agency) {
      throw new AppError('Selected travel agency does not exist.', 404, 'AGENCY_NOT_FOUND');
    }

    const removedPaths = new Set(parseJsonArray(req.body.removedAttachmentPaths));
    const keptAttachments = (booking.attachments || []).filter(
      (att) => !removedPaths.has(att.relativePath)
    );
    const pathsToDelete = (booking.attachments || [])
      .filter((att) => removedPaths.has(att.relativePath))
      .map((att) => att.relativePath);

    if (keptAttachments.length + files.length > env.upload.maxAttachments) {
      throw new AppError(
        `Maximum ${env.upload.maxAttachments} PDF attachments are allowed per booking.`,
        400,
        'TOO_MANY_ATTACHMENTS'
      );
    }

    newlySaved = await validateAndSaveFiles(files, booking._id, req.user._id, {
      pnr: data.pnr,
      passengerName: data.passengerName,
    });

    booking.passengerName = data.passengerName;
    booking.airlineName = data.airlineName;
    booking.pnr = data.pnr;
    booking.alternativePnr = data.alternativePnr || '';
    booking.travelDate = travelDate;
    booking.bookingDate = bookingDate;
    booking.invoiceId = data.invoiceId;
    booking.platform = data.platform;
    booking.bookingType = data.bookingType;
    booking.bookedBy = data.bookedBy;
    booking.bookingAmount = data.bookingAmount;
    booking.agencyId = agency._id;
    booking.attachments = [...keptAttachments, ...newlySaved];

    await booking.save();

    if (pathsToDelete.length > 0) {
      try {
        await localStorageService.deleteLocalFiles(pathsToDelete);
      } catch {
        logger.warn('Failed to delete removed local files during booking edit', {
          bookingId: String(booking._id),
          count: pathsToDelete.length,
        });
      }
    }

    const populated = await Booking.findById(booking._id).populate('agencyId').lean();
    return res.json({ booking: populated });
  } catch (err) {
    if (newlySaved.length > 0) {
      try {
        await localStorageService.deleteLocalFiles(newlySaved.map((a) => a.relativePath));
      } catch {
        logger.error('Failed to rollback newly saved local files during edit error', {
          count: newlySaved.length,
        });
      }
    }
    return next(err);
  } finally {
    await cleanupTempFiles(files);
  }
}

export async function downloadAttachment(req, res, next) {
  try {
    const { id } = req.params;
    const { relativePath } = req.query;

    if (!relativePath) {
      throw new AppError('Attachment path is required.', 400, 'MISSING_FILE_PATH');
    }

    // Always validate path safety first before DB or filesystem access
    localStorageService.resolveSafeStoragePath(String(relativePath));

    const booking = await Booking.findOne({
      _id: id,
      deletionStatus: 'ACTIVE',
    })
      .select('attachments')
      .lean();

    if (!booking) {
      throw new AppError('Booking not found.', 404, 'NOT_FOUND');
    }

    const attachment = (booking.attachments || []).find(
      (a) => a.relativePath === relativePath
    );
    if (!attachment) {
      throw new AppError('Attachment not found on this booking.', 404, 'ATTACHMENT_NOT_FOUND');
    }

    const stream = await localStorageService.getFileReadStream(attachment.relativePath);
    const safeDownloadName = path
      .basename(attachment.originalName || 'ticket.pdf')
      .replace(/[^a-zA-Z0-9._-]/g, '_');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');

    stream.on('error', (streamErr) => {
      if (!res.headersSent) {
        next(streamErr);
      } else {
        res.destroy(streamErr);
      }
    });

    return stream.pipe(res);
  } catch (err) {
    return next(err);
  }
}

export async function downloadAllAttachmentsZip(req, res, next) {
  try {
    const booking = await Booking.findOne({
      _id: req.params.id,
      deletionStatus: 'ACTIVE',
    })
      .select('pnr attachments')
      .lean();

    if (!booking) {
      throw new AppError('Booking not found.', 404, 'NOT_FOUND');
    }

    if (!booking.attachments || booking.attachments.length === 0) {
      throw new AppError('No ticket PDFs attached to this booking.', 404, 'NO_ATTACHMENTS');
    }

    const safePnr = String(booking.pnr || 'booking').replace(/[^a-zA-Z0-9_-]/g, '_');
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="tickets-${safePnr}.zip"`);

    const archive = archiver('zip', { zlib: { level: 6 } });
    archive.on('error', (archiveErr) => {
      if (!res.headersSent) {
        next(archiveErr);
      } else {
        res.destroy(archiveErr);
      }
    });

    archive.pipe(res);

    const usedNames = new Set();
    for (const att of booking.attachments) {
      let entryName = att.originalName || 'ticket.pdf';
      if (usedNames.has(entryName)) {
        entryName = `${usedNames.size + 1}-${entryName}`;
      }
      usedNames.add(entryName);

      const stream = await localStorageService.getFileReadStream(att.relativePath);
      archive.append(stream, { name: entryName });
    }

    await archive.finalize();
  } catch (err) {
    return next(err);
  }
}

export async function deleteBooking(req, res, next) {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      throw new AppError('Booking not found.', 404, 'NOT_FOUND');
    }

    const paths = (booking.attachments || [])
      .map((a) => a.relativePath)
      .filter(Boolean);

    if (paths.length > 0) {
      await localStorageService.deleteLocalFiles(paths);
    }

    await Booking.deleteOne({ _id: booking._id });

    return res.json({ message: 'Booking and associated tickets permanently deleted.' });
  } catch (err) {
    return next(err);
  }
}
