import { redactSensitiveData } from '../utils/redactor.js';
import {
  aiDiagnosisOutputSchema,
  aiWorkflowDraftSchema,
  formatZodErrors,
} from '../utils/validators.js';

const FALLBACK_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.8-flash'];
const unavailableModels = new Set();
const MODEL_TIMEOUT_MS = 10000;

class HttpError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.status = status;
  }
}

async function callGeminiModel(apiKey, model, promptText, temperature = 0.2) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MODEL_TIMEOUT_MS);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature,
        },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || `Gemini HTTP ${res.status}`;
      if (res.status === 404 || msg.toUpperCase().includes('NO LONGER AVAILABLE')) {
        unavailableModels.add(model);
      }
      throw new HttpError(msg, res.status);
    }
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!text) throw new HttpError('Gemini returned an empty response', 502);
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function generateWithRace(env, promptText, temperature = 0.2) {
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new HttpError(
      'GEMINI_API_KEY is not configured. Run `wrangler secret put GEMINI_API_KEY` to enable AI features.',
      503
    );
  }
  const preferred = env.GEMINI_MODEL || 'gemini-flash-lite-latest';
  const candidates = [preferred, ...FALLBACK_MODELS.filter((m) => m !== preferred)].filter(
    (m) => !unavailableModels.has(m)
  );
  const list = candidates.length > 0 ? candidates : FALLBACK_MODELS;
  const waves = [list.slice(0, 2), list.slice(2)];
  let lastErr = null;

  for (const wave of waves) {
    if (wave.length === 0) continue;
    try {
      return await Promise.any(
        wave.map((model) => callGeminiModel(apiKey, model, promptText, temperature))
      );
    } catch (aggErr) {
      const errs = aggErr?.errors || [aggErr];
      lastErr = errs[errs.length - 1] || aggErr;
    }
  }

  const code = lastErr?.status;
  if (code === 503) {
    throw new HttpError('Gemini is temporarily busy. Please try again in a few seconds.', 503);
  }
  if (code === 429) {
    throw new HttpError('Gemini API rate limit reached. Please wait a moment and try again.', 429);
  }
  if (lastErr?.name === 'AbortError') {
    throw new HttpError('Gemini took too long to respond. Please try again.', 504);
  }
  throw new HttpError(lastErr?.message || 'AI request failed', code >= 400 && code < 600 ? code : 502);
}

function extractJsonObject(text) {
  const trimmed = String(text || '').trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return JSON.parse(fence ? fence[1].trim() : trimmed);
}

function normalizeDraft(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  const actions = Array.isArray(raw.actions) ? raw.actions : [];
  const normalizedActions = actions.slice(0, 3).map((a, idx) => {
    const type = a?.type;
    const defaultName =
      type === 'HTTP_REQUEST'
        ? `HTTP Request ${idx + 1}`
        : type === 'SEND_EMAIL'
          ? 'Send Email'
          : 'Delay';
    return {
      ...a,
      stepOrder: idx + 1,
      name: String(a?.name || defaultName).trim().slice(0, 80) || defaultName,
      config: a?.config || {},
    };
  });

  const notes = raw.setupNotes && typeof raw.setupNotes === 'object' ? raw.setupNotes : {};
  const checklist = Array.isArray(notes.checklist)
    ? notes.checklist
        .map((item) =>
          typeof item === 'string'
            ? { label: item.slice(0, 200), done: false }
            : { label: String(item?.label || '').trim().slice(0, 200), done: Boolean(item?.done) }
        )
        .filter((i) => i.label)
    : [];

  return {
    ...raw,
    name: String(raw.name || 'Untitled AI Workflow').trim().slice(0, 100),
    description: String(raw.description || '').trim().slice(0, 500),
    actions: normalizedActions,
    setupNotes: {
      summary: String(notes.summary || '').trim().slice(0, 500),
      requiredFields: Array.isArray(notes.requiredFields)
        ? notes.requiredFields.map((s) => String(s).trim()).filter(Boolean).slice(0, 20)
        : [],
      checklist: checklist.slice(0, 20),
      customNotes: '',
    },
  };
}

export async function generateWorkflowFromPrompt(env, prompt) {
  const systemInstruction = `You are AutoFlow's workflow architect. Convert the user's plain-English automation request into a strict JSON object matching this schema:

{
  "name": "Short workflow name (max 100 chars)",
  "description": "Brief 1-sentence summary",
  "trigger": {
    "type": "WEBHOOK" | "SCHEDULE",
    "config": { "cronExpression": "5-field cron if SCHEDULE, otherwise empty string", "timezone": "UTC" }
  },
  "actions": [
    { "stepOrder": 1, "type": "DELAY", "name": "Wait 5s", "config": { "delaySeconds": 5 } }
  ],
  "setupNotes": {
    "summary": "Brief plain-English note on what the user must enter before enabling",
    "requiredFields": ["email", "name"],
    "checklist": [
      { "label": "Replace any placeholder URL with your real webhook/API endpoint", "done": false }
    ]
  }
}

Every action MUST include ALL 4 fields: "stepOrder" (1..3), "type" ("HTTP_REQUEST" | "SEND_EMAIL" | "DELAY"), "name", and "config":
- HTTP_REQUEST: { "url": "https://...", "method": "GET"|"POST"|"PUT", "headers": {}, "bodyTemplate": "JSON string", "timeoutMs": 5000 }
- SEND_EMAIL: { "to": "email or {{trigger.payload.email}}", "subject": "...", "body": "..." }
- DELAY: { "delaySeconds": integer 1..300 }

Rules: Return ONLY valid JSON. Strictly 1 trigger and 1 to 3 sequential actions. Use {{trigger.payload.field}} for webhook variables.`;

  const text = await generateWithRace(env, `${systemInstruction}\n\nUser prompt: ${prompt}`, 0.2);
  let parsed;
  try {
    parsed = normalizeDraft(extractJsonObject(text));
  } catch (err) {
    throw new HttpError(`AI returned invalid JSON: ${err.message}`, 502);
  }
  const validated = aiWorkflowDraftSchema.safeParse(parsed);
  if (!validated.success) {
    const details = formatZodErrors(validated.error)
      .map((d) => `${d.path}: ${d.message}`)
      .join('; ');
    throw new HttpError(`AI draft did not match workflow rules: ${details}`, 502);
  }
  return validated.data;
}

export async function diagnoseFailedExecution(env, { execution, workflow, logs }) {
  const safeContext = redactSensitiveData({
    workflow: workflow
      ? {
          name: workflow.name,
          trigger: workflow.trigger,
          actions: workflow.actions,
        }
      : null,
    execution: {
      id: execution._id,
      status: execution.status,
      attempts: execution.attempts,
      lastError: execution.lastError,
      triggerPayload: execution.triggerPayload,
    },
    logs: (logs || []).slice(-12).map((l) => ({
      stepOrder: l.stepOrder,
      actionType: l.actionType,
      actionName: l.actionName,
      attemptNumber: l.attemptNumber,
      status: l.status,
      input: l.input,
      output: l.output,
      errorMessage: l.errorMessage,
    })),
  });

  const promptText = `You are AutoFlow's AI Failure Doctor. Analyze this redacted failed workflow execution and return ONLY valid JSON matching:
{
  "rootCause": "Concise 1-sentence technical root cause (max 400 chars)",
  "explanation": "Plain-English explanation of what went wrong and why retries exhausted (max 1500 chars)",
  "suggestedFix": "Clear actionable fix instructions for the user (max 1500 chars)",
  "patchedConfig": { ...optional partial config patch for the failed action... } | null,
  "patchedStepOrder": 1 | 2 | 3 | null
}

Execution data (redacted):
${JSON.stringify(safeContext, null, 2)}`;

  const text = await generateWithRace(env, promptText, 0.15);
  let parsed;
  try {
    parsed = extractJsonObject(text);
  } catch (err) {
    throw new HttpError(`AI diagnosis returned invalid JSON: ${err.message}`, 502);
  }
  const validated = aiDiagnosisOutputSchema.safeParse(parsed);
  if (!validated.success) {
    throw new HttpError('AI diagnosis response did not match expected schema.', 502);
  }
  return {
    ...validated.data,
    diagnosedAt: new Date().toISOString(),
  };
}
