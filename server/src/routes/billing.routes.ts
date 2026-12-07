import { Router } from 'express';
import { BillingController } from '../controllers/billing.controller';
import { authenticateJwt } from '../middleware/auth';
import { enforceTenantIsolation } from '../middleware/tenantIsolation';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get('/plans', asyncHandler(BillingController.listPlans));
router.post('/webhook/razorpay', asyncHandler(BillingController.handleRazorpayWebhook));

router.use(authenticateJwt);
router.use(enforceTenantIsolation);

router.get('/summary', asyncHandler(BillingController.getSummary));
router.post('/checkout', asyncHandler(BillingController.checkout));

export default router;
