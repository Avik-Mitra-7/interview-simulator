import express from 'express';
import { startSession, submitEvaluation, completeSession } from '../controllers/interviewController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/start', protect, startSession);
router.post('/evaluate', protect, submitEvaluation);
router.post('/:sessionId/complete', protect, completeSession);

export default router;