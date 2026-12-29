import { env } from '../config/env.js';
import { Execution } from '../models/Execution.js';
import { ExecutionLog } from '../models/ExecutionLog.js';
import { Workflow } from '../models/Workflow.js';
import { AppError } from '../middleware/errorHandler.js';
import { diagnoseFailedExecution, generateWorkflowFromPrompt } from '../services/aiService.js';
import { aiGenerateWorkflowSchema, formatZodErrors } from '../utils/validators.js';

export function getAiStatus(_req, res) {
  return res.status(200).json({
    configured: Boolean(env.geminiApiKey),
    model: env.geminiModel,
  });
}

export async function generateWorkflow(req, res, next) {
  try {
    const parsed = aiGenerateWorkflowSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: formatZodErrors(parsed.error),
      });
    }

    const draft = await generateWorkflowFromPrompt(parsed.data.prompt);
    return res.status(200).json({ draft });
  } catch (err) {
    return next(err);
  }
}

export async function diagnoseExecution(req, res, next) {
  try {
    const execution = await Execution.findOne({
      _id: req.params.execId,
      userId: req.user.id,
    });

    if (!execution) {
      throw new AppError('Execution not found', 404);
    }

    const force = req.query.force === 'true' || req.body?.force === true;

    // Return cached AI diagnosis if already computed
    if (!force && execution.aiDiagnosis && execution.aiDiagnosis.rootCause) {
      return res.status(200).json({
        executionId: execution._id,
        aiDiagnosis: execution.aiDiagnosis,
        cached: true,
      });
    }

    const [workflow, logs] = await Promise.all([
      Workflow.findById(execution.workflowId).lean(),
      ExecutionLog.find({ executionId: execution._id })
        .sort({ stepOrder: 1, attemptNumber: 1, timestamp: 1 })
        .lean(),
    ]);

    const diagnosis = await diagnoseFailedExecution({
      execution: execution.toObject(),
      workflow,
      logs,
    });

    execution.aiDiagnosis = diagnosis;
    await execution.save();

    return res.status(200).json({
      executionId: execution._id,
      aiDiagnosis: diagnosis,
      cached: false,
    });
  } catch (err) {
    return next(err);
  }
}
