import { Router } from 'express';
import { generateWorkflow, getAiStatus } from '../controllers/aiController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { aiGenerateRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(requireAuth);

router.get('/status', getAiStatus);
router.post('/generate-workflow', aiGenerateRateLimiter, generateWorkflow);

export default router;
