import { Worker, DelayedError } from 'bullmq';
import { createRedisClient } from '../config/redis.js';
import { env } from '../config/env.js';
import { Workflow } from '../models/Workflow.js';
import { Execution } from '../models/Execution.js';
import { ExecutionLog } from '../models/ExecutionLog.js';
import { WORKFLOW_QUEUE_NAME, enqueueExecution } from '../queues/workflowQueue.js';
import { pushToDlq } from '../queues/dlqQueue.js';
import { executeHttpRequest } from './actionExecutors/httpExecutor.js';
import { executeSendEmail } from './actionExecutors/emailExecutor.js';
import { executeDelay } from './actionExecutors/delayExecutor.js';

let workerInstance = null;

async function handleScheduledTrigger(job) {
  const { workflowId } = job.data;
  const workflow = await Workflow.findById(workflowId);

  // Disabled or deleted workflows skip silently without logging errors
  if (!workflow || !workflow.isEnabled || workflow.trigger?.type !== 'SCHEDULE') {
    return { skipped: true, reason: !workflow ? 'deleted' : 'disabled' };
  }

  const execution = await Execution.create({
    workflowId: workflow._id,
    userId: workflow.userId,
    triggerType: 'SCHEDULE',
    triggerPayload: {
      scheduledAt: new Date().toISOString(),
      cronExpression: workflow.trigger.config?.cronExpression || '',
      timezone: workflow.trigger.config?.timezone || 'UTC',
    },
    status: 'QUEUED',
    currentStep: 0,
    attempts: 0,
    maxAttempts: 3,
  });

  await enqueueExecution(execution._id);
  return { scheduled: true, executionId: String(execution._id) };
}

async function runActionExecutor(action, context) {
  switch (action.type) {
    case 'HTTP_REQUEST':
      return executeHttpRequest(action.config, context);
    case 'SEND_EMAIL':
      return executeSendEmail(action.config, context);
    case 'DELAY':
      return executeDelay(action.config);
    default:
      throw new Error(`Unsupported action type: ${action.type}`);
  }
}

async function handleExecuteWorkflow(job, token) {
  const { executionId, resumedFromDelay } = job.data;

  const execution = await Execution.findById(executionId);
  if (!execution) {
    throw new Error(`Execution ${executionId} not found`);
  }

  const workflow = await Workflow.findById(execution.workflowId);
  if (!workflow) {
    execution.status = 'FAILED';
    execution.errorMessage = 'Associated workflow no longer exists';
    execution.completedAt = new Date();
    await execution.save();
    throw new Error(execution.errorMessage);
  }

  const now = new Date();
  if (!execution.startedAt) {
    execution.startedAt = now;
  }
  execution.status = 'RUNNING';
  if (!resumedFromDelay) {
    execution.attempts = Math.max(execution.attempts + 1, job.attemptsMade + 1);
  }
  await execution.save();

  const attemptNumber = Math.max(execution.attempts, 1);
  const maxAttempts = job.opts?.attempts || execution.maxAttempts || 3;
  const isFinalAttempt = job.attemptsMade + 1 >= maxAttempts;

  const context = {
    trigger: {
      type: execution.triggerType,
      payload: execution.triggerPayload ?? {},
    },
    execution: {
      id: String(execution._id),
      attempt: attemptNumber,
    },
    workflow: {
      id: String(workflow._id),
      name: workflow.name,
    },
  };

  const sortedActions = [...(workflow.actions || [])].sort((a, b) => a.stepOrder - b.stepOrder);

  for (const action of sortedActions) {
    // Step-resume guarantee: never re-run already-completed steps on retry
    if (action.stepOrder <= execution.currentStep) {
      continue;
    }

    const stepStart = Date.now();
    try {
      const result = await runActionExecutor(action, context);
      const stepDurationMs = Date.now() - stepStart;

      await ExecutionLog.create({
        executionId: execution._id,
        workflowId: workflow._id,
        stepOrder: action.stepOrder,
        actionType: action.type,
        actionName: action.name,
        attemptNumber,
        status: 'SUCCESS',
        resolvedInput: result.resolvedInput ?? {},
        output: result.output ?? null,
        errorMessage: '',
        durationMs: stepDurationMs,
        timestamp: new Date(),
      });

      execution.currentStep = action.stepOrder;
      await execution.save();

      // Long DELAY (> 15s): park the job in BullMQ delayed state without burning concurrency/attempts
      if (result.rescheduled && result.delayMs) {
        await job.updateData({ ...job.data, resumedFromDelay: true });
        await job.moveToDelayed(Date.now() + result.delayMs, token);
        throw new DelayedError();
      }
    } catch (err) {
      if (err instanceof DelayedError) {
        throw err;
      }

      const stepDurationMs = Date.now() - stepStart;

      await ExecutionLog.create({
        executionId: execution._id,
        workflowId: workflow._id,
        stepOrder: action.stepOrder,
        actionType: action.type,
        actionName: action.name,
        attemptNumber,
        status: 'FAILED',
        resolvedInput: err.resolvedInput ?? action.config ?? {},
        output: err.output ?? null,
        errorMessage: err.message || 'Action execution failed',
        durationMs: stepDurationMs,
        timestamp: new Date(),
      });

      execution.errorMessage = `Step ${action.stepOrder} (${action.name}): ${err.message}`;

      if (isFinalAttempt) {
        execution.status = 'DLQ';
        execution.completedAt = new Date();
        execution.durationMs = execution.startedAt
          ? execution.completedAt.getTime() - execution.startedAt.getTime()
          : stepDurationMs;
      } else {
        execution.status = 'RETRYING';
      }

      await execution.save();
      throw err;
    }
  }

  // All steps succeeded
  const completedAt = new Date();
  execution.status = 'SUCCESS';
  execution.errorMessage = '';
  execution.completedAt = completedAt;
  execution.durationMs = execution.startedAt
    ? completedAt.getTime() - execution.startedAt.getTime()
    : 0;
  await execution.save();

  return { status: 'SUCCESS', executionId: String(execution._id) };
}

export function startWorkflowWorker() {
  if (workerInstance) return workerInstance;

  const workerConnection = createRedisClient('workflow-worker');

  workerInstance = new Worker(
    WORKFLOW_QUEUE_NAME,
    async (job, token) => {
      if (job.name === 'scheduled-trigger') {
        return handleScheduledTrigger(job);
      }
      return handleExecuteWorkflow(job, token);
    },
    {
      connection: workerConnection,
      concurrency: env.workerConcurrency,
    }
  );

  workerInstance.on('failed', async (job, err) => {
    if (!job || job.name !== 'execute-workflow') return;
    const maxAttempts = job.opts?.attempts || 3;
    const exhausted = job.attemptsMade >= maxAttempts;

    if (exhausted) {
      try {
        const execution = await Execution.findById(job.data.executionId);
        if (execution) {
          if (execution.status !== 'DLQ') {
            execution.status = 'DLQ';
            execution.completedAt = new Date();
            execution.durationMs = execution.startedAt
              ? execution.completedAt.getTime() - execution.startedAt.getTime()
              : 0;
            execution.errorMessage = execution.errorMessage || err?.message || 'Exhausted retries';
            await execution.save();
          }

          await pushToDlq({
            executionId: execution._id,
            workflowId: execution.workflowId,
            userId: execution.userId,
            errorMessage: execution.errorMessage,
          });
          console.log(`[Worker] Execution ${execution._id} moved to DLQ`);
        }
      } catch (dlqErr) {
        console.error('[Worker] Failed to move job to DLQ:', dlqErr.message);
      }
    } else {
      console.warn(
        `[Worker] Job ${job.id} attempt ${job.attemptsMade}/${maxAttempts} failed: ${err?.message}. Retrying with backoff.`
      );
    }
  });

  workerInstance.on('error', (err) => {
    console.error('[Worker] Error:', err.message);
  });

  console.log(`[Worker] Started on queue "${WORKFLOW_QUEUE_NAME}" (concurrency=${env.workerConcurrency})`);
  return workerInstance;
}

export async function stopWorkflowWorker() {
  if (workerInstance) {
    await workerInstance.close();
    workerInstance = null;
  }
}
