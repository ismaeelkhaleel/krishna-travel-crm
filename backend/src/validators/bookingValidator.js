import { z } from 'zod';
import { BOOKING_TYPES } from '../models/Booking.js';

function normalizeAlternativePnrs(val) {
  if (!val) return '';
  return String(val)
    .split(',')
    .map((part) => part.trim().toUpperCase())
    .filter(Boolean)
    .join(', ');
}

export const bookingPayloadSchema = z.object({
  passengerName: z.string().trim().min(2, 'Passenger name is required.').max(150),
  airlineName: z.string().trim().min(2, 'Airline name is required.').max(100),
  pnr: z.string().trim().toUpperCase().min(2, 'PNR is required.').max(30),
  alternativePnr: z
    .string()
    .trim()
    .max(200, 'Alternative PNRs cannot exceed 200 characters.')
    .optional()
    .or(z.literal(''))
    .transform(normalizeAlternativePnrs),
  travelDate: z.string().trim().min(1, 'Travel date is required.'),
  bookingDate: z.string().trim().min(1, 'Booking date is required.'),
  invoiceId: z.string().trim().toUpperCase().min(1, 'Bill Number / Invoice ID is required.').max(60),
  platform: z.string().trim().min(1, 'Platform is required.').max(100),
  bookingType: z.enum(BOOKING_TYPES, { errorMap: () => ({ message: 'Booking type must be B2B or B2C.' }) }),
  bookedBy: z.string().trim().min(2, 'Booked By employee name is required.').max(100),
  bookingAmount: z.coerce
    .number({ invalid_type_error: 'Booking amount must be a valid number.' })
    .min(0, 'Booking amount cannot be negative.'),
  agencyId: z.string().trim().min(1, 'Please select or register a travel agency.'),
});
