import { Router } from 'express';
import multer from 'multer';
import {
  approveApplicationMaterial,
  generateApplicationMaterial,
  getApplicationMaterialPdf,
  listApplicationMaterials,
  parseJdPdf,
  updateApplicationMaterial,
} from '../controllers/applicationMaterialController.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new Error('Only PDF files are allowed'));
  },
});

export const applicationMaterialRoutes = Router();

applicationMaterialRoutes.use(requireAuth);
applicationMaterialRoutes.get('/', listApplicationMaterials);
applicationMaterialRoutes.post('/generate', generateApplicationMaterial);
applicationMaterialRoutes.post('/approve', approveApplicationMaterial);
applicationMaterialRoutes.post('/parse-jd-pdf', upload.single('jd'), asyncHandler(parseJdPdf));
applicationMaterialRoutes.patch('/:id', updateApplicationMaterial);
applicationMaterialRoutes.get('/:id/pdf', getApplicationMaterialPdf);
