import { z } from 'zod';

export const announcementCategoryEnum = z.enum(['General', 'Maintenance', 'Events', 'Emergency']);
export const announcementStatusEnum = z.enum(['Draft', 'Published']);

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(180),
  body: z.string().trim().min(10, 'Announcement body must be at least 10 characters').max(5000),
  category: announcementCategoryEnum.default('General'),
  target_block: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .transform((v) => v.toUpperCase())
    .default('ALL'),
  status: announcementStatusEnum.default('Draft'),
});

export const updateAnnouncementSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(180).optional(),
  body: z
    .string()
    .trim()
    .min(10, 'Announcement body must be at least 10 characters')
    .max(5000)
    .optional(),
  category: announcementCategoryEnum.optional(),
  target_block: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .transform((v) => v.toUpperCase())
    .optional(),
  status: announcementStatusEnum.optional(),
  remove_attachment: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => v === true || v === 'true')
    .optional(),
});

export const listAnnouncementsQuerySchema = z.object({
  category: announcementCategoryEnum.optional(),
  status: announcementStatusEnum.optional(),
  search: z.string().trim().max(100).optional(),
});

export type CreateAnnouncementInput = z.infer<typeof createAnnouncementSchema>;
export type UpdateAnnouncementInput = z.infer<typeof updateAnnouncementSchema>;
export type ListAnnouncementsQuery = z.infer<typeof listAnnouncementsQuerySchema>;
