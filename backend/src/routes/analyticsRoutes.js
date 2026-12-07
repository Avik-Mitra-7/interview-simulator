import express from 'express';
import { getSkillRadarData, getAttemptHistory } from '../controllers/analyticsController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/radar', protect, getSkillRadarData);
router.get('/history', protect, getAttemptHistory);

export default router;