import { z } from 'zod';

export const agencySchema = z.object({
  agencyName: z.string().trim().min(2, 'Travel agency name is required.').max(150),
  agencyCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, 'Travel agency code must be at least 2 characters.')
    .max(30)
    .regex(/^[A-Z0-9_-]+$/, 'Agency code may only contain letters, numbers, hyphens, and underscores.'),
  mobileNumber: z
    .string()
    .trim()
    .min(7, 'Valid mobile number is required.')
    .max(20),
  email: z.string().trim().email('Invalid email address.').max(150).optional().or(z.literal('')),
  address: z.string().trim().max(500).optional().or(z.literal('')),
  gstNumber: z
    .string()
    .trim()
    .toUpperCase()
    .max(20)
    .optional()
    .or(z.literal('')),
});

export const updateAgencySchema = agencySchema.partial();
