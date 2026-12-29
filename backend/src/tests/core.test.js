import test from 'node:test';
import assert from 'node:assert/strict';

import { interpolateString, interpolateValue } from '../utils/templateParser.js';
import {
  computeHmacSignature,
  generateWebhookSecret,
  verifyHmacSignature,
} from '../utils/hmacValidator.js';
import { isPrivateIp, validateOutboundUrl } from '../utils/urlValidator.js';
import { redactSensitiveData } from '../utils/redactor.js';
import {
  aiDiagnosisOutputSchema,
  workflowCreateSchema,
} from '../utils/validators.js';

test('templateParser interpolates nested fields and replaces missing tokens with ""', () => {
  const ctx = {
    trigger: {
      payload: {
        user: { name: 'Ada', email: 'ada@example.com' },
        items: [{ sku: 'A-1' }],
        meta: { plan: 'pro' },
      },
    },
  };

  assert.equal(
    interpolateString('Hello {{trigger.payload.user.name}} <{{trigger.payload.user.email}}>', ctx),
    'Hello Ada <ada@example.com>'
  );
  assert.equal(interpolateString('Missing: "{{trigger.payload.nope.field}}"', ctx), 'Missing: ""');
  assert.equal(interpolateString('Item: {{trigger.payload.items.0.sku}}', ctx), 'Item: A-1');
  assert.equal(interpolateString('Meta: {{trigger.payload.meta}}', ctx), 'Meta: {"plan":"pro"}');
  assert.deepEqual(
    interpolateValue({ 'x-user': '{{trigger.payload.user.name}}' }, ctx),
    { 'x-user': 'Ada' }
  );
});

test('hmacValidator verifies exact rawBody signatures timing-safely', () => {
  const secret = generateWebhookSecret();
  assert.ok(secret.startsWith('whsec_') && secret.length === 70);

  const rawBody = Buffer.from('{"event":"signup","email":"ada@example.com"}');
  const sig = computeHmacSignature(rawBody, secret);

  assert.equal(verifyHmacSignature(rawBody, secret, sig), true);
  assert.equal(verifyHmacSignature(rawBody, secret, `sha256=${sig}`), true);
  // Tampered body must fail
  assert.equal(verifyHmacSignature(Buffer.from('{"event":"tampered"}'), secret, sig), false);
  // Wrong/malformed signature must fail
  assert.equal(verifyHmacSignature(rawBody, secret, '0'.repeat(64)), false);
  assert.equal(verifyHmacSignature(rawBody, secret, 'not-hex'), false);
  assert.equal(verifyHmacSignature(rawBody, secret, undefined), false);
});

test('urlValidator blocks SSRF targets and private IPs', async () => {
  assert.equal(isPrivateIp('127.0.0.1'), true);
  assert.equal(isPrivateIp('10.0.0.5'), true);
  assert.equal(isPrivateIp('172.16.0.1'), true);
  assert.equal(isPrivateIp('192.168.1.10'), true);
  assert.equal(isPrivateIp('169.254.169.254'), true);
  assert.equal(isPrivateIp('::1'), true);
  assert.equal(isPrivateIp('8.8.8.8'), false);

  await assert.rejects(
    () => validateOutboundUrl('http://localhost:5000/internal', { allowPrivate: false }),
    /SSRF/
  );
  await assert.rejects(
    () => validateOutboundUrl('http://127.0.0.1:6379/', { allowPrivate: false }),
    /SSRF/
  );
  await assert.rejects(
    () => validateOutboundUrl('http://169.254.169.254/latest/meta-data', { allowPrivate: false }),
    /SSRF/
  );
  await assert.rejects(
    () => validateOutboundUrl('ftp://example.com/file', { allowPrivate: false }),
    /Unsupported URL protocol/
  );

  // Explicit local dev override
  const allowed = await validateOutboundUrl('http://localhost:5000/test', { allowPrivate: true });
  assert.equal(allowed, 'http://localhost:5000/test');
});

test('redactor masks secret headers and inline tokens', () => {
  const input = {
    headers: {
      Authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.secretpayload.sig',
      'x-api-key': 'super-secret-key',
      Cookie: 'session=abc123',
      'Content-Type': 'application/json',
    },
    webhookSecret: 'whsec_0123456789abcdef0123456789abcdef',
    note: 'Token was Bearer abcdefghijklmno and whsec_0123456789abcdef0123456789abcdef',
  };

  const out = redactSensitiveData(input);
  assert.equal(out.headers.Authorization, '[REDACTED]');
  assert.equal(out.headers['x-api-key'], '[REDACTED]');
  assert.equal(out.headers.Cookie, '[REDACTED]');
  assert.equal(out.headers['Content-Type'], 'application/json');
  assert.equal(out.webhookSecret, '[REDACTED]');
  assert.ok(!out.note.includes('abcdefghijklmno'));
  assert.ok(!out.note.includes('whsec_'));
});

test('validators enforce workflow invariants', () => {
  const valid = workflowCreateSchema.safeParse({
    name: 'Welcome Flow',
    trigger: { type: 'WEBHOOK' },
    actions: [
      {
        stepOrder: 1,
        type: 'DELAY',
        name: 'Wait 5s',
        config: { delaySeconds: 5 },
      },
      {
        stepOrder: 2,
        type: 'SEND_EMAIL',
        name: 'Welcome Email',
        config: {
          to: '{{trigger.payload.email}}',
          subject: 'Welcome',
          body: 'Hi there!',
        },
      },
    ],
  });
  assert.equal(valid.success, true);

  // Reject > 3 actions
  const tooMany = workflowCreateSchema.safeParse({
    name: 'Too Big',
    trigger: { type: 'WEBHOOK' },
    actions: [1, 2, 3, 4].map((i) => ({
      stepOrder: i,
      type: 'DELAY',
      name: `Wait ${i}`,
      config: { delaySeconds: 1 },
    })),
  });
  assert.equal(tooMany.success, false);

  // Reject non-sequential stepOrder
  const badOrder = workflowCreateSchema.safeParse({
    name: 'Bad Order',
    trigger: { type: 'WEBHOOK' },
    actions: [
      { stepOrder: 1, type: 'DELAY', name: 'A', config: { delaySeconds: 1 } },
      { stepOrder: 3, type: 'DELAY', name: 'B', config: { delaySeconds: 1 } },
    ],
  });
  assert.equal(badOrder.success, false);

  // Reject invalid schedule cron
  const badCron = workflowCreateSchema.safeParse({
    name: 'Bad Cron',
    trigger: { type: 'SCHEDULE', config: { cronExpression: 'invalid' } },
    actions: [{ stepOrder: 1, type: 'DELAY', name: 'Wait', config: { delaySeconds: 1 } }],
  });
  assert.equal(badCron.success, false);

  // AI diagnosis schema
  const diag = aiDiagnosisOutputSchema.safeParse({
    rootCause: 'HTTP 404 from endpoint',
    explanation: 'The target webhook URL returned 404 on all 3 attempts.',
    suggestedFix: 'Update the URL and click Replay.',
    patchedActionConfig: { url: 'https://example.com/fixed' },
  });
  assert.equal(diag.success, true);
});
