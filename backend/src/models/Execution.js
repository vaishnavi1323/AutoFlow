import mongoose from 'mongoose';

const aiDiagnosisSchema = new mongoose.Schema(
  {
    rootCause: { type: String, default: '' },
    explanation: { type: String, default: '' },
    suggestedFix: { type: String, default: '' },
    patchedStepOrder: { type: Number, default: null },
    patchedActionConfig: { type: mongoose.Schema.Types.Mixed, default: null },
    diagnosedAt: { type: Date, default: null },
  },
  { _id: false }
);

const executionSchema = new mongoose.Schema(
  {
    workflowId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workflow',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    triggerType: {
      type: String,
      required: true,
      enum: ['WEBHOOK', 'SCHEDULE', 'MANUAL_REPLAY'],
    },
    idempotencyKey: {
      type: String,
      default: null,
    },
    triggerPayload: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    status: {
      type: String,
      required: true,
      enum: ['QUEUED', 'RUNNING', 'RETRYING', 'SUCCESS', 'FAILED', 'DLQ'],
      default: 'QUEUED',
      index: true,
    },
    currentStep: {
      type: Number,
      default: 0,
      min: 0,
      max: 3,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    maxAttempts: {
      type: Number,
      default: 3,
    },
    errorMessage: {
      type: String,
      default: '',
    },
    parentExecutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Execution',
      default: null,
    },
    aiDiagnosis: {
      type: aiDiagnosisSchema,
      default: null,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    durationMs: {
      type: Number,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
    collection: 'executions',
  }
);

executionSchema.index(
  { workflowId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);
executionSchema.index({ workflowId: 1, createdAt: -1 });
executionSchema.index({ userId: 1, status: 1, createdAt: -1 });

export const Execution = mongoose.model('Execution', executionSchema);
