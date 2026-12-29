import { Queue } from 'bullmq';
import { createRedisClient } from '../config/redis.js';

export const DLQ_QUEUE_NAME = 'workflow-dlq';

const dlqConnection = createRedisClient('dlq-queue');

export const dlqQueue = new Queue(DLQ_QUEUE_NAME, {
  connection: dlqConnection,
  defaultJobOptions: {
    removeOnComplete: { count: 500 },
    removeOnFail: { count: 500 },
  },
});

export async function pushToDlq({ executionId, workflowId, userId, errorMessage, failedAt }) {
  return dlqQueue.add(
    'dlq-record',
    {
      executionId: String(executionId),
      workflowId: String(workflowId),
      userId: String(userId),
      errorMessage: errorMessage || 'Job exhausted all retry attempts',
      failedAt: failedAt || new Date().toISOString(),
    },
    {
      jobId: `dlq-${executionId}`,
    }
  );
}
