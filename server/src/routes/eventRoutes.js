import express from 'express';
import {
  createEvent,
  deleteEvent,
  listEvents,
  syncDriveEvents,
  updateEvent,
} from '../controllers/eventController.js';
import { authMiddleware } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = express.Router();

router.use(asyncHandler(authMiddleware));

router.get('/', asyncHandler(listEvents));
router.post('/', asyncHandler(createEvent));
router.post('/sync-drives', asyncHandler(syncDriveEvents));
router.patch('/:id', asyncHandler(updateEvent));
router.delete('/:id', asyncHandler(deleteEvent));

export default router;
