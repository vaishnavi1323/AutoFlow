import { Workflow } from '../models/Workflow.js';
import { Execution } from '../models/Execution.js';
import { ExecutionLog } from '../models/ExecutionLog.js';
import { enqueueExecution } from '../queues/workflowQueue.js';
import { AppError } from '../middleware/errorHandler.js';

const ALLOWED_STATUS_FILTERS = new Set(['QUEUED', 'RUNNING', 'RETRYING', 'SUCCESS', 'FAILED', 'DLQ']);

export async function listWorkflowExecutions(req, res, next) {
  try {
    const workflow = await Workflow.findOne({
      _id: req.params.id,
      userId: req.user.id,
    }).lean();

    if (!workflow) {
      throw new AppError('Workflow not found', 404);
    }

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const status = String(req.query.status || 'ALL').toUpperCase();

    const filter = {
      workflowId: workflow._id,
      userId: req.user.id,
    };
    if (status !== 'ALL' && ALLOWED_STATUS_FILTERS.has(status)) {
      filter.status = status;
    }

    const [executions, total] = await Promise.all([
      Execution.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Execution.countDocuments(filter),
    ]);

    return res.status(200).json({
      workflow: {
        _id: workflow._id,
        name: workflow.name,
        trigger: workflow.trigger,
        isEnabled: workflow.isEnabled,
      },
      executions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(Math.ceil(total / limit), 1),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getExecutionDetails(req, res, next) {
  try {
    const execution = await Execution.findOne({
      _id: req.params.execId,
      userId: req.user.id,
    }).lean();

    if (!execution) {
      throw new AppError('Execution not found', 404);
    }

    const [logs, workflow] = await Promise.all([
      ExecutionLog.find({ executionId: execution._id })
        .sort({ stepOrder: 1, attemptNumber: 1, timestamp: 1 })
        .lean(),
      Workflow.findById(execution.workflowId).select('name trigger actions isEnabled').lean(),
    ]);

    return res.status(200).json({
      execution,
      workflow,
      logs,
    });
  } catch (err) {
    return next(err);
  }
}

export async function listDlqExecutions(req, res, next) {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

    const filter = {
      userId: req.user.id,
      status: 'DLQ',
    };

    const [executions, total] = await Promise.all([
      Execution.find(filter)
        .populate('workflowId', 'name trigger actions isEnabled')
        .sort({ completedAt: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Execution.countDocuments(filter),
    ]);

    return res.status(200).json({
      executions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(Math.ceil(total / limit), 1),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function replayExecution(req, res, next) {
  try {
    const original = await Execution.findOne({
      _id: req.params.execId,
      userId: req.user.id,
    });

    if (!original) {
      throw new AppError('Execution not found', 404);
    }

    const workflow = await Workflow.findOne({
      _id: original.workflowId,
      userId: req.user.id,
    });
    if (!workflow) {
      throw new AppError('Associated workflow no longer exists', 404);
    }

    const replay = await Execution.create({
      workflowId: original.workflowId,
      userId: req.user.id,
      triggerType: 'MANUAL_REPLAY',
      triggerPayload: original.triggerPayload ?? {},
      status: 'QUEUED',
      currentStep: 0,
      attempts: 0,
      maxAttempts: 3,
      parentExecutionId: original._id,
    });

    await enqueueExecution(replay._id);

    return res.status(202).json({
      execution: replay,
      parentExecutionId: original._id,
    });
  } catch (err) {
    return next(err);
  }
}
