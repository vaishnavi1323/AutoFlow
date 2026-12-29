import IORedis from 'ioredis';
import { env } from './env.js';

const baseOptions = {
  maxRetriesPerRequest: null, // Required by BullMQ
  enableReadyCheck: false,
  retryStrategy(times) {
    return Math.min(times * 200, 5000);
  },
};

export function createRedisClient(name = 'default') {
  const client = new IORedis(env.redisUrl, baseOptions);
  client.on('connect', () => {
    console.log(`[Redis:${name}] Connected`);
  });
  client.on('error', (err) => {
    console.error(`[Redis:${name}] Error:`, err.message);
  });
  return client;
}

export const redisClient = createRedisClient('main');

export async function disconnectRedis() {
  await redisClient.quit().catch(() => redisClient.disconnect());
}
