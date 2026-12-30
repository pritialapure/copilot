import express from 'express';
import {
  evaluateAllEligibility,
  getDriveEligibility,
  getEligibilityOverview,
} from '../controllers/eligibilityController.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

router.use(asyncHandler(authMiddleware));

router.get('/', asyncHandler(getEligibilityOverview));
router.post('/evaluate', asyncHandler(evaluateAllEligibility));
router.get('/:driveId', asyncHandler(getDriveEligibility));

export default router;
