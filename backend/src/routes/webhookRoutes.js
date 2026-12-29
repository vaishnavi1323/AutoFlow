import { Router } from 'express';
import { ingestWebhook } from '../controllers/webhookController.js';
import { ensureRawBody, webhookJsonParser } from '../middleware/rawBodyMiddleware.js';

const router = Router();

// Public endpoint authenticated via HMAC-SHA256 X-Webhook-Signature
router.post('/:workflowId', webhookJsonParser, ensureRawBody, ingestWebhook);

export default router;
