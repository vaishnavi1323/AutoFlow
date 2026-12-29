import mongoose from 'mongoose';

const executionLogSchema = new mongoose.Schema(
  {
    executionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Execution',
      required: true,
      index: true,
    },
    workflowId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workflow',
      required: true,
    },
    stepOrder: {
      type: Number,
      required: true,
      min: 1,
      max: 3,
    },
    actionType: {
      type: String,
      required: true,
      enum: ['HTTP_REQUEST', 'SEND_EMAIL', 'DELAY'],
    },
    actionName: {
      type: String,
      default: '',
    },
    attemptNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    status: {
      type: String,
      required: true,
      enum: ['SUCCESS', 'FAILED'],
    },
    resolvedInput: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    output: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    errorMessage: {
      type: String,
      default: '',
    },
    durationMs: {
      type: Number,
      default: 0,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: 'execution_logs',
  }
);

executionLogSchema.index({ executionId: 1, stepOrder: 1, attemptNumber: 1 });

export const ExecutionLog = mongoose.model('ExecutionLog', executionLogSchema);
