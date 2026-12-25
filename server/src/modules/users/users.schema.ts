import { z } from 'zod';

export const listUsersQuerySchema = z.object({
  role: z.enum(['admin', 'resident', 'security']).optional(),
  block: z.string().trim().max(20).optional(),
  search: z.string().trim().max(100).optional(),
});

export const createUserSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
    email: z.string().trim().email('Valid email is required').max(180),
    password: z.string().min(6, 'Password must be at least 6 characters').max(100),
    role: z.enum(['resident', 'security']),
    block: z.string().trim().max(20).optional().nullable(),
    flat_no: z.string().trim().max(20).optional().nullable(),
    phone: z
      .string()
      .trim()
      .regex(/^[+\d][\d\s-]{7,19}$/, 'Enter a valid phone number'),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'resident') {
      if (!data.block || data.block.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['block'],
          message: 'Block is required for residents',
        });
      }
      if (!data.flat_no || data.flat_no.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['flat_no'],
          message: 'Flat number is required for residents',
        });
      }
    }
  });

export const lookupResidentQuerySchema = z.object({
  block: z.string().trim().min(1, 'Block is required').max(20),
  flat_no: z.string().trim().min(1, 'Flat number is required').max(20),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type LookupResidentQuery = z.infer<typeof lookupResidentQuerySchema>;
