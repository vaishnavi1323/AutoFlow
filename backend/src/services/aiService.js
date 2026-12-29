import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { redactSensitiveData } from '../utils/redactor.js';
import {
  aiDiagnosisOutputSchema,
  aiWorkflowDraftSchema,
  formatZodErrors,
} from '../utils/validators.js';

function getGeminiClient() {
  if (!env.geminiApiKey) {
    throw new AppError(
      'GEMINI_API_KEY is not configured on the server. Add it to backend/.env to enable AI features.',
      503
    );
  }
  return new GoogleGenAI({ apiKey: env.geminiApiKey });
}

const FALLBACK_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.8-flash'];
const unavailableModels = new Set();
const MODEL_TIMEOUT_MS = 10000;

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`Timeout after ${ms}ms on ${label}`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function parseFriendlyAiError(err) {
  const raw = err?.message || 'AI request failed';
  try {
    const parsed = JSON.parse(raw);
    const code = parsed?.error?.code || err?.status;
    const msg = parsed?.error?.message || raw;
    if (code === 503) {
      return new AppError(
        'Gemini is temporarily busy (high demand). Please try again in a few seconds.',
        503
      );
    }
    if (code === 429) {
      return new AppError('Gemini API rate limit reached. Please wait a moment and try again.', 429);
    }
    return new AppError(msg, code >= 400 && code < 600 ? code : 502);
  } catch {
    if (raw.includes('503') || raw.toUpperCase().includes('UNAVAILABLE')) {
      return new AppError(
        'Gemini is temporarily busy (high demand). Please try again in a few seconds.',
        503
      );
    }
    if (raw.includes('Timeout after')) {
      return new AppError('Gemini took too long to respond. Please try again.', 504);
    }
    return new AppError(raw, 502);
  }
}

function isModelNotFoundError(err) {
  const text = `${err?.status || ''} ${err?.message || ''}`.toUpperCase();
  return text.includes('404') || text.includes('NOT_FOUND') || text.includes('NO LONGER AVAILABLE');
}

async function generateWithFallback(ai, request) {
  const candidates = [
    env.geminiModel,
    ...FALLBACK_MODELS.filter((m) => m !== env.geminiModel),
  ].filter((m) => !unavailableModels.has(m));

  const list = candidates.length > 0 ? candidates : FALLBACK_MODELS;

  // Race the first batch of fast models in parallel so the fastest healthy model wins immediately
  const raceWaves = [list.slice(0, 2), list.slice(2)];
  let lastErr = null;

  for (const wave of raceWaves) {
    if (wave.length === 0) continue;
    try {
      const result = await Promise.any(
        wave.map((model) =>
          withTimeout(
            ai.models.generateContent({ ...request, model }),
            MODEL_TIMEOUT_MS,
            model
          ).catch((err) => {
            if (isModelNotFoundError(err)) {
              unavailableModels.add(model);
            }
            console.warn(`[AI] Model "${model}" failed (${err?.status || err?.message?.slice(0, 40)}).`);
            throw err;
          })
        )
      );
      return result;
    } catch (aggErr) {
      const errs = aggErr?.errors || [aggErr];
      lastErr = errs[errs.length - 1] || aggErr;
    }
  }

  throw parseFriendlyAiError(lastErr);
}

function extractJsonObject(text) {
  if (!text || typeof text !== 'string') {
    throw new Error('AI returned an empty response');
  }
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
}

/**
 * Generates a Zod-validated AutoFlow workflow draft JSON from a plain-English prompt.
 */
export async function generateWorkflowFromPrompt(prompt) {
  const ai = getGeminiClient();

  const systemInstruction = `You are AutoFlow's workflow architect. Convert the user's plain-English automation request into a strict JSON object matching this schema:

{
  "name": "Short workflow name (max 100 chars)",
  "description": "Brief 1-sentence summary",
  "trigger": {
    "type": "WEBHOOK" | "SCHEDULE",
    "config": {
      "cronExpression": "5-field cron if SCHEDULE, otherwise empty string",
      "timezone": "UTC"
    }
  },
  "actions": [
    {
      "stepOrder": 1,
      "type": "DELAY",
      "name": "Wait 5s",
      "config": { "delaySeconds": 5 }
    }
  ],
  "setupNotes": {
    "summary": "Brief plain-English note on what the user must enter before enabling",
    "requiredFields": ["email", "name"],
    "checklist": [
      { "label": "Replace any placeholder URL with your real webhook/API endpoint", "done": false },
      { "label": "Send the required JSON keys from your website backend", "done": false }
    ]
  }
}

Every action object MUST include ALL 4 fields: "stepOrder" (1..3), "type" ("HTTP_REQUEST" | "SEND_EMAIL" | "DELAY"), "name" (short string, e.g. "Send Welcome Email"), and "config":
- For HTTP_REQUEST: { "url": "https://...", "method": "GET"|"POST"|"PUT", "headers": {}, "bodyTemplate": "JSON string with optional {{trigger.payload.field}}", "timeoutMs": 5000 }
- For SEND_EMAIL: { "to": "email or {{trigger.payload.email}}", "subject": "...", "body": "..." }
- For DELAY: { "delaySeconds": integer between 1 and 300 }

Rules:
- Return ONLY valid JSON (no markdown, no commentary).
- Include strictly 1 trigger and between 1 and 3 actions with sequential stepOrder (1..N).
- For Discord/Slack webhooks mentioned without a URL, use placeholder "https://discord.com/api/webhooks/YOUR_WEBHOOK_ID/YOUR_TOKEN" or "https://hooks.slack.com/services/YOUR/WEBHOOK/URL".
- Use {{trigger.payload.email}}, {{trigger.payload.name}}, etc. when referencing webhook data.
- Keep action names short and descriptive (e.g., "Wait 10s", "Send Welcome Email", "Post to Discord").`;

  const response = await generateWithFallback(ai, {
    contents: `${systemInstruction}\n\nUser prompt: ${prompt}`,
    config: {
      responseMimeType: 'application/json',
      temperature: 0.2,
    },
  });

  let parsed;
  try {
    parsed = extractJsonObject(response.text);
  } catch (err) {
    throw new AppError(`AI returned invalid JSON: ${err.message}`, 502);
  }

  // Normalize stepOrder and name defensively if Gemini omitted them
  if (parsed && Array.isArray(parsed.actions)) {
    const defaultNames = {
      HTTP_REQUEST: 'HTTP Request',
      SEND_EMAIL: 'Send Email',
      DELAY: 'Delay',
    };
    parsed.actions = parsed.actions.slice(0, 3).map((action, idx) => ({
      ...action,
      stepOrder: idx + 1,
      name:
        (typeof action?.name === 'string' && action.name.trim()) ||
        (action?.type === 'DELAY' && action?.config?.delaySeconds
          ? `Wait ${action.config.delaySeconds}s`
          : defaultNames[action?.type] || `Step ${idx + 1}`),
    }));
  }

  // Normalize setupNotes defensively
  if (parsed && parsed.setupNotes && Array.isArray(parsed.setupNotes.checklist)) {
    parsed.setupNotes.checklist = parsed.setupNotes.checklist
      .slice(0, 10)
      .map((item) =>
        typeof item === 'string'
          ? { label: item.trim(), done: false }
          : { label: String(item?.label || '').trim(), done: Boolean(item?.done) }
      )
      .filter((item) => item.label);
  }

  const validation = aiWorkflowDraftSchema.safeParse(parsed);
  if (!validation.success) {
    throw new AppError(
      'AI-generated workflow failed schema validation. Try rephrasing your prompt.',
      502,
      formatZodErrors(validation.error)
    );
  }

  return validation.data;
}

/**
 * Diagnoses a failed / DLQ execution with secret redaction before calling Gemini.
 */
export async function diagnoseFailedExecution({ execution, workflow, logs }) {
  const ai = getGeminiClient();

  const sanitizedContext = redactSensitiveData({
    workflow: {
      name: workflow?.name,
      trigger: workflow?.trigger,
      actions: workflow?.actions,
    },
    execution: {
      id: String(execution._id),
      status: execution.status,
      triggerType: execution.triggerType,
      triggerPayload: execution.triggerPayload,
      attempts: execution.attempts,
      maxAttempts: execution.maxAttempts,
      currentStep: execution.currentStep,
      errorMessage: execution.errorMessage,
    },
    logs: logs.map((log) => ({
      stepOrder: log.stepOrder,
      actionType: log.actionType,
      actionName: log.actionName,
      attemptNumber: log.attemptNumber,
      status: log.status,
      resolvedInput: log.resolvedInput,
      output: log.output,
      errorMessage: log.errorMessage,
      durationMs: log.durationMs,
    })),
  });

  const prompt = `You are AutoFlow's AI Failure Doctor. Analyze the failed workflow execution below and diagnose why it ended up in the Dead-Letter Queue (DLQ).

Sensitive fields have already been masked as [REDACTED]. Do NOT guess or invent real secret values.

Return ONLY valid JSON matching this exact schema:
{
  "rootCause": "Concise 1-sentence technical root cause",
  "explanation": "Clear plain-English explanation (2-4 sentences) of what failed, at which step, and why retries did not succeed",
  "suggestedFix": "Concrete, actionable steps the user should take before clicking Replay",
  "patchedStepOrder": 1 (integer 1..3 of the failing step, or null if unclear),
  "patchedActionConfig": null or an object with suggested updated config keys ONLY for that failing step
}

Execution context JSON:
${JSON.stringify(sanitizedContext, null, 2)}`;

  const response = await generateWithFallback(ai, {
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      temperature: 0.1,
    },
  });

  let parsed;
  try {
    parsed = extractJsonObject(response.text);
  } catch (err) {
    throw new AppError(`AI Failure Doctor returned invalid JSON: ${err.message}`, 502);
  }

  const validation = aiDiagnosisOutputSchema.safeParse(parsed);
  if (!validation.success) {
    throw new AppError(
      'AI Failure Doctor output failed schema validation',
      502,
      formatZodErrors(validation.error)
    );
  }

  return {
    ...validation.data,
    diagnosedAt: new Date(),
  };
}
