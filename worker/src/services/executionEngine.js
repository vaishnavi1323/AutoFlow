import { generateId } from '../utils/crypto.js';
import { redactSensitiveData } from '../utils/redactor.js';
import { interpolateString, interpolateValue } from '../utils/templateParser.js';
import { validateOutboundUrl } from '../utils/urlValidator.js';
import { serializeWorkflow } from '../utils/serializers.js';
import { sendEmailAction } from './emailService.js';

const INLINE_DELAY_CAP_SECONDS = 15;

async function writeLog(db, entry) {
  await db
    .prepare(
      `INSERT INTO execution_logs
       (id, execution_id, workflow_id, step_order, action_type, action_name, attempt_number, status, input_json, output_json, error_message, duration_ms, timestamp)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      generateId(),
      entry.executionId,
      entry.workflowId,
      entry.stepOrder,
      entry.actionType,
      entry.actionName,
      entry.attemptNumber,
      entry.status,
      entry.input ? JSON.stringify(redactSensitiveData(entry.input)) : null,
      entry.output ? JSON.stringify(redactSensitiveData(entry.output)) : null,
      entry.errorMessage || null,
      entry.durationMs ?? null,
      new Date().toISOString()
    )
    .run();
}

async function executeHttpStep(env, config, context) {
  const url = interpolateString(config.url, context);
  const allowPrivate = String(env.ALLOW_PRIVATE_URLS || 'false') === 'true';
  validateOutboundUrl(url, { allowPrivate });

  const method = String(config.method || 'POST').toUpperCase();
  const headers = interpolateValue(config.headers || {}, context);
  const timeoutMs = Math.min(Math.max(Number(config.timeoutMs) || 5000, 500), 15000);

  let body;
  if (method !== 'GET' && config.bodyTemplate) {
    body = interpolateString(config.bodyTemplate, context);
    if (!Object.keys(headers).some((k) => k.toLowerCase() === 'content-type')) {
      headers['Content-Type'] = 'application/json';
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      headers,
      body,
      signal: controller.signal,
    });
    const text = await res.text();
    let parsedBody = text.slice(0, 4000);
    try {
      parsedBody = JSON.parse(text);
    } catch {
      // keep raw snippet
    }

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${typeof parsedBody === 'string' ? parsedBody.slice(0, 300) : JSON.stringify(parsedBody).slice(0, 300)}`);
    }

    return {
      input: { url, method, headers, body: body ? body.slice(0, 1000) : undefined },
      output: { status: res.status, ok: true, data: parsedBody },
    };
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error(`HTTP request timed out after ${timeoutMs}ms`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function processExecutionMessage(env, message) {
  const { executionId, resumeFromDelay = false } = message.body || {};
  if (!executionId) {
    message.ack();
    return;
  }

  const db = env.DB;
  const execRow = await db
    .prepare('SELECT * FROM executions WHERE id = ?')
    .bind(executionId)
    .first();

  if (!execRow) {
    message.ack();
    return;
  }
  if (execRow.status === 'SUCCESS' || execRow.status === 'DLQ') {
    message.ack();
    return;
  }

  const wfRow = await db
    .prepare('SELECT * FROM workflows WHERE id = ?')
    .bind(execRow.workflow_id)
    .first();

  const nowIso = new Date().toISOString();
  if (!wfRow) {
    await db
      .prepare('UPDATE executions SET status = ?, last_error = ?, completed_at = ?, updated_at = ? WHERE id = ?')
      .bind('DLQ', 'Workflow no longer exists', nowIso, nowIso, executionId)
      .run();
    message.ack();
    return;
  }

  const workflow = serializeWorkflow(wfRow);
  const actions = [...(workflow.actions || [])].sort((a, b) => a.stepOrder - b.stepOrder);
  const triggerPayload = JSON.parse(execRow.trigger_payload_json || '{}');
  const stepOutputs = JSON.parse(execRow.step_outputs_json || '{}');
  const startedAtIso = execRow.started_at || nowIso;
  const attemptNumber =
    resumeFromDelay && execRow.status === 'QUEUED'
      ? Math.max(execRow.attempts || 1, 1)
      : (execRow.attempts || 0) + 1;
  let currentStep = execRow.current_step || 0;

  await db
    .prepare('UPDATE executions SET status = ?, attempts = ?, started_at = ?, updated_at = ? WHERE id = ?')
    .bind('RUNNING', attemptNumber, startedAtIso, nowIso, executionId)
    .run();

  const context = {
    trigger: { type: execRow.trigger_type, payload: triggerPayload },
    steps: stepOutputs,
  };

  for (const action of actions) {
    if (action.stepOrder <= currentStep) {
      continue;
    }

    const stepStart = Date.now();
    try {
      let input = action.config;
      let output = {};

      if (action.type === 'DELAY') {
        const delaySeconds = Math.min(Math.max(Number(action.config?.delaySeconds) || 1, 1), 300);
        if (delaySeconds <= INLINE_DELAY_CAP_SECONDS) {
          await new Promise((r) => setTimeout(r, delaySeconds * 1000));
          output = { delayedSeconds: delaySeconds, mode: 'inline' };
        } else {
          // Non-blocking queue delay handoff (avoids holding worker open >15s)
          await writeLog(db, {
            executionId,
            workflowId: workflow.id,
            stepOrder: action.stepOrder,
            actionType: action.type,
            actionName: action.name,
            attemptNumber,
            status: 'SUCCESS',
            input: { delaySeconds },
            output: { delayedSeconds: delaySeconds, mode: 'queued-delay' },
            durationMs: Date.now() - stepStart,
          });
          currentStep = action.stepOrder;
          stepOutputs[String(action.stepOrder)] = { delayedSeconds: delaySeconds, mode: 'queued-delay' };
          await db
            .prepare(
              'UPDATE executions SET current_step = ?, step_outputs_json = ?, status = ?, updated_at = ? WHERE id = ?'
            )
            .bind(currentStep, JSON.stringify(stepOutputs), 'QUEUED', new Date().toISOString(), executionId)
            .run();
          await env.JOB_QUEUE.send({ executionId, resumeFromDelay: true }, { delaySeconds });
          message.ack();
          return;
        }
      } else if (action.type === 'HTTP_REQUEST') {
        const res = await executeHttpStep(env, action.config, context);
        input = res.input;
        output = res.output;
      } else if (action.type === 'SEND_EMAIL') {
        const to = interpolateString(action.config.to, context);
        const subject = interpolateString(action.config.subject, context);
        const body = interpolateString(action.config.body, context);
        input = { to, subject, body: body.slice(0, 500) };
        output = await sendEmailAction(env, { to, subject, body });
      } else {
        throw new Error(`Unsupported action type: ${action.type}`);
      }

      currentStep = action.stepOrder;
      stepOutputs[String(action.stepOrder)] = output;
      context.steps = stepOutputs;

      await writeLog(db, {
        executionId,
        workflowId: workflow.id,
        stepOrder: action.stepOrder,
        actionType: action.type,
        actionName: action.name,
        attemptNumber,
        status: 'SUCCESS',
        input,
        output,
        durationMs: Date.now() - stepStart,
      });

      await db
        .prepare('UPDATE executions SET current_step = ?, step_outputs_json = ?, updated_at = ? WHERE id = ?')
        .bind(currentStep, JSON.stringify(stepOutputs), new Date().toISOString(), executionId)
        .run();
    } catch (err) {
      const errMsg = err?.message || 'Step execution failed';
      await writeLog(db, {
        executionId,
        workflowId: workflow.id,
        stepOrder: action.stepOrder,
        actionType: action.type,
        actionName: action.name,
        attemptNumber,
        status: 'FAILED',
        input: action.config,
        errorMessage: errMsg,
        durationMs: Date.now() - stepStart,
      });

      const maxAttempts = execRow.max_attempts || 3;
      const doneIso = new Date().toISOString();
      if (attemptNumber >= maxAttempts) {
        const durationMs = Math.max(0, Date.now() - new Date(startedAtIso).getTime());
        await db
          .prepare(
            'UPDATE executions SET status = ?, last_error = ?, duration_ms = ?, completed_at = ?, updated_at = ? WHERE id = ?'
          )
          .bind('DLQ', errMsg, durationMs, doneIso, doneIso, executionId)
          .run();
        message.ack();
        return;
      }

      const baseDelaySec = Math.max(1, Math.round((Number(env.RETRY_BACKOFF_MS) || 5000) / 1000));
      const delaySeconds = Math.min(baseDelaySec * 2 ** (attemptNumber - 1), 60);
      await db
        .prepare('UPDATE executions SET status = ?, last_error = ?, updated_at = ? WHERE id = ?')
        .bind('RETRYING', errMsg, doneIso, executionId)
        .run();
      message.retry({ delaySeconds });
      return;
    }
  }

  const finishedIso = new Date().toISOString();
  const durationMs = Math.max(0, Date.now() - new Date(startedAtIso).getTime());
  await db
    .prepare(
      'UPDATE executions SET status = ?, last_error = NULL, duration_ms = ?, completed_at = ?, updated_at = ? WHERE id = ?'
    )
    .bind('SUCCESS', durationMs, finishedIso, finishedIso, executionId)
    .run();
  message.ack();
}
