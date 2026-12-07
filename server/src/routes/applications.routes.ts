import { Router } from 'express';
import { ApplicationsController } from '../controllers/applications.controller';
import { authenticateJwt } from '../middleware/auth';
import { enforceTenantIsolation } from '../middleware/tenantIsolation';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(authenticateJwt);
router.use(enforceTenantIsolation);

router.get('/', asyncHandler(ApplicationsController.listApplications));
router.get('/:id', asyncHandler(ApplicationsController.getApplicationById));
router.post('/generate', asyncHandler(ApplicationsController.generateApplication));
router.patch('/:id/package', asyncHandler(ApplicationsController.updateApplicationPackage));
router.post('/:id/submit', asyncHandler(ApplicationsController.submitApplication));
router.post('/:id/complete-handoff', asyncHandler(ApplicationsController.completeManualHandoff));
router.patch('/:id/status', asyncHandler(ApplicationsController.updateStatus));

export default router;
