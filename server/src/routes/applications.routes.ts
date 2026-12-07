import { Router } from 'express';
import { ApplicationsController } from '../controllers/applications.controller';
import { authenticateJwt } from '../middleware/auth';
import { enforceTenantIsolation } from '../middleware/tenantIsolation';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(authenticateJwt);
router.use(enforceTenantIsolation);

router.get('/', asyncHandler(ApplicationsController.listApplications));
router.get('/handoff-queue', asyncHandler(ApplicationsController.getHandoffQueue));
router.get('/extension/autofill-profile', asyncHandler(ApplicationsController.getExtensionAutofillProfile));
router.post('/extension/sync', asyncHandler(ApplicationsController.syncExtensionSubmission));
router.get('/:id', asyncHandler(ApplicationsController.getApplicationById));
router.post('/generate', asyncHandler(ApplicationsController.generateApplication));
router.post('/:id/eligibility-check', asyncHandler(ApplicationsController.checkEligibilityAndPreview));
router.patch('/:id/package', asyncHandler(ApplicationsController.updateApplicationPackage));
router.post('/:id/submit', asyncHandler(ApplicationsController.submitApplication));
router.post('/:id/complete-handoff', asyncHandler(ApplicationsController.completeManualHandoff));
router.patch('/:id/status', asyncHandler(ApplicationsController.updateStatus));

export default router;
