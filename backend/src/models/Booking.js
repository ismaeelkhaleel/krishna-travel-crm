import mongoose from 'mongoose';

export const PLATFORMS = ['EaseMyTrip', 'Airline Direct', 'Other B2B Portal', 'Other'];
export const BOOKING_TYPES = ['B2B', 'B2C'];

const attachmentSchema = new mongoose.Schema(
  {
    relativePath: {
      type: String,
      required: true,
      trim: true,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    mimeType: {
      type: String,
      required: true,
      default: 'application/pdf',
    },
    size: {
      type: Number,
      required: true,
      min: 1,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { _id: true }
);

const bookingSchema = new mongoose.Schema(
  {
    passengerName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 150,
    },
    airlineName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    pnr: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 30,
    },
    alternativePnr: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 200,
      default: '',
    },
    travelDate: {
      type: Date,
      required: true,
    },
    bookingDate: {
      type: Date,
      required: true,
    },
    invoiceId: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 60,
    },
    platform: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    bookingType: {
      type: String,
      enum: BOOKING_TYPES,
      required: true,
    },
    bookedBy: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    bookedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    bookingAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    agencyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Agency',
      required: true,
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    deletionStatus: {
      type: String,
      enum: ['ACTIVE', 'PENDING_DELETION'],
      default: 'ACTIVE',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Non-unique indexes for fast search & retention queries (PNR/invoiceId are NOT globally unique)
bookingSchema.index({ pnr: 1 });
bookingSchema.index({ alternativePnr: 1 });
bookingSchema.index({ invoiceId: 1 });
bookingSchema.index({ agencyId: 1 });
bookingSchema.index({ travelDate: 1, deletionStatus: 1 });
bookingSchema.index({ bookingType: 1, deletionStatus: 1 });
bookingSchema.index({ deletionStatus: 1, createdAt: -1 });

export const Booking = mongoose.model('Booking', bookingSchema);
