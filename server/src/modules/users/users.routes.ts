import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { createUser, listUsers, lookupResident } from './users.controller';
import {
  createUserSchema,
  listUsersQuerySchema,
  lookupResidentQuerySchema,
} from './users.schema';

const router = Router();

router.use(authenticate);

router.get('/lookup', authorize('security', 'admin'), validate(lookupResidentQuerySchema, 'query'), lookupResident);
router.get('/', authorize('admin'), validate(listUsersQuerySchema, 'query'), listUsers);
router.post('/', authorize('admin'), validate(createUserSchema), createUser);

export default router;
