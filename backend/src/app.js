import mongoose from 'mongoose';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { redisClient } from './config/redis.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import workflowRoutes from './routes/workflowRoutes.js';
import webhookRoutes from './routes/webhookRoutes.js';
import executionRoutes from './routes/executionRoutes.js';
import aiRoutes from './routes/aiRoutes.js';

const app = express();

app.set('trust proxy', 1);
app.use(helmet());

const normalizeOrigin = (url) => String(url || '').trim().replace(/\/+$/, '');

const allowedOrigins = env.clientUrl
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      const clean = normalizeOrigin(origin);
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(clean)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

app.get('/api/health', (_req, res) => {
  const mongoState = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  const redisState =
    redisClient.status === 'ready' || redisClient.status === 'connect'
      ? 'connected'
      : redisClient.status;
  const healthy = mongoState === 'connected' && redisState === 'connected';
  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    service: 'autoflow-backend',
    mongo: mongoState,
    redis: redisState,
    aiConfigured: Boolean(env.geminiApiKey),
    emailProvider: env.resendApiKey ? 'resend' : env.smtp.host ? 'smtp' : 'ethereal',
    timestamp: new Date().toISOString(),
  });
});

// Mount public webhook route BEFORE global express.json() so rawBody is preserved verbatim
app.use('/api/hooks', webhookRoutes);

// Standard JSON parser for all other API routes
app.use(express.json({ limit: '1mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/workflows', workflowRoutes);
app.use('/api/executions', executionRoutes);
app.use('/api/ai', aiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
