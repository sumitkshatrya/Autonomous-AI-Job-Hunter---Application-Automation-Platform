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
router.get('/resume-versions', asyncHandler(ProfileController.listResumeVersions));
router.get('/resume-versions/compare', asyncHandler(ProfileController.compareResumeVersions));
router.get('/resume-versions/:id/download', asyncHandler(ProfileController.downloadResumeVersion));
router.get('/resume-versions/:id/export', asyncHandler(ProfileController.downloadResumeVersion));
router.post('/resume-studio/analyze', asyncHandler(ProfileController.analyzeResumeStudio));
router.post('/resume-studio/tailor', asyncHandler(ProfileController.tailorResumeStudio));
router.get('/documents/history', asyncHandler(ProfileController.getDocumentHistory));

// AI Career Twin & Fact Verification routes
router.get('/career-twin', asyncHandler(ProfileController.getCareerTwin));
router.post('/career-twin/sync', asyncHandler(ProfileController.syncCareerTwin));
router.post('/career-twin/memory', asyncHandler(ProfileController.updateCareerMemory));
router.post('/facts', asyncHandler(ProfileController.addFact));
router.patch('/facts/:factId', asyncHandler(ProfileController.verifyOrEditFact));
router.get('/export', asyncHandler(ProfileController.exportAccountData));
router.delete('/account', asyncHandler(ProfileController.deleteAccount));

export default router;
