import { Router } from 'express';
import { EmailController } from '../controllers/email.controller';
import { authenticateJwt } from '../middleware/auth';
import { enforceTenantIsolation } from '../middleware/tenantIsolation';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(authenticateJwt);
router.use(enforceTenantIsolation);

router.get('/accounts', asyncHandler(EmailController.getAccounts));
router.post('/connect-smtp', asyncHandler(EmailController.connectSmtp));
router.post('/sync', asyncHandler(EmailController.syncInbox));
router.get('/feed', asyncHandler(EmailController.getEmailFeed));
router.post('/classify-preview', asyncHandler(EmailController.classifyPreview));
router.post('/reply-draft', asyncHandler(EmailController.generateReplyDraft));
router.post('/test-notification', asyncHandler(EmailController.sendTestNotification));

export default router;
