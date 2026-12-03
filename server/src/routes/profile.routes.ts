import { Router } from 'express';
import multer from 'multer';
import { ProfileController } from '../controllers/profile.controller';
import { authenticateJwt } from '../middleware/auth';
import { enforceTenantIsolation } from '../middleware/tenantIsolation';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (
      file.mimetype === 'application/pdf' ||
      file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      file.mimetype === 'application/msword'
    ) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and DOCX files are allowed'));
    }
  },
});

router.use(authenticateJwt);
router.use(enforceTenantIsolation);

router.get('/', asyncHandler(ProfileController.getProfile));
router.post('/', asyncHandler(ProfileController.upsertProfile));
router.post('/onboarding', asyncHandler(ProfileController.upsertProfile));
router.post('/upload-resume', upload.single('resume'), asyncHandler(ProfileController.uploadResume));
router.get('/resumes', asyncHandler(ProfileController.listResumes));
router.get('/resume-versions/:id/download', asyncHandler(ProfileController.downloadResumeVersion));

export default router;
