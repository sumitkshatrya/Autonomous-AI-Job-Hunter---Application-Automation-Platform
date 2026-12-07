import { Router } from 'express';
import { AgentsController } from '../controllers/agents.controller';
import { authenticateJwt } from '../middleware/auth';
import { enforceTenantIsolation } from '../middleware/tenantIsolation';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(authenticateJwt);
router.use(enforceTenantIsolation);

router.get('/registry', asyncHandler(AgentsController.getRegistry));
router.get('/executions', asyncHandler(AgentsController.listExecutions));
router.post('/execute', asyncHandler(AgentsController.executeAgent));
router.post('/executions/:executionId/approve', asyncHandler(AgentsController.approveExecution));

export default router;
