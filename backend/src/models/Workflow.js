import crypto from 'crypto';
import mongoose from 'mongoose';

const actionSchema = new mongoose.Schema(
  {
    stepOrder: {
      type: Number,
      required: true,
      min: 1,
      max: 3,
    },
    type: {
      type: String,
      required: true,
      enum: ['HTTP_REQUEST', 'SEND_EMAIL', 'DELAY'],
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    config: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      default: {},
    },
  },
  { _id: false }
);

const workflowSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    isEnabled: {
      type: Boolean,
      default: true,
    },
    webhookSecret: {
      type: String,
      required: true,
      default: () => `whsec_${crypto.randomBytes(32).toString('hex')}`,
    },
    trigger: {
      type: {
        type: String,
        required: true,
        enum: ['WEBHOOK', 'SCHEDULE'],
      },
      config: {
        cronExpression: { type: String, default: '' },
        timezone: { type: String, default: 'UTC' },
      },
    },
    actions: {
      type: [actionSchema],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1 && arr.length <= 3,
        message: 'A workflow must contain between 1 and 3 actions.',
      },
    },
    repeatableJobKey: {
      type: String,
      default: null,
    },
    canvasLayout: {
      nodes: { type: [mongoose.Schema.Types.Mixed], default: [] },
      edges: { type: [mongoose.Schema.Types.Mixed], default: [] },
    },
    setupNotes: {
      summary: { type: String, trim: true, maxlength: 500, default: '' },
      requiredFields: { type: [String], default: [] },
      checklist: {
        type: [
          {
            label: { type: String, trim: true, maxlength: 200 },
            done: { type: Boolean, default: false },
          },
        ],
        default: [],
      },
      customNotes: { type: String, trim: true, maxlength: 2000, default: '' },
    },
  },
  {
    timestamps: true,
    collection: 'workflows',
  }
);

workflowSchema.index({ userId: 1, createdAt: -1 });

export const Workflow = mongoose.model('Workflow', workflowSchema);
