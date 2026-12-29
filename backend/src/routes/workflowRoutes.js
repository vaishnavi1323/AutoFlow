import { Router } from 'express';
import {
  createWorkflow,
  deleteWorkflow,
  getWorkflow,
  listWorkflows,
  patchWorkflowStep,
  rotateWebhookSecret,
  toggleWorkflow,
  updateWorkflow,
} from '../controllers/workflowController.js';
import { listWorkflowExecutions } from '../controllers/executionController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);

router.route('/').post(createWorkflow).get(listWorkflows);
router.route('/:id').get(getWorkflow).put(updateWorkflow).delete(deleteWorkflow);
router.patch('/:id/toggle', toggleWorkflow);
router.patch('/:id/patch-step', patchWorkflowStep);
router.post('/:id/rotate-secret', rotateWebhookSecret);
router.get('/:id/executions', listWorkflowExecutions);

export default router;
