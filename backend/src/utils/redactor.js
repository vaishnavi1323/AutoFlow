const SENSITIVE_KEY_PATTERNS = [
  /^authorization$/i,
  /^proxy-authorization$/i,
  /^x-api-key$/i,
  /^api-key$/i,
  /^apikey$/i,
  /^cookie$/i,
  /^set-cookie$/i,
  /^webhooksecret$/i,
  /^webhook[-_]?secret$/i,
  /^x-webhook-signature$/i,
  /^secret$/i,
  /^password$/i,
  /^token$/i,
  /^access[-_]?token$/i,
  /^refresh[-_]?token$/i,
  /^bearer$/i,
];

function isSensitiveKey(key) {
  return SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(String(key)));
}

/**
 * Recursively redacts sensitive headers, tokens, and secrets before sending context to AI.
 */
export function redactSensitiveData(value, seen = new WeakSet()) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    // Also redact inline whsec_ secrets or Bearer tokens
    return value
      .replace(/whsec_[a-f0-9]{16,}/gi, '[REDACTED]')
      .replace(/Bearer\s+[A-Za-z0-9._\-+/=]{10,}/gi, 'Bearer [REDACTED]');
  }
  if (typeof value !== 'object') return value;
  if (value instanceof Date) return value.toISOString();
  if (seen.has(value)) return '[CIRCULAR]';
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item, seen));
  }

  const redacted = {};
  for (const [key, val] of Object.entries(value)) {
    if (isSensitiveKey(key)) {
      redacted[key] = '[REDACTED]';
    } else {
      redacted[key] = redactSensitiveData(val, seen);
    }
  }
  return redacted;
}
