import { z } from 'zod';

export const preApproveVisitorSchema = z.object({
  name: z.string().trim().min(2, 'Visitor name is required').max(120),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s-]{7,19}$/, 'Enter a valid mobile number'),
  purpose: z.string().trim().min(2, 'Purpose of visit is required').max(200),
  expected_at: z.string().datetime({ offset: true }).or(
    z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
      message: 'Enter a valid expected date and time',
    })
  ),
});

export const walkInVisitorSchema = z.object({
  name: z.string().trim().min(2, 'Visitor name is required').max(120),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s-]{7,19}$/, 'Enter a valid mobile number'),
  purpose: z.string().trim().min(2, 'Purpose of visit is required').max(200),
  block: z.string().trim().min(1, 'Block is required').max(20),
  flat_no: z.string().trim().min(1, 'Flat number is required').max(20),
});

export const visitorApprovalSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
});

export const listVisitorsQuerySchema = z.object({
  flat: z.string().trim().max(20).optional(),
  block: z.string().trim().max(20).optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
    .optional(),
  status: z.enum(['pending', 'approved', 'rejected', 'checked_in', 'checked_out']).optional(),
  search: z.string().trim().max(100).optional(),
});

export type PreApproveVisitorInput = z.infer<typeof preApproveVisitorSchema>;
export type WalkInVisitorInput = z.infer<typeof walkInVisitorSchema>;
export type VisitorApprovalInput = z.infer<typeof visitorApprovalSchema>;
export type ListVisitorsQuery = z.infer<typeof listVisitorsQuerySchema>;
