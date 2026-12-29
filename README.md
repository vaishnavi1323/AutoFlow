# AutoFlow — Workflow Automation Platform (v1.1)

A fault-tolerant, AI-assisted workflow automation engine with a visual drag-and-drop node canvas (`@xyflow/react`), Redis/BullMQ background processing, HMAC-SHA256 webhook security, idempotency locks, a Dead-Letter Queue (DLQ), and a Gemini-powered **AI Workflow Builder** + **AI Failure Doctor**.

## Architecture

- **`backend/`** — Express.js REST API, Mongoose models, BullMQ queues (`workflow-executions`, `workflow-dlq`), background worker with step-resume retry logic, SSRF guard, secret redaction, and `@google/genai` AI services.
- **`frontend/`** — React 18 (Vite) + Tailwind CSS + `@xyflow/react` 3-pane visual canvas, floating AI prompt bar, in-browser SubtleCrypto HMAC webhook tester modal, execution log inspector drawer, and DLQ replay console.
- **`docker-compose.yml`** — Local MongoDB 7 + Redis 7 services.

## Local Quick Start

### 1. Start MongoDB & Redis

Option A — Docker Compose (recommended):
```bash
docker compose up -d
```

Option B — Free Cloud Tier:
Set `MONGODB_URI` to your **MongoDB Atlas (M0)** connection string and `REDIS_URL` to your **Upstash Redis** URL (`rediss://...`) in `backend/.env`.

### 2. Configure & Run Backend

```bash
cd backend
npm install
# Edit .env to set GEMINI_API_KEY (optional for non-AI features) and JWT_SECRET
npm run dev
```

API listens on `http://localhost:5000` (health check: `GET /api/health`).  
The BullMQ background worker starts automatically inside `server.js` (`RUN_WORKER=true`) for single-container free-tier deployment on Render.

### 3. Configure & Run Frontend

```bash
cd frontend
npm install
npm run dev
```

Client runs on `http://localhost:5173`.

## Running Tests & Production Build

```bash
# Backend unit tests
cd backend && npm test

# Frontend production build
cd frontend && npm run build
```

## Key Features Implemented

- **Auth & Tenant Isolation**: JWT auth with `bcryptjs` (10 rounds) and strict `userId` scoping on every protected route.
- **Visual Node Canvas (`@xyflow/react`)**: 3-pane builder (`NodePalette` / `WorkflowCanvas` / `NodeConfigPanel`) enforcing 1 Trigger, 1–3 Actions, and a strict linear chain with no cycles or branching. Persists `canvasLayout`.
- **HMAC-SHA256 Webhook Ingestion**: `POST /api/hooks/:workflowId` captures `req.rawBody` (256kb cap) and validates `X-Webhook-Signature` using timing-safe comparison. Disabled workflows return `403`.
- **Atomic Redis Idempotency**: `SET idempotency:{workflowId}:{key} {executionId} NX EX 86400`. Duplicate keys return `200 OK { duplicate: true, executionId }`.
- **Step-Resume Worker & Retries**: BullMQ exponential backoff (5s → 10s → 20s, 3 attempts). Completed steps persist `currentStep` so retries never re-run earlier steps (e.g., never re-sending Step 1's email if Step 2 fails).
- **Scheduled Triggers**: Repeatable BullMQ cron jobs added/removed automatically on create, update, toggle, and delete.
- **Action Executors**:
  - `HTTP_REQUEST` — `{{trigger.payload.*}}` interpolation, SSRF protection (blocks localhost/private/metadata IPs unless `ALLOW_PRIVATE_URLS=true`).
  - `SEND_EMAIL` — Supports Resend HTTP API (`RESEND_API_KEY`), SMTP (`SMTP_HOST`), or auto-provisioned Ethereal test account in development.
  - `DELAY` — Inline wait for ≤ 15s, non-blocking BullMQ delayed reschedule for > 15s.
- **AI Workflow Builder** (`POST /api/ai/generate-workflow`): Rate-limited (10 req/min), converts plain-English prompts into Zod-validated workflow JSON and auto-lays it out on the canvas.
- **DLQ & AI Failure Doctor** (`POST /api/executions/:execId/diagnose`): Masks `Authorization`, `x-api-key`, `Cookie`, and `webhookSecret` as `[REDACTED]` before calling `gemini-2.5-flash`, caches diagnosis in MongoDB, and supports one-click Replay linked via `parentExecutionId`.

## Free-Tier Deployment

- **Database**: MongoDB Atlas M0
- **Queue/Cache**: Upstash Redis (`rediss://...`)
- **Backend API + Worker**: Render Web Service (`npm start`, with `RUN_WORKER=true`, set `RESEND_API_KEY` for outbound email)
- **Frontend**: Vercel (`npm run build`, output `dist`, set `VITE_API_BASE_URL=https://<your-render-url>/api`)
