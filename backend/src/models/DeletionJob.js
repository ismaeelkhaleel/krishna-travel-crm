import mongoose from 'mongoose';

/**
 * Operational deletion log & retry queue.
 * Intentionally stores NO passenger PII (no names, PNRs, invoice IDs, phone numbers, or file contents).
 */
const deletionJobSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      unique: true,
    },
    travelDateSnapshot: {
      type: Date,
      required: true,
    },
    attachmentPaths: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
      default: 'PENDING',
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastAttemptAt: {
      type: Date,
      default: null,
    },
    nextRetryAt: {
      type: Date,
      default: Date.now,
    },
    errorCategory: {
      type: String,
      default: '',
      maxlength: 100,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

deletionJobSchema.index({ status: 1, nextRetryAt: 1 });
deletionJobSchema.index({ completedAt: 1 });

export const DeletionJob = mongoose.model('DeletionJob', deletionJobSchema);
