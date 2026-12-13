import { Agency } from '../models/Agency.js';
import { AppError } from '../middleware/errorHandler.js';

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listAgencies(req, res, next) {
  try {
    const q = (req.query.q || '').trim();
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (q) {
      const regex = new RegExp(escapeRegex(q), 'i');
      filter.$or = [
        { agencyName: regex },
        { agencyCode: regex },
        { mobileNumber: regex },
      ];
    }

    const [agencies, total] = await Promise.all([
      Agency.find(filter).sort({ agencyName: 1 }).skip(skip).limit(limit).lean(),
      Agency.countDocuments(filter),
    ]);

    return res.json({
      agencies,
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

export async function searchAgenciesAutocomplete(req, res, next) {
  try {
    const q = (req.query.q || '').trim();
    const filter = {};

    if (q) {
      const regex = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ agencyName: regex }, { agencyCode: regex }];
    }

    const agencies = await Agency.find(filter)
      .sort({ agencyName: 1 })
      .limit(20)
      .lean();

    return res.json({ agencies });
  } catch (err) {
    return next(err);
  }
}

export async function getAgencyById(req, res, next) {
  try {
    const agency = await Agency.findById(req.params.id).lean();
    if (!agency) {
      throw new AppError('Travel agency not found.', 404, 'NOT_FOUND');
    }
    return res.json({ agency });
  } catch (err) {
    return next(err);
  }
}

export async function createAgency(req, res, next) {
  try {
    const { agencyName, agencyCode, mobileNumber, email, address, gstNumber } = req.body;
    const normalizedCode = agencyCode.trim().toUpperCase();

    const duplicate = await Agency.findOne({ agencyCode: normalizedCode }).lean();
    if (duplicate) {
      throw new AppError(
        `Travel agency with code "${normalizedCode}" already exists (${duplicate.agencyName}).`,
        409,
        'DUPLICATE_AGENCY_CODE'
      );
    }

    const agency = await Agency.create({
      agencyName: agencyName.trim(),
      agencyCode: normalizedCode,
      mobileNumber: mobileNumber.trim(),
      email: email ? email.trim().toLowerCase() : '',
      address: address ? address.trim() : '',
      gstNumber: gstNumber ? gstNumber.trim().toUpperCase() : '',
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    return res.status(201).json({ agency });
  } catch (err) {
    return next(err);
  }
}

export async function updateAgency(req, res, next) {
  try {
    const agency = await Agency.findById(req.params.id);
    if (!agency) {
      throw new AppError('Travel agency not found.', 404, 'NOT_FOUND');
    }

    const { agencyName, agencyCode, mobileNumber, email, address, gstNumber } = req.body;

    if (agencyCode !== undefined) {
      const normalizedCode = agencyCode.trim().toUpperCase();
      if (normalizedCode !== agency.agencyCode) {
        const duplicate = await Agency.findOne({
          agencyCode: normalizedCode,
          _id: { $ne: agency._id },
        }).lean();
        if (duplicate) {
          throw new AppError(
            `Travel agency with code "${normalizedCode}" already exists.`,
            409,
            'DUPLICATE_AGENCY_CODE'
          );
        }
        agency.agencyCode = normalizedCode;
      }
    }

    if (agencyName !== undefined) agency.agencyName = agencyName.trim();
    if (mobileNumber !== undefined) agency.mobileNumber = mobileNumber.trim();
    if (email !== undefined) agency.email = email ? email.trim().toLowerCase() : '';
    if (address !== undefined) agency.address = address ? address.trim() : '';
    if (gstNumber !== undefined) agency.gstNumber = gstNumber ? gstNumber.trim().toUpperCase() : '';
    agency.updatedBy = req.user._id;

    await agency.save();

    return res.json({ agency });
  } catch (err) {
    return next(err);
  }
}
