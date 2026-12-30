import express from 'express';
import { ingestInternships, listIngestedInternships } from '../controllers/ingestController.js';
import { ingestAuth } from '../middleware/ingestAuth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = express.Router();

// Shared-secret protected, NOT JWT-protected: your automation workflow calls
// this directly, it isn't a logged-in browser session.
router.use(asyncHandler(ingestAuth));

// POST body: a single drive/internship object, an array, or { internships: [...] } / { drives: [...] }
router.post('/internships', asyncHandler(ingestInternships));
router.post('/drives', asyncHandler(ingestInternships));

// Convenience GET so you can sanity-check what's landed from the workflow so far.
router.get('/internships', asyncHandler(listIngestedInternships));
router.get('/drives', asyncHandler(listIngestedInternships));

export default router;
