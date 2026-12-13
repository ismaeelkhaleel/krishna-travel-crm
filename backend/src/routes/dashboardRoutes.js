import { Router } from 'express';
import { getDashboardStats, getStorageUsage } from '../controllers/dashboardController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/stats', getDashboardStats);
router.get('/storage-usage', getStorageUsage);

export default router;
