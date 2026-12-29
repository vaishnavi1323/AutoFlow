import mongoose from 'mongoose';
import { Workflow } from '../models/Workflow.js';
import { Execution } from '../models/Execution.js';
import { ExecutionLog } from '../models/ExecutionLog.js';
import { AppError } from '../middleware/errorHandler.js';
import { generateWebhookSecret } from '../utils/hmacValidator.js';
import {
  formatZodErrors,
  patchWorkflowStepSchema,
  workflowCreateSchema,
  workflowUpdateSchema,
} from '../utils/validators.js';
import { registerScheduleJob, removeScheduleJob } from '../queues/workflowQueue.js';

export async function createWorkflow(req, res, next) {
  try {
    const parsed = workflowCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: formatZodErrors(parsed.error),
      });
    }

    const data = parsed.data;
    const workflow = await Workflow.create({
      userId: req.user.id,
      name: data.name,
      description: data.description,
      isEnabled: data.isEnabled,
      webhookSecret: generateWebhookSecret(),
      trigger: data.trigger,
      actions: data.actions.sort((a, b) => a.stepOrder - b.stepOrder),
      canvasLayout: data.canvasLayout || { nodes: [], edges: [] },
      setupNotes: data.setupNotes || { summary: '', requiredFields: [], checklist: [], customNotes: '' },
    });

    if (workflow.trigger.type === 'SCHEDULE' && workflow.isEnabled) {
      try {
        const key = await registerScheduleJob(workflow);
        workflow.repeatableJobKey = key;
        await workflow.save();
      } catch (queueErr) {
        console.warn('[Workflow] Could not register schedule job:', queueErr.message);
      }
    }

    return res.status(201).json({ workflow });
  } catch (err) {
    return next(err);
  }
}

export async function listWorkflows(req, res, next) {
  try {
    const userObjectId = new mongoose.Types.ObjectId(req.user.id);
    const workflows = await Workflow.find({ userId: userObjectId })
      .sort({ createdAt: -1 })
      .lean();

    const workflowIds = workflows.map((w) => w._id);

    const statsAgg = await Execution.aggregate([
      { $match: { workflowId: { $in: workflowIds }, userId: userObjectId } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: '$workflowId',
          totalRuns: { $sum: 1 },
          lastRunStatus: { $first: '$status' },
          lastRunAt: { $first: '$createdAt' },
          dlqCount: {
            $sum: { $cond: [{ $eq: ['$status', 'DLQ'] }, 1, 0] },
          },
        },
      },
    ]);

    const statsMap = new Map(statsAgg.map((s) => [String(s._id), s]));

    const enriched = workflows.map((wf) => {
      const stat = statsMap.get(String(wf._id));
      return {
        ...wf,
        totalRuns: stat?.totalRuns || 0,
        lastRunStatus: stat?.lastRunStatus || null,
        lastRunAt: stat?.lastRunAt || null,
        dlqCount: stat?.dlqCount || 0,
      };
    });

    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [runs24h, totalDlq] = await Promise.all([
      Execution.countDocuments({ userId: userObjectId, createdAt: { $gte: since24h } }),
      Execution.countDocuments({ userId: userObjectId, status: 'DLQ' }),
    ]);

    const metrics = {
      totalWorkflows: workflows.length,
      activeWorkflows: workflows.filter((w) => w.isEnabled).length,
      runs24h,
      dlqCount: totalDlq,
    };

    return res.status(200).json({ workflows: enriched, metrics });
  } catch (err) {
    return next(err);
  }
}

export async function getWorkflow(req, res, next) {
  try {
    const workflow = await Workflow.findOne({
      _id: req.params.id,
      userId: req.user.id,
    });
    if (!workflow) {
      throw new AppError('Workflow not found', 404);
    }
    return res.status(200).json({ workflow });
  } catch (err) {
    return next(err);
  }
}

export async function updateWorkflow(req, res, next) {
  try {
    const parsed = workflowUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: formatZodErrors(parsed.error),
      });
    }

    const workflow = await Workflow.findOne({
      _id: req.params.id,
      userId: req.user.id,
    });
    if (!workflow) {
      throw new AppError('Workflow not found', 404);
    }

    const oldKey = workflow.repeatableJobKey;
    const data = parsed.data;

    workflow.name = data.name;
    workflow.description = data.description;
    workflow.isEnabled = data.isEnabled;
    workflow.trigger = data.trigger;
    workflow.actions = data.actions.sort((a, b) => a.stepOrder - b.stepOrder);
    if (data.canvasLayout) {
      workflow.canvasLayout = data.canvasLayout;
    }
    if (data.setupNotes) {
      workflow.setupNotes = data.setupNotes;
    }

    try {
      await removeScheduleJob(oldKey, workflow._id);
      if (workflow.trigger.type === 'SCHEDULE' && workflow.isEnabled) {
        workflow.repeatableJobKey = await registerScheduleJob(workflow);
      } else {
        workflow.repeatableJobKey = null;
      }
    } catch (queueErr) {
      console.warn('[Workflow] Could not sync schedule job:', queueErr.message);
    }

    await workflow.save();
    return res.status(200).json({ workflow });
  } catch (err) {
    return next(err);
  }
}

export async function deleteWorkflow(req, res, next) {
  try {
    const workflow = await Workflow.findOne({
      _id: req.params.id,
      userId: req.user.id,
    });
    if (!workflow) {
      throw new AppError('Workflow not found', 404);
    }

    try {
      await removeScheduleJob(workflow.repeatableJobKey, workflow._id);
    } catch (queueErr) {
      console.warn('[Workflow] Could not remove schedule job on delete:', queueErr.message);
    }

    await Promise.all([
      ExecutionLog.deleteMany({ workflowId: workflow._id }),
      Execution.deleteMany({ workflowId: workflow._id }),
      Workflow.deleteOne({ _id: workflow._id }),
    ]);

    return res.status(200).json({ deleted: true, id: workflow._id });
  } catch (err) {
    return next(err);
  }
}

export async function toggleWorkflow(req, res, next) {
  try {
    const workflow = await Workflow.findOne({
      _id: req.params.id,
      userId: req.user.id,
    });
    if (!workflow) {
      throw new AppError('Workflow not found', 404);
    }

    workflow.isEnabled =
      typeof req.body?.isEnabled === 'boolean' ? req.body.isEnabled : !workflow.isEnabled;

    try {
      if (workflow.trigger.type === 'SCHEDULE') {
        if (workflow.isEnabled) {
          workflow.repeatableJobKey = await registerScheduleJob(workflow);
        } else {
          await removeScheduleJob(workflow.repeatableJobKey, workflow._id);
          workflow.repeatableJobKey = null;
        }
      }
    } catch (queueErr) {
      console.warn('[Workflow] Could not update schedule job on toggle:', queueErr.message);
    }

    await workflow.save();
    return res.status(200).json({ workflow });
  } catch (err) {
    return next(err);
  }
}

export async function rotateWebhookSecret(req, res, next) {
  try {
    const workflow = await Workflow.findOne({
      _id: req.params.id,
      userId: req.user.id,
    });
    if (!workflow) {
      throw new AppError('Workflow not found', 404);
    }

    workflow.webhookSecret = generateWebhookSecret();
    await workflow.save();

    return res.status(200).json({
      workflowId: workflow._id,
      webhookSecret: workflow.webhookSecret,
    });
  } catch (err) {
    return next(err);
  }
}

export async function patchWorkflowStep(req, res, next) {
  try {
    const parsed = patchWorkflowStepSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: formatZodErrors(parsed.error),
      });
    }

    const workflow = await Workflow.findOne({
      _id: req.params.id,
      userId: req.user.id,
    });
    if (!workflow) {
      throw new AppError('Workflow not found', 404);
    }

    const { stepOrder, configPatch } = parsed.data;
    const actionIdx = workflow.actions.findIndex((a) => a.stepOrder === stepOrder);
    if (actionIdx === -1) {
      throw new AppError(`Step ${stepOrder} not found in workflow`, 404);
    }

    const mergedConfig = {
      ...(workflow.actions[actionIdx].config || {}),
      ...configPatch,
    };

    workflow.actions[actionIdx].config = mergedConfig;
    workflow.markModified('actions');

    // Keep canvasLayout node data synchronized if present
    if (Array.isArray(workflow.canvasLayout?.nodes)) {
      let nodeUpdated = false;
      workflow.canvasLayout.nodes = workflow.canvasLayout.nodes.map((node) => {
        if (node.type === 'action' && Number(node.data?.stepOrder) === stepOrder) {
          nodeUpdated = true;
          return {
            ...node,
            data: {
              ...node.data,
              config: {
                ...(node.data?.config || {}),
                ...configPatch,
              },
            },
          };
        }
        return node;
      });
      if (nodeUpdated) {
        workflow.markModified('canvasLayout');
      }
    }

    await workflow.save();
    return res.status(200).json({ workflow });
  } catch (err) {
    return next(err);
  }
}
