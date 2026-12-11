import { z } from 'zod';

import { paginationSchema, searchTermSchema } from './common.js';
import { emailSchema, nameSchema, roleSchema } from './auth.js';

export const createUserSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: z.string().min(10).max(128),
  role: roleSchema,
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

/**
 * Reuses the login email schema so an address set here is normalised exactly the
 * way it is on sign-in. Without that, an Admin could store "Staff@Example.com"
 * and the CHECK constraint would reject the write at the database level.
 */
export const updateUserSchema = z
  .object({
    name: nameSchema.optional(),
    email: emailSchema.optional(),
    role: roleSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });

export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const listUsersQuerySchema = paginationSchema.extend({
  search: searchTermSchema,
  role: roleSchema.optional(),
  status: z.enum(['all', 'active', 'inactive']).default('active'),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
