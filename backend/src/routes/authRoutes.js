import express from 'express';
import { registerCandidate, loginCandidate, getProfile } from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/register', registerCandidate);
router.post('/login', loginCandidate);
router.get('/me', protect, getProfile);

export default router;