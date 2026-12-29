import mongoose from 'mongoose';
import { Workflow } from '../models/Workflow.js';
import { Execution } from '../models/Execution.js';
import { redisClient } from '../config/redis.js';
import { enqueueExecution } from '../queues/workflowQueue.js';
import { verifyHmacSignature } from '../utils/hmacValidator.js';
import { AppError } from '../middleware/errorHandler.js';

const IDEMPOTENCY_TTL_SECONDS = 86400; // 24 hours

export async function ingestWebhook(req, res, next) {
  let acquiredRedisKey = null;

  try {
    const { workflowId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(workflowId)) {
      throw new AppError('Invalid workflow ID', 400);
    }

    const workflow = await Workflow.findById(workflowId);
    if (!workflow) {
      throw new AppError('Workflow not found', 404);
    }

    if (!workflow.isEnabled) {
      return res.status(403).json({
        error: 'Workflow is disabled and cannot accept webhooks',
        details: [],
      });
    }

    if (workflow.trigger?.type !== 'WEBHOOK') {
      return res.status(400).json({
        error: 'This workflow is not configured with a WEBHOOK trigger',
        details: [],
      });
    }

    // Verify timing-safe HMAC-SHA256 signature against exact rawBody bytes
    const providedSignature = req.headers['x-webhook-signature'];
    const rawBody = req.rawBody || Buffer.alloc(0);

    if (!verifyHmacSignature(rawBody, workflow.webhookSecret, providedSignature)) {
      return res.status(401).json({
        error: 'Invalid or missing X-Webhook-Signature header',
        details: [],
      });
    }

    const idempotencyKeyRaw = req.headers['idempotency-key'];
    const idempotencyKey =
      typeof idempotencyKeyRaw === 'string' && idempotencyKeyRaw.trim()
        ? idempotencyKeyRaw.trim().slice(0, 200)
        : null;

    // Pre-allocate Execution ObjectId so Redis lock can atomically bind it
    const executionId = new mongoose.Types.ObjectId();

    if (idempotencyKey) {
      const redisKey = `idempotency:${workflow._id}:${idempotencyKey}`;
      const locked = await redisClient.set(
        redisKey,
        String(executionId),
        'EX',
        IDEMPOTENCY_TTL_SECONDS,
        'NX'
      );

      if (locked !== 'OK') {
        const existingExecutionId = await redisClient.get(redisKey);
        return res.status(200).json({
          duplicate: true,
          executionId: existingExecutionId,
          message: 'Duplicate webhook ignored via Idempotency-Key',
        });
      }
      acquiredRedisKey = redisKey;
    }

    const execution = await Execution.create({
      _id: executionId,
      workflowId: workflow._id,
      userId: workflow.userId,
      triggerType: 'WEBHOOK',
      idempotencyKey,
      triggerPayload: req.body && typeof req.body === 'object' ? req.body : {},
      status: 'QUEUED',
      currentStep: 0,
      attempts: 0,
      maxAttempts: 3,
    });

    await enqueueExecution(execution._id);

    return res.status(202).json({
      executionId: execution._id,
      workflowId: workflow._id,
      status: execution.status,
      idempotencyKey,
      duplicate: false,
    });
  } catch (err) {
    // Release lock on unexpected failure before enqueueing succeeded
    if (acquiredRedisKey) {
      await redisClient.del(acquiredRedisKey).catch(() => {});
    }
    return next(err);
  }
}
