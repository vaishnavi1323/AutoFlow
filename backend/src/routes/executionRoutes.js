import { Router } from 'express';
import {
  getExecutionAnalytics,
  getExecutionDetails,
  listAllExecutions,
  listDlqExecutions,
  replayExecution,
} from '../controllers/executionController.js';
import { diagnoseExecution } from '../controllers/aiController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { aiDiagnoseRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(requireAuth);

// Must be mounted before /:execId
router.get('/', listAllExecutions);
router.get('/analytics', getExecutionAnalytics);
router.get('/dlq', listDlqExecutions);
router.get('/:execId', getExecutionDetails);
router.post('/:execId/replay', replayExecution);
router.post('/:execId/diagnose', aiDiagnoseRateLimiter, diagnoseExecution);

export default router;
