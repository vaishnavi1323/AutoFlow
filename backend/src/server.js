import app from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { disconnectRedis } from './config/redis.js';
import { startWorkflowWorker, stopWorkflowWorker } from './workers/workflowWorker.js';

let server = null;

async function start() {
  try {
    if (env.isProd && (!env.jwtSecret || env.jwtSecret.includes('dev-secret'))) {
      throw new Error('JWT_SECRET must be set to a strong unique value in production.');
    }

    await connectDB();

    if (env.runWorker) {
      startWorkflowWorker();
    }

    server = app.listen(env.port, () => {
      console.log(`[Server] AutoFlow API listening on http://localhost:${env.port} (${env.nodeEnv})`);
    });
  } catch (err) {
    console.error('[Server] Failed to start:', err);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await stopWorkflowWorker();
  await disconnectRedis();
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
