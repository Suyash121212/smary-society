import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth';
import { uploadComplaintImage } from '../../middleware/upload';
import { validate } from '../../middleware/validate';
import {
  addComplaintComment,
  createComplaint,
  getComplaintById,
  listComplaints,
  updateComplaint,
} from './complaints.controller';
import {
  createCommentSchema,
  createComplaintSchema,
  listComplaintsQuerySchema,
  updateComplaintSchema,
} from './complaints.schema';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize('resident'),
  uploadComplaintImage.single('image'),
  validate(createComplaintSchema),
  createComplaint
);

router.get(
  '/',
  authorize('resident', 'admin'),
  validate(listComplaintsQuerySchema, 'query'),
  listComplaints
);

router.get('/:id', authorize('resident', 'admin'), getComplaintById);

router.patch(
  '/:id',
  authorize('admin'),
  validate(updateComplaintSchema),
  updateComplaint
);

router.post(
  '/:id/comments',
  authorize('resident', 'admin'),
  validate(createCommentSchema),
  addComplaintComment
);

export default router;
