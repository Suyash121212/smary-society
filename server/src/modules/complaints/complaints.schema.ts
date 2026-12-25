import { z } from 'zod';

export const complaintCategoryEnum = z.enum([
  'Plumbing',
  'Electrical',
  'Security',
  'Housekeeping',
  'Maintenance',
]);

export const complaintPriorityEnum = z.enum(['Low', 'Medium', 'High']);

export const complaintStatusEnum = z.enum([
  'Open',
  'Assigned',
  'In Progress',
  'Resolved',
  'Closed',
]);

export const createComplaintSchema = z.object({
  category: complaintCategoryEnum,
  priority: complaintPriorityEnum.default('Medium'),
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
  description: z.string().trim().min(10, 'Please provide at least 10 characters of detail').max(2000),
});

export const listComplaintsQuerySchema = z.object({
  category: complaintCategoryEnum.optional(),
  status: complaintStatusEnum.optional(),
  priority: complaintPriorityEnum.optional(),
  search: z.string().trim().max(100).optional(),
});

export const updateComplaintSchema = z
  .object({
    assigned_to: z.string().trim().max(120).nullable().optional(),
    status: complaintStatusEnum.optional(),
    priority: complaintPriorityEnum.optional(),
    resolution_comment: z.string().trim().max(2000).nullable().optional(),
  })
  .refine(
    (data) =>
      data.assigned_to !== undefined ||
      data.status !== undefined ||
      data.priority !== undefined ||
      data.resolution_comment !== undefined,
    { message: 'Provide at least one field to update' }
  );

export const createCommentSchema = z.object({
  comment: z.string().trim().min(1, 'Comment cannot be empty').max(1500),
});

export type CreateComplaintInput = z.infer<typeof createComplaintSchema>;
export type ListComplaintsQuery = z.infer<typeof listComplaintsQuerySchema>;
export type UpdateComplaintInput = z.infer<typeof updateComplaintSchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
