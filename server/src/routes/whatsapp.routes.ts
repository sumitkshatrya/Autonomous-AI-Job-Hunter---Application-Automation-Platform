import { Router } from 'express';
import { WhatsAppController } from '../controllers/whatsapp.controller';
import { authenticateJwt } from '../middleware/auth';
import { enforceTenantIsolation } from '../middleware/tenantIsolation';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/webhook', asyncHandler(WhatsAppController.verifyWebhook));
router.post('/webhook', asyncHandler(WhatsAppController.handleWebhook));

router.use(authenticateJwt);
router.use(enforceTenantIsolation);

router.get('/account', asyncHandler(WhatsAppController.getAccount));
router.post('/configure', asyncHandler(WhatsAppController.configureAccount));
router.post('/send-test', asyncHandler(WhatsAppController.sendTestNotification));

export default router;
