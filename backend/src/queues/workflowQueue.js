import { Queue } from 'bullmq';
import { createRedisClient } from '../config/redis.js';
import { env } from '../config/env.js';

export const WORKFLOW_QUEUE_NAME = 'workflow-executions';

const queueConnection = createRedisClient('workflow-queue');

export const workflowQueue = new Queue(WORKFLOW_QUEUE_NAME, {
  connection: queueConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: env.retryBackoffMs, // 5s -> 10s -> 20s
    },
    removeOnComplete: { count: 200 },
    removeOnFail: { count: 500 },
  },
});

/**
 * Enqueues an Execution record for background processing.
 */
export async function enqueueExecution(executionId) {
  return workflowQueue.add(
    'execute-workflow',
    { executionId: String(executionId) },
    {
      jobId: `exec-${executionId}`,
    }
  );
}

/**
 * Registers a BullMQ repeatable cron job for a SCHEDULE workflow.
 * Returns the repeatableJobKey stored on the Workflow document.
 */
export async function registerScheduleJob(workflow) {
  if (!workflow || workflow.trigger?.type !== 'SCHEDULE' || !workflow.isEnabled) {
    return null;
  }

  const pattern = workflow.trigger?.config?.cronExpression?.trim();
  const tz = workflow.trigger?.config?.timezone?.trim() || 'UTC';
  if (!pattern) return null;

  // Ensure no stale repeatable job remains for this workflow
  await removeScheduleJob(workflow.repeatableJobKey, workflow._id);

  const jobId = `schedule-${workflow._id}`;
  const job = await workflowQueue.add(
    'scheduled-trigger',
    { workflowId: String(workflow._id) },
    {
      jobId,
      repeat: {
        pattern,
        tz,
      },
      attempts: 1,
    }
  );

  if (job?.repeatJobKey) {
    return job.repeatJobKey;
  }

  // Fallback lookup in case BullMQ does not attach repeatJobKey directly
  const repeatables = await workflowQueue.getRepeatableJobs();
  const match = repeatables.find((r) => r.id === jobId || r.key.includes(jobId));
  return match ? match.key : null;
}

/**
 * Removes a workflow's repeatable cron job from BullMQ.
 */
export async function removeScheduleJob(repeatableJobKey, workflowId) {
  try {
    if (repeatableJobKey) {
      await workflowQueue.removeRepeatableByKey(repeatableJobKey);
    }
  } catch (err) {
    console.warn(`[Queue] Could not remove repeatable key "${repeatableJobKey}":`, err.message);
  }

  if (workflowId) {
    const jobId = `schedule-${workflowId}`;
    try {
      const repeatables = await workflowQueue.getRepeatableJobs();
      for (const r of repeatables) {
        if (r.id === jobId || r.key.includes(jobId)) {
          await workflowQueue.removeRepeatableByKey(r.key);
        }
      }
    } catch (err) {
      console.warn(`[Queue] Could not sweep repeatables for "${jobId}":`, err.message);
    }
  }
}
