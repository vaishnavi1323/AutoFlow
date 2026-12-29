import crypto from 'crypto';

/**
 * Generates a new webhook signing secret prefixed with whsec_.
 */
export function generateWebhookSecret() {
  return `whsec_${crypto.randomBytes(32).toString('hex')}`;
}

/**
 * Computes HMAC-SHA256 hex digest for a raw body Buffer or string.
 */
export function computeHmacSignature(rawBody, secret) {
  const payload = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody || ''), 'utf8');
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

/**
 * Timing-safe verification of X-Webhook-Signature header against computed HMAC-SHA256.
 * Accepts either "<hex>" or "sha256=<hex>".
 */
export function verifyHmacSignature(rawBody, secret, providedSignature) {
  if (!secret || !providedSignature || typeof providedSignature !== 'string') {
    return false;
  }
  const normalized = providedSignature.trim().replace(/^sha256=/i, '');
  if (!/^[a-f0-9]{64}$/i.test(normalized)) {
    return false;
  }
  const expected = computeHmacSignature(rawBody, secret);
  const expectedBuf = Buffer.from(expected, 'hex');
  const providedBuf = Buffer.from(normalized, 'hex');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}
