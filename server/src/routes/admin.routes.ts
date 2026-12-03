import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { authenticateJwt, requireRole } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(authenticateJwt);
router.use(requireRole(['admin']));

router.get('/overview', asyncHandler(AdminController.getSystemOverview));
router.get('/audit-logs', asyncHandler(AdminController.listAuditLogs));
router.get('/users', asyncHandler(AdminController.listUsers));

export default router;
