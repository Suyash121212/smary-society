import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth';
import { uploadAnnouncementAttachment } from '../../middleware/upload';
import { validate } from '../../middleware/validate';
import {
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncements,
  markAnnouncementRead,
  updateAnnouncement,
} from './announcements.controller';
import {
  createAnnouncementSchema,
  listAnnouncementsQuerySchema,
  updateAnnouncementSchema,
} from './announcements.schema';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize('admin', 'resident', 'security'),
  validate(listAnnouncementsQuerySchema, 'query'),
  listAnnouncements
);

router.post(
  '/',
  authorize('admin'),
  uploadAnnouncementAttachment.single('attachment'),
  validate(createAnnouncementSchema),
  createAnnouncement
);

router.put(
  '/:id',
  authorize('admin'),
  uploadAnnouncementAttachment.single('attachment'),
  validate(updateAnnouncementSchema),
  updateAnnouncement
);

router.delete('/:id', authorize('admin'), deleteAnnouncement);

router.post('/:id/read', authorize('resident'), markAnnouncementRead);

export default router;
