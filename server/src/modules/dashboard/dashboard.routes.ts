import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth';
import { getDashboardSummary } from './dashboard.controller';

const router = Router();

router.get('/summary', authenticate, authorize('admin', 'resident', 'security'), getDashboardSummary);

export default router;
