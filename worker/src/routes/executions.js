import { Hono } from 'hono';
import { generateId } from '../utils/crypto.js';
import { serializeExecution, serializeLog, serializeWorkflow } from '../utils/serializers.js';
import { diagnoseFailedExecution } from '../services/aiService.js';
import { requireAuth } from '../middleware/auth.js';

const executionRoutes = new Hono();
executionRoutes.use('*', requireAuth);

const ALLOWED_STATUS_FILTERS = new Set(['QUEUED', 'RUNNING', 'RETRYING', 'SUCCESS', 'FAILED', 'DLQ']);

function parsePopulatedWorkflow(row) {
  if (!row.wf_name) return null;
  return {
    _id: row.workflow_id,
    id: row.workflow_id,
    name: row.wf_name,
    isEnabled: Boolean(row.wf_is_enabled),
    trigger: JSON.parse(row.wf_trigger_json || '{}'),
    ...(row.wf_actions_json ? { actions: JSON.parse(row.wf_actions_json || '[]') } : {}),
  };
}

executionRoutes.get('/', async (c) => {
  const userId = c.get('userId');
  const page = Math.max(parseInt(c.req.query('page'), 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(c.req.query('limit'), 10) || 20, 1), 100);
  const status = String(c.req.query('status') || 'ALL').toUpperCase();
  const days = parseInt(c.req.query('days'), 10);
  const workflowId = c.req.query('workflowId');
  const offset = (page - 1) * limit;

  const clauses = ['e.user_id = ?'];
  const params = [userId];
  if (status !== 'ALL' && ALLOWED_STATUS_FILTERS.has(status)) {
    clauses.push('e.status = ?');
    params.push(status);
  }
  if (workflowId) {
    clauses.push('e.workflow_id = ?');
    params.push(workflowId);
  }
  if (!Number.isNaN(days) && days > 0) {
    clauses.push('e.created_at >= ?');
    params.push(new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString());
  }

  const where = clauses.join(' AND ');
  const countRow = await c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM executions e WHERE ${where}`)
    .bind(...params)
    .first();

  const { results } = await c.env.DB.prepare(
    `SELECT e.*, w.name AS wf_name, w.trigger_json AS wf_trigger_json, w.is_enabled AS wf_is_enabled
     FROM executions e
     LEFT JOIN workflows w ON e.workflow_id = w.id
     WHERE ${where}
     ORDER BY e.created_at DESC
     LIMIT ? OFFSET ?`
  )
    .bind(...params, limit, offset)
    .all();

  const total = Number(countRow?.cnt || 0);
  return c.json({
    executions: results.map((r) => serializeExecution(r, parsePopulatedWorkflow(r))),
    pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
  });
});

executionRoutes.get('/analytics', async (c) => {
  const userId = c.get('userId');
  const days = Math.min(Math.max(parseInt(c.req.query('days'), 10) || 14, 1), 90);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const { results: workflows } = await c.env.DB.prepare(
    'SELECT id, name, is_enabled FROM workflows WHERE user_id = ?'
  )
    .bind(userId)
    .all();

  const { results: executions } = await c.env.DB.prepare(
    `SELECT workflow_id, status, attempts, duration_ms, created_at
     FROM executions
     WHERE user_id = ? AND created_at >= ?
     ORDER BY created_at ASC`
  )
    .bind(userId, since)
    .all();

  const statusCounts = { QUEUED: 0, RUNNING: 0, RETRYING: 0, SUCCESS: 0, FAILED: 0, DLQ: 0 };
  let totalDuration = 0;
  let durationCount = 0;
  let totalRetries = 0;
  const byDayMap = new Map();
  const byWfMap = new Map();

  for (const wf of workflows) {
    byWfMap.set(wf.id, {
      workflowId: wf.id,
      name: wf.name,
      total: 0,
      success: 0,
      failed: 0,
      dlq: 0,
      durationSum: 0,
      durationN: 0,
    });
  }

  for (const ex of executions) {
    if (statusCounts[ex.status] !== undefined) statusCounts[ex.status] += 1;
    if (typeof ex.duration_ms === 'number' && ex.duration_ms >= 0) {
      totalDuration += ex.duration_ms;
      durationCount += 1;
    }
    if ((ex.attempts || 0) > 1) totalRetries += ex.attempts - 1;

    const dayKey = String(ex.created_at).slice(0, 10);
    if (!byDayMap.has(dayKey)) {
      byDayMap.set(dayKey, { date: dayKey, success: 0, failed: 0, dlq: 0, total: 0 });
    }
    const d = byDayMap.get(dayKey);
    d.total += 1;
    if (ex.status === 'SUCCESS') d.success += 1;
    else if (ex.status === 'DLQ') d.dlq += 1;
    else if (ex.status === 'FAILED' || ex.status === 'RETRYING') d.failed += 1;

    const wfStat = byWfMap.get(ex.workflow_id);
    if (wfStat) {
      wfStat.total += 1;
      if (ex.status === 'SUCCESS') wfStat.success += 1;
      if (ex.status === 'FAILED') wfStat.failed += 1;
      if (ex.status === 'DLQ') wfStat.dlq += 1;
      if (typeof ex.duration_ms === 'number' && ex.duration_ms >= 0) {
        wfStat.durationSum += ex.duration_ms;
        wfStat.durationN += 1;
      }
    }
  }

  const completedTotal = statusCounts.SUCCESS + statusCounts.FAILED + statusCounts.DLQ;
  const successRate =
    completedTotal > 0 ? Math.round((statusCounts.SUCCESS / completedTotal) * 1000) / 10 : 0;
  const failureRate =
    completedTotal > 0
      ? Math.round(((statusCounts.FAILED + statusCounts.DLQ) / completedTotal) * 1000) / 10
      : 0;

  const workflowStats = Array.from(byWfMap.values())
    .map((w) => ({
      workflowId: w.workflowId,
      name: w.name,
      total: w.total,
      success: w.success,
      failed: w.failed,
      dlq: w.dlq,
      successRate: w.total > 0 ? Math.round((w.success / w.total) * 1000) / 10 : 0,
      avgDurationMs: w.durationN > 0 ? Math.round(w.durationSum / w.durationN) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  return c.json({
    days,
    summary: {
      totalWorkflows: workflows.length,
      activeWorkflows: workflows.filter((w) => w.is_enabled).length,
      totalExecutions: executions.length,
      successCount: statusCounts.SUCCESS,
      failedCount: statusCounts.FAILED,
      dlqCount: statusCounts.DLQ,
      retryingCount: statusCounts.RETRYING,
      runningCount: statusCounts.RUNNING,
      queuedCount: statusCounts.QUEUED,
      successRate,
      failureRate,
      avgDurationMs: durationCount > 0 ? Math.round(totalDuration / durationCount) : 0,
      totalRetries,
    },
    statusBreakdown: Object.entries(statusCounts).map(([status, count]) => ({ status, count })),
    timeSeries: Array.from(byDayMap.values()),
    workflowStats,
  });
});

executionRoutes.get('/dlq', async (c) => {
  const userId = c.get('userId');
  const page = Math.max(parseInt(c.req.query('page'), 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(c.req.query('limit'), 10) || 20, 1), 100);
  const offset = (page - 1) * limit;

  const countRow = await c.env.DB.prepare(
    "SELECT COUNT(*) AS cnt FROM executions WHERE user_id = ? AND status = 'DLQ'"
  )
    .bind(userId)
    .first();

  const { results } = await c.env.DB.prepare(
    `SELECT e.*, w.name AS wf_name, w.trigger_json AS wf_trigger_json,
            w.actions_json AS wf_actions_json, w.is_enabled AS wf_is_enabled
     FROM executions e
     LEFT JOIN workflows w ON e.workflow_id = w.id
     WHERE e.user_id = ? AND e.status = 'DLQ'
     ORDER BY COALESCE(e.completed_at, e.created_at) DESC
     LIMIT ? OFFSET ?`
  )
    .bind(userId, limit, offset)
    .all();

  const total = Number(countRow?.cnt || 0);
  return c.json({
    executions: results.map((r) => serializeExecution(r, parsePopulatedWorkflow(r))),
    pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
  });
});

executionRoutes.get('/:execId', async (c) => {
  const execId = c.req.param('execId');
  const userId = c.get('userId');
  const execRow = await c.env.DB.prepare(
    'SELECT * FROM executions WHERE id = ? AND user_id = ?'
  )
    .bind(execId, userId)
    .first();
  if (!execRow) return c.json({ error: 'Execution not found' }, 404);

  const { results: logRows } = await c.env.DB.prepare(
    `SELECT * FROM execution_logs
     WHERE execution_id = ?
     ORDER BY step_order ASC, attempt_number ASC, timestamp ASC`
  )
    .bind(execId)
    .all();

  const wfRow = await c.env.DB.prepare('SELECT * FROM workflows WHERE id = ?')
    .bind(execRow.workflow_id)
    .first();
  const wf = wfRow ? serializeWorkflow(wfRow) : null;

  return c.json({
    execution: serializeExecution(execRow),
    workflow: wf
      ? { _id: wf._id, name: wf.name, trigger: wf.trigger, actions: wf.actions, isEnabled: wf.isEnabled }
      : null,
    logs: logRows.map(serializeLog),
  });
});

executionRoutes.post('/:execId/replay', async (c) => {
  const execId = c.req.param('execId');
  const userId = c.get('userId');
  const original = await c.env.DB.prepare(
    'SELECT * FROM executions WHERE id = ? AND user_id = ?'
  )
    .bind(execId, userId)
    .first();
  if (!original) return c.json({ error: 'Execution not found' }, 404);

  const wfExists = await c.env.DB.prepare('SELECT id FROM workflows WHERE id = ? AND user_id = ?')
    .bind(original.workflow_id, userId)
    .first();
  if (!wfExists) return c.json({ error: 'Associated workflow no longer exists' }, 404);

  const replayId = generateId();
  const now = new Date().toISOString();
  await c.env.DB.prepare(
    `INSERT INTO executions
     (id, workflow_id, user_id, trigger_type, trigger_payload_json, status, current_step, attempts, max_attempts, parent_execution_id, created_at, updated_at)
     VALUES (?, ?, ?, 'MANUAL_REPLAY', ?, 'QUEUED', 0, 0, 3, ?, ?, ?)`
  )
    .bind(replayId, original.workflow_id, userId, original.trigger_payload_json || '{}', original.id, now, now)
    .run();

  await c.env.JOB_QUEUE.send({ executionId: replayId });
  const replayRow = await c.env.DB.prepare('SELECT * FROM executions WHERE id = ?').bind(replayId).first();
  return c.json({ execution: serializeExecution(replayRow), parentExecutionId: original.id }, 202);
});

executionRoutes.post('/:execId/diagnose', async (c) => {
  const execId = c.req.param('execId');
  const userId = c.get('userId');
  const execRow = await c.env.DB.prepare(
    'SELECT * FROM executions WHERE id = ? AND user_id = ?'
  )
    .bind(execId, userId)
    .first();
  if (!execRow) return c.json({ error: 'Execution not found' }, 404);

  const body = await c.req.json().catch(() => ({}));
  const force = c.req.query('force') === 'true' || body?.force === true;
  const execution = serializeExecution(execRow);

  if (!force && execution.aiDiagnosis?.rootCause) {
    return c.json({ executionId: execution._id, aiDiagnosis: execution.aiDiagnosis, cached: true });
  }

  const wfRow = await c.env.DB.prepare('SELECT * FROM workflows WHERE id = ?')
    .bind(execRow.workflow_id)
    .first();
  const { results: logRows } = await c.env.DB.prepare(
    'SELECT * FROM execution_logs WHERE execution_id = ? ORDER BY step_order ASC, attempt_number ASC, timestamp ASC'
  )
    .bind(execId)
    .all();

  const diagnosis = await diagnoseFailedExecution(c.env, {
    execution,
    workflow: wfRow ? serializeWorkflow(wfRow) : null,
    logs: logRows.map(serializeLog),
  });

  await c.env.DB.prepare('UPDATE executions SET ai_diagnosis_json = ?, updated_at = ? WHERE id = ?')
    .bind(JSON.stringify(diagnosis), new Date().toISOString(), execId)
    .run();

  return c.json({ executionId: execution._id, aiDiagnosis: diagnosis, cached: false });
});

export default executionRoutes;
