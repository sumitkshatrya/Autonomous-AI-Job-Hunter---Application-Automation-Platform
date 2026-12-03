import { Router } from 'express';
import { JobsController } from '../controllers/jobs.controller';
import { authenticateJwt } from '../middleware/auth';
import { enforceTenantIsolation } from '../middleware/tenantIsolation';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/autopilot/status', authenticateJwt, enforceTenantIsolation, asyncHandler(JobsController.getAutopilotStatus));
router.post('/autopilot/trigger', authenticateJwt, enforceTenantIsolation, asyncHandler(JobsController.triggerAutopilotCycle));
router.post('/autopilot/toggle', authenticateJwt, enforceTenantIsolation, asyncHandler(JobsController.toggleAutopilot));
router.post('/autopilot/stop-all', authenticateJwt, enforceTenantIsolation, asyncHandler(JobsController.stopAllTasks));

router.get('/', authenticateJwt, asyncHandler(JobsController.listJobs));
router.get('/:id', authenticateJwt, asyncHandler(JobsController.getJobById));
router.post('/discover', authenticateJwt, asyncHandler(JobsController.triggerDiscovery));
router.post('/:id/verify', authenticateJwt, asyncHandler(JobsController.verifyJob));

export default router;
