import express from 'express';
import {
  getInternships,
  getInternshipById,
  parsePlacementEmail,
  verifyDrive,
  syncInternships,
} from '../controllers/internshipController.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

router.use(asyncHandler(authMiddleware));

router.get('/', asyncHandler(getInternships));
router.post('/parse-email', asyncHandler(parsePlacementEmail));
router.post('/sync', asyncHandler(syncInternships));
router.get('/:id', asyncHandler(getInternshipById));
router.patch('/:id/verify', asyncHandler(verifyDrive));

export default router;
