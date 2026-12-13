import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username or email is required.').max(150),
  password: z.string().min(1, 'Password is required.').max(200),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(100),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters.')
    .max(50)
    .regex(/^[a-z0-9._-]+$/, 'Username may only contain letters, numbers, dots, underscores, and hyphens.'),
  email: z.string().trim().email('Invalid email address.').max(150).optional().or(z.literal('')),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128),
  role: z.enum(['ADMIN', 'EMPLOYEE']).default('EMPLOYEE'),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email('Invalid email address.').max(150).optional().or(z.literal('')),
  role: z.enum(['ADMIN', 'EMPLOYEE']).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});
