import express from 'express';
import { getDashboardSummary } from '../controllers/dashboardController.js';
import { authMiddleware } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = express.Router();

router.use(asyncHandler(authMiddleware));
router.get('/summary', asyncHandler(getDashboardSummary));

export default router;
