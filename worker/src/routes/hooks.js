import { Hono } from 'hono';
import { generateId, verifyWebhookSignature } from '../utils/crypto.js';
import { serializeWorkflow } from '../utils/serializers.js';

const MAX_WEBHOOK_BYTES = 256 * 1024; // 256 KB raw body cap
const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

const hookRoutes = new Hono();

hookRoutes.post('/:workflowId', async (c) => {
  const workflowId = c.req.param('workflowId');
  const rawBuffer = await c.req.arrayBuffer();

  if (rawBuffer.byteLength > MAX_WEBHOOK_BYTES) {
    return c.json({ error: 'Webhook payload exceeds 256KB limit' }, 413);
  }

  const db = c.env.DB;
  const wfRow = await db.prepare('SELECT * FROM workflows WHERE id = ?').bind(workflowId).first();
  if (!wfRow) {
    return c.json({ error: 'Workflow not found' }, 404);
  }

  const wf = serializeWorkflow(wfRow);
  if (!wf.isEnabled) {
    return c.json({ error: 'Workflow is currently disabled' }, 409);
  }
  if (wf.trigger?.type !== 'WEBHOOK') {
    return c.json({ error: 'Workflow does not accept webhook triggers' }, 400);
  }

  const signature = c.req.header('X-Webhook-Signature') || c.req.header('x-webhook-signature') || '';
  const valid = await verifyWebhookSignature(new Uint8Array(rawBuffer), wf.webhookSecret, signature);
  if (!valid) {
    return c.json({ error: 'Invalid webhook signature' }, 401);
  }

  const rawText = new TextDecoder().decode(rawBuffer);
  let payload = {};
  if (rawText.trim()) {
    try {
      payload = JSON.parse(rawText);
    } catch {
      return c.json({ error: 'Invalid JSON payload' }, 400);
    }
  }

  const idempotencyKey =
    (c.req.header('Idempotency-Key') || c.req.header('X-Idempotency-Key') || '').trim() || null;

  if (idempotencyKey) {
    const compositeKey = `${workflowId}:${idempotencyKey}`;
    const nowMs = Date.now();
    const existingLock = await db
      .prepare('SELECT execution_id, expires_at FROM idempotency_keys WHERE key = ?')
      .bind(compositeKey)
      .first();

    if (existingLock && Number(existingLock.expires_at) > nowMs) {
      return c.json(
        {
          accepted: true,
          duplicate: true,
          executionId: existingLock.execution_id,
          message: 'Duplicate request ignored (idempotency key already processed).',
        },
        200
      );
    }

    const executionId = generateId();
    const nowIso = new Date().toISOString();
    try {
      await db.batch([
        db
          .prepare('DELETE FROM idempotency_keys WHERE key = ? AND expires_at <= ?')
          .bind(compositeKey, nowMs),
        db
          .prepare('INSERT INTO idempotency_keys (key, execution_id, expires_at) VALUES (?, ?, ?)')
          .bind(compositeKey, executionId, nowMs + IDEMPOTENCY_TTL_MS),
        db
          .prepare(
            `INSERT INTO executions
             (id, workflow_id, user_id, trigger_type, trigger_payload_json, idempotency_key, status, current_step, attempts, max_attempts, created_at, updated_at)
             VALUES (?, ?, ?, 'WEBHOOK', ?, ?, 'QUEUED', 0, 0, 3, ?, ?)`
          )
          .bind(executionId, workflowId, wf.userId, JSON.stringify(payload), idempotencyKey, nowIso, nowIso),
      ]);
    } catch {
      return c.json(
        {
          accepted: true,
          duplicate: true,
          message: 'Duplicate request ignored (concurrent idempotency key).',
        },
        200
      );
    }

    await c.env.JOB_QUEUE.send({ executionId });
    return c.json({ accepted: true, executionId, status: 'QUEUED' }, 202);
  }

  const executionId = generateId();
  const nowIso = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO executions
       (id, workflow_id, user_id, trigger_type, trigger_payload_json, status, current_step, attempts, max_attempts, created_at, updated_at)
       VALUES (?, ?, ?, 'WEBHOOK', ?, 'QUEUED', 0, 0, 3, ?, ?)`
    )
    .bind(executionId, workflowId, wf.userId, JSON.stringify(payload), nowIso, nowIso)
    .run();

  await c.env.JOB_QUEUE.send({ executionId });
  return c.json({ accepted: true, executionId, status: 'QUEUED' }, 202);
});

export default hookRoutes;
