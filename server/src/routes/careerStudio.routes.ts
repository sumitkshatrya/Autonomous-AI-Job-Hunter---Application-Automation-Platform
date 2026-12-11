import { Router } from 'express';
import { CareerStudioController } from '../controllers/careerStudio.controller';
import { authenticateJwt } from '../middleware/auth';
import { enforceTenantIsolation } from '../middleware/tenantIsolation';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(authenticateJwt);
router.use(enforceTenantIsolation);

router.get('/interviews', asyncHandler(CareerStudioController.listInterviewSessions));
router.post('/interviews/start', asyncHandler(CareerStudioController.startInterview));
router.post('/interviews/:sessionId/answer', asyncHandler(CareerStudioController.submitInterviewAnswer));

router.get('/growth', asyncHandler(CareerStudioController.getCareerGrowth));
router.post('/growth/analyze', asyncHandler(CareerStudioController.analyzeCareerGrowth));

router.post('/follow-up-draft', asyncHandler(CareerStudioController.createFollowUpDraft));

export default router;
