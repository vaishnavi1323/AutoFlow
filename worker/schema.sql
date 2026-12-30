-- AutoFlow Cloudflare D1 (SQLite) Schema
-- Run locally:  npm run db:init:local
-- Run remote:   npm run db:init:remote

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workflows (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_enabled INTEGER NOT NULL DEFAULT 1,
  webhook_secret TEXT NOT NULL,
  trigger_json TEXT NOT NULL,
  actions_json TEXT NOT NULL,
  canvas_layout_json TEXT NOT NULL DEFAULT '{"nodes":[],"edges":[]}',
  setup_notes_json TEXT NOT NULL DEFAULT '{"summary":"","requiredFields":[],"checklist":[],"customNotes":""}',
  last_cron_minute TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_workflows_user ON workflows(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_workflows_enabled ON workflows(is_enabled);

CREATE TABLE IF NOT EXISTS executions (
  id TEXT PRIMARY KEY,
  workflow_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  trigger_type TEXT NOT NULL,
  trigger_payload_json TEXT NOT NULL DEFAULT '{}',
  idempotency_key TEXT,
  status TEXT NOT NULL DEFAULT 'QUEUED',
  current_step INTEGER NOT NULL DEFAULT 0,
  step_outputs_json TEXT NOT NULL DEFAULT '{}',
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  last_error TEXT,
  duration_ms INTEGER,
  parent_execution_id TEXT,
  ai_diagnosis_json TEXT,
  started_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (workflow_id) REFERENCES workflows(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_executions_user_created ON executions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_executions_wf_created ON executions(workflow_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_executions_user_status ON executions(user_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_executions_wf_idempotency
  ON executions(workflow_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS execution_logs (
  id TEXT PRIMARY KEY,
  execution_id TEXT NOT NULL,
  workflow_id TEXT NOT NULL,
  step_order INTEGER NOT NULL,
  action_type TEXT NOT NULL,
  action_name TEXT NOT NULL,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL,
  input_json TEXT,
  output_json TEXT,
  error_message TEXT,
  duration_ms INTEGER,
  timestamp TEXT NOT NULL,
  FOREIGN KEY (execution_id) REFERENCES executions(id) ON DELETE CASCADE,
  FOREIGN KEY (workflow_id) REFERENCES workflows(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_logs_execution ON execution_logs(execution_id, step_order ASC, attempt_number ASC, timestamp ASC);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  key TEXT PRIMARY KEY,
  execution_id TEXT,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_idem_expires ON idempotency_keys(expires_at);
