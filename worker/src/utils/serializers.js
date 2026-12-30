function safeJsonParse(raw, fallback) {
  if (raw === null || raw === undefined || raw === '') return fallback;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function serializeUser(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeWorkflow(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    userId: row.user_id,
    name: row.name,
    description: row.description || '',
    isEnabled: Boolean(row.is_enabled),
    webhookSecret: row.webhook_secret,
    trigger: safeJsonParse(row.trigger_json, { type: 'WEBHOOK', config: {} }),
    actions: safeJsonParse(row.actions_json, []),
    canvasLayout: safeJsonParse(row.canvas_layout_json, { nodes: [], edges: [] }),
    setupNotes: safeJsonParse(row.setup_notes_json, {
      summary: '',
      requiredFields: [],
      checklist: [],
      customNotes: '',
    }),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeExecution(row, populatedWorkflow = null) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    workflowId: populatedWorkflow || row.workflow_id,
    userId: row.user_id,
    triggerType: row.trigger_type,
    triggerPayload: safeJsonParse(row.trigger_payload_json, {}),
    idempotencyKey: row.idempotency_key || null,
    status: row.status,
    currentStep: row.current_step ?? 0,
    stepOutputs: safeJsonParse(row.step_outputs_json, {}),
    attempts: row.attempts ?? 0,
    maxAttempts: row.max_attempts ?? 3,
    lastError: row.last_error || null,
    durationMs: row.duration_ms ?? null,
    parentExecutionId: row.parent_execution_id || null,
    aiDiagnosis: safeJsonParse(row.ai_diagnosis_json, null),
    startedAt: row.started_at || null,
    completedAt: row.completed_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeLog(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    executionId: row.execution_id,
    workflowId: row.workflow_id,
    stepOrder: row.step_order,
    actionType: row.action_type,
    actionName: row.action_name,
    attemptNumber: row.attempt_number,
    status: row.status,
    input: safeJsonParse(row.input_json, null),
    output: safeJsonParse(row.output_json, null),
    errorMessage: row.error_message || null,
    durationMs: row.duration_ms ?? null,
    timestamp: row.timestamp,
  };
}
