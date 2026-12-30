import { Hono } from 'hono';
import { cors } from 'hono/cors';
import authRoutes from './routes/auth.js';
import workflowRoutes from './routes/workflows.js';
import hookRoutes from './routes/hooks.js';
import executionRoutes from './routes/executions.js';
import aiRoutes from './routes/ai.js';
import { processExecutionMessage } from './services/executionEngine.js';
import { cronMatchesDate } from './utils/cronMatch.js';
import { generateId } from './utils/crypto.js';
import { serializeWorkflow } from './utils/serializers.js';

const app = new Hono();

const normalizeOrigin = (url) => String(url || '').trim().replace(/\/+$/, '');

app.use(
  '*',
  cors({
    origin: (origin, c) => {
      if (!origin) return '*';
      const allowed = String(c.env.CLIENT_URL || '*')
        .split(',')
        .map(normalizeOrigin)
        .filter(Boolean);
      const clean = normalizeOrigin(origin);
      if (allowed.includes('*') || allowed.includes(clean)) {
        return origin;
      }
      return '';
    },
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-Webhook-Signature', 'Idempotency-Key', 'X-Idempotency-Key'],
    credentials: true,
  })
);

app.onError((err, c) => {
  const status = err?.status >= 400 && err?.status < 600 ? err.status : 500;
  console.error('[Worker Error]', status, err?.message);
  return c.json({ error: err?.message || 'Internal server error' }, status);
});

app.get('/api/health', async (c) => {
  let dbState = 'disconnected';
  try {
    await c.env.DB.prepare('SELECT 1 AS ok').first();
    dbState = 'connected';
  } catch {
    dbState = 'error';
  }
  const healthy = dbState === 'connected';
  return c.json(
    {
      status: healthy ? 'ok' : 'degraded',
      service: 'autoflow-cloudflare-worker',
      mongo: dbState === 'connected' ? 'd1-connected' : dbState,
      redis: c.env.JOB_QUEUE ? 'queues-connected' : 'unconfigured',
      runtime: 'cloudflare-workers',
      aiConfigured: Boolean(c.env.GEMINI_API_KEY),
      emailProvider: c.env.RESEND_API_KEY ? 'resend' : 'sandbox',
      timestamp: new Date().toISOString(),
    },
    healthy ? 200 : 503
  );
});

app.route('/api/hooks', hookRoutes);
app.route('/api/auth', authRoutes);
app.route('/api/workflows', workflowRoutes);
app.route('/api/executions', executionRoutes);
app.route('/api/ai', aiRoutes);

app.notFound((c) => c.json({ error: 'Route not found' }, 404));

async function runScheduledWorkflows(env, scheduledDate) {
  const minuteKey = scheduledDate.toISOString().slice(0, 16); // YYYY-MM-DDTHH:mm
  const { results } = await env.DB.prepare(
    'SELECT * FROM workflows WHERE is_enabled = 1'
  ).all();

  for (const row of results) {
    if (row.last_cron_minute === minuteKey) continue;
    const wf = serializeWorkflow(row);
    if (wf.trigger?.type !== 'SCHEDULE') continue;
    const cron = wf.trigger?.config?.cronExpression || '';
    if (!cronMatchesDate(cron, scheduledDate)) continue;

    const executionId = generateId();
    const nowIso = scheduledDate.toISOString();
    await env.DB.batch([
      env.DB.prepare('UPDATE workflows SET last_cron_minute = ?, updated_at = ? WHERE id = ?').bind(
        minuteKey,
        nowIso,
        wf.id
      ),
      env.DB.prepare(
        `INSERT INTO executions
         (id, workflow_id, user_id, trigger_type, trigger_payload_json, status, current_step, attempts, max_attempts, created_at, updated_at)
         VALUES (?, ?, ?, 'SCHEDULE', ?, 'QUEUED', 0, 0, 3, ?, ?)`
      ).bind(
        executionId,
        wf.id,
        wf.userId,
        JSON.stringify({ scheduledAt: nowIso, cronExpression: cron }),
        nowIso,
        nowIso
      ),
    ]);
    await env.JOB_QUEUE.send({ executionId });
  }

  // Cleanup expired idempotency keys opportunistically
  await env.DB.prepare('DELETE FROM idempotency_keys WHERE expires_at <= ?')
    .bind(Date.now())
    .run();
}

export default {
  fetch: app.fetch,

  async queue(batch, env) {
    const isDlq = String(batch.queue || '').includes('dlq');
    for (const message of batch.messages) {
      if (isDlq) {
        const executionId = message.body?.executionId;
        if (executionId) {
          const nowIso = new Date().toISOString();
          await env.DB.prepare(
            "UPDATE executions SET status = 'DLQ', completed_at = COALESCE(completed_at, ?), updated_at = ? WHERE id = ? AND status != 'SUCCESS'"
          )
            .bind(nowIso, nowIso, executionId)
            .run();
        }
        message.ack();
        continue;
      }

      try {
        await processExecutionMessage(env, message);
      } catch (err) {
        console.error('[Queue Error]', err?.message);
        message.retry({ delaySeconds: 10 });
      }
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(runScheduledWorkflows(env, new Date(event.scheduledTime || Date.now())));
  },
};
