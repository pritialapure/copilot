import express from 'express';
import { getProfilePacket, prepareAssistant } from '../controllers/assistantController.js';
import { authMiddleware } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = express.Router();

router.use(asyncHandler(authMiddleware));

router.get('/profile-packet', asyncHandler(getProfilePacket));
router.post('/prepare', asyncHandler(prepareAssistant));

export default router;
