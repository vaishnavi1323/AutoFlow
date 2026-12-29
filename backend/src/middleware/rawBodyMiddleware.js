import express from 'express';

/**
 * Captures exact raw bytes in req.rawBody before JSON parsing for HMAC-SHA256 verification.
 * Caps webhook payloads at 256kb as required by security guardrails.
 */
export const webhookJsonParser = express.json({
  limit: '256kb',
  verify: (req, _res, buf) => {
    req.rawBody = Buffer.from(buf);
  },
});

export function ensureRawBody(req, _res, next) {
  if (!req.rawBody) {
    req.rawBody = Buffer.alloc(0);
  }
  next();
}
