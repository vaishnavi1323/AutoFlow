import { z } from 'zod';

// Auth schemas
export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

// Action config schemas
export const httpRequestConfigSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, 'URL is required')
    .refine((val) => val.startsWith('http://') || val.startsWith('https://') || val.includes('{{'), {
      message: 'URL must start with http:// or https://',
    }),
  method: z.enum(['GET', 'POST', 'PUT']).default('POST'),
  headers: z.record(z.string(), z.string()).optional().default({}),
  bodyTemplate: z.string().optional().default(''),
  timeoutMs: z.coerce.number().int().min(500).max(15000).optional().default(5000),
});

export const sendEmailConfigSchema = z.object({
  to: z.string().trim().min(1, 'Recipient email is required'),
  subject: z.string().trim().min(1, 'Email subject is required').max(300),
  body: z.string().min(1, 'Email body is required').max(20000),
});

export const delayConfigSchema = z.object({
  delaySeconds: z.coerce.number().int().min(1, 'Delay must be at least 1 second').max(300, 'Delay cannot exceed 300 seconds'),
});

export const actionSchema = z.discriminatedUnion('type', [
  z.object({
    stepOrder: z.coerce.number().int().min(1).max(3),
    type: z.literal('HTTP_REQUEST'),
    name: z.string().trim().min(1).max(80),
    config: httpRequestConfigSchema,
  }),
  z.object({
    stepOrder: z.coerce.number().int().min(1).max(3),
    type: z.literal('SEND_EMAIL'),
    name: z.string().trim().min(1).max(80),
    config: sendEmailConfigSchema,
  }),
  z.object({
    stepOrder: z.coerce.number().int().min(1).max(3),
    type: z.literal('DELAY'),
    name: z.string().trim().min(1).max(80),
    config: delayConfigSchema,
  }),
]);

// Trigger schemas
export const triggerSchema = z
  .object({
    type: z.enum(['WEBHOOK', 'SCHEDULE']),
    config: z
      .object({
        cronExpression: z.string().trim().optional().default(''),
        timezone: z.string().trim().optional().default('UTC'),
      })
      .optional()
      .default({}),
  })
  .superRefine((trigger, ctx) => {
    if (trigger.type === 'SCHEDULE') {
      const cron = trigger.config?.cronExpression?.trim() || '';
      const parts = cron.split(/\s+/).filter(Boolean);
      if (parts.length !== 5 && parts.length !== 6) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Schedule trigger requires a valid 5-field cron expression (e.g. "0 9 * * *").',
          path: ['config', 'cronExpression'],
        });
      }
    }
  });

const canvasLayoutSchema = z
  .object({
    nodes: z.array(z.any()).default([]),
    edges: z.array(z.any()).default([]),
  })
  .optional();

function validateSequentialStepOrders(actions, ctx) {
  const orders = actions.map((a) => a.stepOrder).sort((a, b) => a - b);
  for (let i = 0; i < orders.length; i++) {
    if (orders[i] !== i + 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Actions must have sequential stepOrder values starting at 1.',
        path: ['actions'],
      });
      break;
    }
  }
}

const setupNotesSchema = z
  .object({
    summary: z.string().trim().max(500).optional().default(''),
    requiredFields: z.array(z.string().trim().min(1).max(100)).max(20).optional().default([]),
    checklist: z
      .array(
        z.object({
          label: z.string().trim().min(1).max(200),
          done: z.boolean().optional().default(false),
        })
      )
      .max(20)
      .optional()
      .default([]),
    customNotes: z.string().trim().max(2000).optional().default(''),
  })
  .optional()
  .default({});

export const workflowCreateSchema = z
  .object({
    name: z.string().trim().min(1, 'Workflow name is required').max(100),
    description: z.string().trim().max(500).optional().default(''),
    isEnabled: z.boolean().optional().default(true),
    trigger: triggerSchema,
    actions: z.array(actionSchema).min(1, 'At least 1 action is required').max(3, 'Maximum 3 actions allowed'),
    canvasLayout: canvasLayoutSchema,
    setupNotes: setupNotesSchema,
  })
  .superRefine((data, ctx) => {
    validateSequentialStepOrders(data.actions, ctx);
  });

export const workflowUpdateSchema = workflowCreateSchema;

export const patchWorkflowStepSchema = z.object({
  stepOrder: z.coerce.number().int().min(1).max(3),
  configPatch: z.record(z.string(), z.any()),
});

export const aiGenerateWorkflowSchema = z.object({
  prompt: z.string().trim().min(5, 'Prompt must be at least 5 characters').max(1000),
});

export const aiWorkflowDraftSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().max(500).optional().default(''),
    trigger: triggerSchema,
    actions: z.array(actionSchema).min(1).max(3),
    setupNotes: setupNotesSchema,
  })
  .superRefine((data, ctx) => {
    validateSequentialStepOrders(data.actions, ctx);
  });

export const aiDiagnosisOutputSchema = z.object({
  rootCause: z.string().min(1),
  explanation: z.string().min(1),
  suggestedFix: z.string().min(1),
  patchedStepOrder: z.coerce.number().int().min(1).max(3).nullable().optional().default(null),
  patchedActionConfig: z.record(z.string(), z.any()).nullable().optional().default(null),
});

export function formatZodErrors(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
}
