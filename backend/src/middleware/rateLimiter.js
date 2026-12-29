import rateLimit from 'express-rate-limit';

export const aiGenerateRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Rate limit exceeded for AI workflow generation (max 10 requests/minute).',
    details: [],
  },
});

export const aiDiagnoseRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Rate limit exceeded for AI diagnosis (max 15 requests/minute).',
    details: [],
  },
});
