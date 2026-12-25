import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import {
  checkInVisitor,
  checkOutVisitor,
  listVisitors,
  preApproveVisitor,
  registerWalkIn,
  updateVisitorApproval,
} from './visitors.controller';
import {
  listVisitorsQuerySchema,
  preApproveVisitorSchema,
  visitorApprovalSchema,
  walkInVisitorSchema,
} from './visitors.schema';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize('admin', 'resident', 'security'),
  validate(listVisitorsQuerySchema, 'query'),
  listVisitors
);

router.post(
  '/pre-approve',
  authorize('resident'),
  validate(preApproveVisitorSchema),
  preApproveVisitor
);

router.post(
  '/walk-in',
  authorize('security'),
  validate(walkInVisitorSchema),
  registerWalkIn
);

router.patch(
  '/:id/approval',
  authorize('resident'),
  validate(visitorApprovalSchema),
  updateVisitorApproval
);

router.patch(
  '/:id/check-in',
  authorize('security'),
  checkInVisitor
);

router.patch(
  '/:id/check-out',
  authorize('security'),
  checkOutVisitor
);

export default router;
