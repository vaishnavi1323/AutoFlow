import { Workflow } from '../models/Workflow.js';
import { Execution } from '../models/Execution.js';
import { ExecutionLog } from '../models/ExecutionLog.js';
import { enqueueExecution } from '../queues/workflowQueue.js';
import { AppError } from '../middleware/errorHandler.js';

const ALLOWED_STATUS_FILTERS = new Set(['QUEUED', 'RUNNING', 'RETRYING', 'SUCCESS', 'FAILED', 'DLQ']);

export async function listAllExecutions(req, res, next) {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const status = String(req.query.status || 'ALL').toUpperCase();
    const days = parseInt(req.query.days, 10);
    const workflowId = req.query.workflowId;

    const filter = { userId: req.user.id };
    if (status !== 'ALL' && ALLOWED_STATUS_FILTERS.has(status)) {
      filter.status = status;
    }
    if (workflowId) {
      filter.workflowId = workflowId;
    }
    if (!Number.isNaN(days) && days > 0) {
      filter.createdAt = { $gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) };
    }

    const [executions, total] = await Promise.all([
      Execution.find(filter)
        .populate('workflowId', 'name trigger isEnabled')
        .sort({ createdAt: -1 })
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

export async function getExecutionAnalytics(req, res, next) {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days, 10) || 14, 1), 90);
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const matchBase = { userId: req.user.id };
    const [workflows, executions] = await Promise.all([
      Workflow.find({ userId: req.user.id }).select('name isEnabled trigger actions createdAt').lean(),
      Execution.find({ ...matchBase, createdAt: { $gte: since } })
        .select('workflowId status attempts durationMs triggerType createdAt')
        .sort({ createdAt: 1 })
        .lean(),
    ]);

    const statusCounts = { QUEUED: 0, RUNNING: 0, RETRYING: 0, SUCCESS: 0, FAILED: 0, DLQ: 0 };
    let totalDuration = 0;
    let durationCount = 0;
    let totalRetries = 0;
    const byDayMap = new Map();
    const byWfMap = new Map();

    for (const wf of workflows) {
      byWfMap.set(String(wf._id), {
        workflowId: String(wf._id),
        name: wf.name,
        total: 0,
        success: 0,
        failed: 0,
        dlq: 0,
        avgDurationMs: 0,
        durationSum: 0,
        durationN: 0,
      });
    }

    for (const ex of executions) {
      if (statusCounts[ex.status] !== undefined) statusCounts[ex.status] += 1;
      if (typeof ex.durationMs === 'number' && ex.durationMs >= 0) {
        totalDuration += ex.durationMs;
        durationCount += 1;
      }
      if ((ex.attempts || 0) > 1) totalRetries += ex.attempts - 1;

      const dayKey = new Date(ex.createdAt).toISOString().slice(0, 10);
      if (!byDayMap.has(dayKey)) {
        byDayMap.set(dayKey, { date: dayKey, success: 0, failed: 0, dlq: 0, total: 0 });
      }
      const d = byDayMap.get(dayKey);
      d.total += 1;
      if (ex.status === 'SUCCESS') d.success += 1;
      else if (ex.status === 'DLQ') d.dlq += 1;
      else if (ex.status === 'FAILED' || ex.status === 'RETRYING') d.failed += 1;

      const wfStat = byWfMap.get(String(ex.workflowId));
      if (wfStat) {
        wfStat.total += 1;
        if (ex.status === 'SUCCESS') wfStat.success += 1;
        if (ex.status === 'FAILED') wfStat.failed += 1;
        if (ex.status === 'DLQ') wfStat.dlq += 1;
        if (typeof ex.durationMs === 'number' && ex.durationMs >= 0) {
          wfStat.durationSum += ex.durationMs;
          wfStat.durationN += 1;
        }
      }
    }

    const total = executions.length;
    const completedTotal = statusCounts.SUCCESS + statusCounts.FAILED + statusCounts.DLQ;
    const successRate = completedTotal > 0 ? Math.round((statusCounts.SUCCESS / completedTotal) * 1000) / 10 : 0;
    const failureRate = completedTotal > 0 ? Math.round(((statusCounts.FAILED + statusCounts.DLQ) / completedTotal) * 1000) / 10 : 0;

    const workflowStats = Array.from(byWfMap.values())
      .map((w) => ({
        workflowId: w.workflowId,
        name: w.name,
        total: w.total,
        success: w.success,
        failed: w.failed,
        dlq: w.dlq,
        successRate: w.total > 0 ? Math.round((w.success / w.total) * 1000) / 10 : 0,
        avgDurationMs: w.durationN > 0 ? Math.round(w.durationSum / w.durationN) : 0,
      }))
      .sort((a, b) => b.total - a.total);

    return res.status(200).json({
      days,
      summary: {
        totalWorkflows: workflows.length,
        activeWorkflows: workflows.filter((w) => w.isEnabled).length,
        totalExecutions: total,
        successCount: statusCounts.SUCCESS,
        failedCount: statusCounts.FAILED,
        dlqCount: statusCounts.DLQ,
        retryingCount: statusCounts.RETRYING,
        runningCount: statusCounts.RUNNING,
        queuedCount: statusCounts.QUEUED,
        successRate,
        failureRate,
        avgDurationMs: durationCount > 0 ? Math.round(totalDuration / durationCount) : 0,
        totalRetries,
      },
      statusBreakdown: Object.entries(statusCounts).map(([status, count]) => ({ status, count })),
      timeSeries: Array.from(byDayMap.values()),
      workflowStats,
    });
  } catch (err) {
    return next(err);
  }
}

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
