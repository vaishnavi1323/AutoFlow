import { Hono } from 'hono';
import { generateId, generateWebhookSecret } from '../utils/crypto.js';
import { serializeExecution, serializeWorkflow } from '../utils/serializers.js';
import {
  formatZodErrors,
  patchWorkflowStepSchema,
  workflowCreateSchema,
  workflowUpdateSchema,
} from '../utils/validators.js';
import { requireAuth } from '../middleware/auth.js';

const workflowRoutes = new Hono();
workflowRoutes.use('*', requireAuth);

const ALLOWED_STATUS_FILTERS = new Set(['QUEUED', 'RUNNING', 'RETRYING', 'SUCCESS', 'FAILED', 'DLQ']);

workflowRoutes.post('/', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = workflowCreateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: formatZodErrors(parsed.error) }, 400);
  }

  const data = parsed.data;
  const id = generateId();
  const userId = c.get('userId');
  const now = new Date().toISOString();
  const webhookSecret = generateWebhookSecret();
  const sortedActions = [...data.actions].sort((a, b) => a.stepOrder - b.stepOrder);
  const canvasLayout = data.canvasLayout || { nodes: [], edges: [] };
  const setupNotes = data.setupNotes || {
    summary: '',
    requiredFields: [],
    checklist: [],
    customNotes: '',
  };

  await c.env.DB.prepare(
    `INSERT INTO workflows
     (id, user_id, name, description, is_enabled, webhook_secret, trigger_json, actions_json, canvas_layout_json, setup_notes_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      userId,
      data.name,
      data.description || '',
      data.isEnabled ? 1 : 0,
      webhookSecret,
      JSON.stringify(data.trigger),
      JSON.stringify(sortedActions),
      JSON.stringify(canvasLayout),
      JSON.stringify(setupNotes),
      now,
      now
    )
    .run();

  const row = await c.env.DB.prepare('SELECT * FROM workflows WHERE id = ?').bind(id).first();
  return c.json({ workflow: serializeWorkflow(row) }, 201);
});

workflowRoutes.get('/', async (c) => {
  const userId = c.get('userId');
  const db = c.env.DB;

  const { results: wfRows } = await db
    .prepare('SELECT * FROM workflows WHERE user_id = ? ORDER BY created_at DESC')
    .bind(userId)
    .all();

  const { results: statsRows } = await db
    .prepare(
      `SELECT workflow_id,
              COUNT(*) AS total_runs,
              SUM(CASE WHEN status = 'DLQ' THEN 1 ELSE 0 END) AS dlq_count,
              MAX(created_at) AS last_run_at
       FROM executions
       WHERE user_id = ?
       GROUP BY workflow_id`
    )
    .bind(userId)
    .all();

  const { results: lastStatusRows } = await db
    .prepare(
      `SELECT e.workflow_id, e.status
       FROM executions e
       INNER JOIN (
         SELECT workflow_id, MAX(created_at) AS max_created
         FROM executions WHERE user_id = ? GROUP BY workflow_id
       ) m ON e.workflow_id = m.workflow_id AND e.created_at = m.max_created
       WHERE e.user_id = ?`
    )
    .bind(userId, userId)
    .all();

  const statsMap = new Map(statsRows.map((s) => [s.workflow_id, s]));
  const statusMap = new Map(lastStatusRows.map((s) => [s.workflow_id, s.status]));

  const workflows = wfRows.map((row) => {
    const wf = serializeWorkflow(row);
    const stat = statsMap.get(row.id);
    return {
      ...wf,
      totalRuns: Number(stat?.total_runs || 0),
      lastRunStatus: statusMap.get(row.id) || null,
      lastRunAt: stat?.last_run_at || null,
      dlqCount: Number(stat?.dlq_count || 0),
    };
  });

  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const runsRow = await db
    .prepare('SELECT COUNT(*) AS cnt FROM executions WHERE user_id = ? AND created_at >= ?')
    .bind(userId, since24h)
    .first();
  const dlqRow = await db
    .prepare("SELECT COUNT(*) AS cnt FROM executions WHERE user_id = ? AND status = 'DLQ'")
    .bind(userId)
    .first();

  return c.json({
    workflows,
    metrics: {
      totalWorkflows: workflows.length,
      activeWorkflows: workflows.filter((w) => w.isEnabled).length,
      runs24h: Number(runsRow?.cnt || 0),
      dlqCount: Number(dlqRow?.cnt || 0),
    },
  });
});

workflowRoutes.get('/:id', async (c) => {
  const row = await c.env.DB.prepare('SELECT * FROM workflows WHERE id = ? AND user_id = ?')
    .bind(c.req.param('id'), c.get('userId'))
    .first();
  if (!row) return c.json({ error: 'Workflow not found' }, 404);
  return c.json({ workflow: serializeWorkflow(row) });
});

workflowRoutes.put('/:id', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = workflowUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: formatZodErrors(parsed.error) }, 400);
  }
  const id = c.req.param('id');
  const userId = c.get('userId');
  const existing = await c.env.DB.prepare('SELECT * FROM workflows WHERE id = ? AND user_id = ?')
    .bind(id, userId)
    .first();
  if (!existing) return c.json({ error: 'Workflow not found' }, 404);

  const data = parsed.data;
  const sortedActions = [...data.actions].sort((a, b) => a.stepOrder - b.stepOrder);
  const canvasLayoutJson = data.canvasLayout
    ? JSON.stringify(data.canvasLayout)
    : existing.canvas_layout_json;
  const setupNotesJson = data.setupNotes
    ? JSON.stringify(data.setupNotes)
    : existing.setup_notes_json;
  const now = new Date().toISOString();

  await c.env.DB.prepare(
    `UPDATE workflows
     SET name = ?, description = ?, is_enabled = ?, trigger_json = ?, actions_json = ?,
         canvas_layout_json = ?, setup_notes_json = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`
  )
    .bind(
      data.name,
      data.description || '',
      data.isEnabled ? 1 : 0,
      JSON.stringify(data.trigger),
      JSON.stringify(sortedActions),
      canvasLayoutJson,
      setupNotesJson,
      now,
      id,
      userId
    )
    .run();

  const updated = await c.env.DB.prepare('SELECT * FROM workflows WHERE id = ?').bind(id).first();
  return c.json({ workflow: serializeWorkflow(updated) });
});

workflowRoutes.delete('/:id', async (c) => {
  const id = c.req.param('id');
  const userId = c.get('userId');
  const existing = await c.env.DB.prepare('SELECT id FROM workflows WHERE id = ? AND user_id = ?')
    .bind(id, userId)
    .first();
  if (!existing) return c.json({ error: 'Workflow not found' }, 404);

  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM execution_logs WHERE workflow_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM executions WHERE workflow_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM workflows WHERE id = ? AND user_id = ?').bind(id, userId),
  ]);

  return c.json({ deleted: true, id });
});

workflowRoutes.patch('/:id/toggle', async (c) => {
  const id = c.req.param('id');
  const userId = c.get('userId');
  const existing = await c.env.DB.prepare('SELECT * FROM workflows WHERE id = ? AND user_id = ?')
    .bind(id, userId)
    .first();
  if (!existing) return c.json({ error: 'Workflow not found' }, 404);

  const body = await c.req.json().catch(() => ({}));
  const nextEnabled = typeof body?.isEnabled === 'boolean' ? body.isEnabled : !existing.is_enabled;
  await c.env.DB.prepare('UPDATE workflows SET is_enabled = ?, updated_at = ? WHERE id = ? AND user_id = ?')
    .bind(nextEnabled ? 1 : 0, new Date().toISOString(), id, userId)
    .run();

  const updated = await c.env.DB.prepare('SELECT * FROM workflows WHERE id = ?').bind(id).first();
  return c.json({ workflow: serializeWorkflow(updated) });
});

workflowRoutes.post('/:id/rotate-secret', async (c) => {
  const id = c.req.param('id');
  const userId = c.get('userId');
  const existing = await c.env.DB.prepare('SELECT id FROM workflows WHERE id = ? AND user_id = ?')
    .bind(id, userId)
    .first();
  if (!existing) return c.json({ error: 'Workflow not found' }, 404);

  const webhookSecret = generateWebhookSecret();
  await c.env.DB.prepare('UPDATE workflows SET webhook_secret = ?, updated_at = ? WHERE id = ? AND user_id = ?')
    .bind(webhookSecret, new Date().toISOString(), id, userId)
    .run();

  return c.json({ workflowId: id, webhookSecret });
});

workflowRoutes.patch('/:id/patch-step', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = patchWorkflowStepSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Validation failed', details: formatZodErrors(parsed.error) }, 400);
  }
  const id = c.req.param('id');
  const userId = c.get('userId');
  const existing = await c.env.DB.prepare('SELECT * FROM workflows WHERE id = ? AND user_id = ?')
    .bind(id, userId)
    .first();
  if (!existing) return c.json({ error: 'Workflow not found' }, 404);

  const wf = serializeWorkflow(existing);
  const { stepOrder, configPatch } = parsed.data;
  const idx = wf.actions.findIndex((a) => Number(a.stepOrder) === stepOrder);
  if (idx === -1) return c.json({ error: `Step ${stepOrder} not found in workflow` }, 404);

  wf.actions[idx] = {
    ...wf.actions[idx],
    config: { ...(wf.actions[idx].config || {}), ...configPatch },
  };

  if (Array.isArray(wf.canvasLayout?.nodes)) {
    wf.canvasLayout.nodes = wf.canvasLayout.nodes.map((node) =>
      node.type === 'action' && Number(node.data?.stepOrder) === stepOrder
        ? { ...node, data: { ...node.data, config: { ...(node.data?.config || {}), ...configPatch } } }
        : node
    );
  }

  await c.env.DB.prepare(
    'UPDATE workflows SET actions_json = ?, canvas_layout_json = ?, updated_at = ? WHERE id = ? AND user_id = ?'
  )
    .bind(JSON.stringify(wf.actions), JSON.stringify(wf.canvasLayout), new Date().toISOString(), id, userId)
    .run();

  const updated = await c.env.DB.prepare('SELECT * FROM workflows WHERE id = ?').bind(id).first();
  return c.json({ workflow: serializeWorkflow(updated) });
});

workflowRoutes.get('/:id/executions', async (c) => {
  const wfId = c.req.param('id');
  const userId = c.get('userId');
  const wfRow = await c.env.DB.prepare('SELECT * FROM workflows WHERE id = ? AND user_id = ?')
    .bind(wfId, userId)
    .first();
  if (!wfRow) return c.json({ error: 'Workflow not found' }, 404);

  const page = Math.max(parseInt(c.req.query('page'), 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(c.req.query('limit'), 10) || 20, 1), 100);
  const status = String(c.req.query('status') || 'ALL').toUpperCase();
  const offset = (page - 1) * limit;

  const hasStatus = status !== 'ALL' && ALLOWED_STATUS_FILTERS.has(status);
  const countSql = hasStatus
    ? 'SELECT COUNT(*) AS cnt FROM executions WHERE workflow_id = ? AND user_id = ? AND status = ?'
    : 'SELECT COUNT(*) AS cnt FROM executions WHERE workflow_id = ? AND user_id = ?';
  const listSql = hasStatus
    ? 'SELECT * FROM executions WHERE workflow_id = ? AND user_id = ? AND status = ? ORDER BY created_at DESC LIMIT ? OFFSET ?'
    : 'SELECT * FROM executions WHERE workflow_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?';

  const countRow = hasStatus
    ? await c.env.DB.prepare(countSql).bind(wfId, userId, status).first()
    : await c.env.DB.prepare(countSql).bind(wfId, userId).first();
  const { results } = hasStatus
    ? await c.env.DB.prepare(listSql).bind(wfId, userId, status, limit, offset).all()
    : await c.env.DB.prepare(listSql).bind(wfId, userId, limit, offset).all();

  const total = Number(countRow?.cnt || 0);
  const wf = serializeWorkflow(wfRow);

  return c.json({
    workflow: { _id: wf._id, name: wf.name, trigger: wf.trigger, isEnabled: wf.isEnabled },
    executions: results.map((r) => serializeExecution(r)),
    pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
  });
});

export default workflowRoutes;
