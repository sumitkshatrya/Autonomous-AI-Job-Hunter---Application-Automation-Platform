import { Router } from 'express';
import { MatchingController } from '../controllers/matching.controller';
import { authenticateJwt } from '../middleware/auth';
import { enforceTenantIsolation } from '../middleware/tenantIsolation';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(authenticateJwt);
router.use(enforceTenantIsolation);

router.get('/recommendations', asyncHandler(MatchingController.getRecommendations));
router.post('/evaluate', asyncHandler(MatchingController.triggerMatching));
router.post('/dismiss/:jobId', asyncHandler(MatchingController.dismissMatch));

export default router;
