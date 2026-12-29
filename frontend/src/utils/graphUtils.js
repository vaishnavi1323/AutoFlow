export function createNodeId(prefix = 'node') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getDefaultTriggerConfig(triggerType) {
  if (triggerType === 'SCHEDULE') {
    return { cronExpression: '0 9 * * *', timezone: 'UTC' };
  }
  return { cronExpression: '', timezone: 'UTC' };
}

export function getDefaultActionConfig(actionType) {
  switch (actionType) {
    case 'HTTP_REQUEST':
      return {
        url: 'https://httpbin.org/post',
        method: 'POST',
        headers: {},
        bodyTemplate: '{\n  "email": "{{trigger.payload.email}}",\n  "event": "autoflow"\n}',
        timeoutMs: 5000,
      };
    case 'SEND_EMAIL':
      return {
        to: '{{trigger.payload.email}}',
        subject: 'Welcome to AutoFlow!',
        body: 'Hi {{trigger.payload.name}},\n\nYour workflow ran successfully.',
      };
    case 'DELAY':
      return {
        delaySeconds: 5,
      };
    default:
      return {};
  }
}

export function getDefaultActionName(actionType) {
  switch (actionType) {
    case 'HTTP_REQUEST':
      return 'HTTP Request';
    case 'SEND_EMAIL':
      return 'Send Email';
    case 'DELAY':
      return 'Delay';
    default:
      return 'Action';
  }
}

/**
 * Checks whether adding an edge (source -> target) keeps the workflow a valid linear chain:
 * - No self-loop
 * - No edge into a trigger node
 * - Source has no existing outgoing edge (no branching)
 * - Target has no existing incoming edge (no merging)
 * - No cycle created
 */
export function validateNewConnection(connection, nodes, edges) {
  const { source, target } = connection;
  if (!source || !target) return { valid: false, reason: 'Invalid connection.' };
  if (source === target) return { valid: false, reason: 'Cannot connect a node to itself.' };

  const targetNode = nodes.find((n) => n.id === target);
  if (targetNode?.type === 'trigger') {
    return { valid: false, reason: 'Cannot connect an edge into a Trigger node.' };
  }

  if (edges.some((e) => e.source === source)) {
    return { valid: false, reason: 'Branching is not allowed. Each node can connect to only 1 next step.' };
  }

  if (edges.some((e) => e.target === target)) {
    return { valid: false, reason: 'Each action can have only 1 incoming connection.' };
  }

  // Cycle check via following edges from target
  let curr = target;
  const visited = new Set([source]);
  while (curr) {
    if (visited.has(curr)) {
      return { valid: false, reason: 'Cycles are not allowed in a linear workflow.' };
    }
    visited.add(curr);
    const nextEdge = edges.find((e) => e.source === curr);
    curr = nextEdge ? nextEdge.target : null;
  }

  return { valid: true };
}

/**
 * Validates the entire canvas graph and traverses edges from the Trigger node
 * to return ordered `{ trigger, actions, canvasLayout }` ready for the backend API.
 */
export function compileCanvasToWorkflow(nodes, edges) {
  const triggers = nodes.filter((n) => n.type === 'trigger');
  const actionNodes = nodes.filter((n) => n.type === 'action');

  if (triggers.length !== 1) {
    return {
      ok: false,
      error: triggers.length === 0
        ? 'Add exactly 1 Trigger node to start the workflow.'
        : 'Only 1 Trigger node is allowed per workflow.',
    };
  }

  if (actionNodes.length < 1 || actionNodes.length > 3) {
    return {
      ok: false,
      error:
        actionNodes.length === 0
          ? 'Add at least 1 Action node (max 3).'
          : 'A workflow can contain at most 3 Action nodes.',
    };
  }

  const triggerNode = triggers[0];
  const visited = new Set([triggerNode.id]);
  const orderedActions = [];
  let currentId = triggerNode.id;

  while (true) {
    const outgoing = edges.filter((e) => e.source === currentId);
    if (outgoing.length > 1) {
      return { ok: false, error: 'Branching is not allowed. Keep steps in a single linear chain.' };
    }
    if (outgoing.length === 0) break;

    const nextId = outgoing[0].target;
    if (visited.has(nextId)) {
      return { ok: false, error: 'Workflow contains a cycle. Connect steps linearly.' };
    }
    visited.add(nextId);

    const nextNode = nodes.find((n) => n.id === nextId);
    if (!nextNode || nextNode.type !== 'action') {
      return { ok: false, error: 'Invalid connection target in workflow.' };
    }

    orderedActions.push({
      stepOrder: orderedActions.length + 1,
      type: nextNode.data.actionType,
      name: nextNode.data.label?.trim() || getDefaultActionName(nextNode.data.actionType),
      config: nextNode.data.config || {},
    });

    currentId = nextId;
  }

  if (orderedActions.length !== actionNodes.length) {
    return {
      ok: false,
      error: 'All Action nodes must be connected in a single chain starting from the Trigger.',
    };
  }

  return {
    ok: true,
    trigger: {
      type: triggerNode.data.triggerType,
      config: triggerNode.data.config || getDefaultTriggerConfig(triggerNode.data.triggerType),
    },
    actions: orderedActions,
    canvasLayout: {
      nodes: nodes.map((n) => ({
        id: n.id,
        type: n.type,
        position: n.position,
        data: n.data,
      })),
      edges: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        animated: true,
      })),
    },
  };
}

/**
 * Converts a workflow object (either loaded from backend or returned by AI Builder)
 * into auto-laid-out React Flow nodes and edges.
 */
export function buildCanvasFromWorkflow(workflow, { forceAutoLayout = false } = {}) {
  if (
    !forceAutoLayout &&
    workflow?.canvasLayout?.nodes?.length > 0 &&
    Array.isArray(workflow.canvasLayout.edges)
  ) {
    return {
      nodes: workflow.canvasLayout.nodes,
      edges: workflow.canvasLayout.edges.map((e) => ({
        ...e,
        animated: true,
      })),
    };
  }

  const startX = 80;
  const centerY = 200;
  const spacingX = 310;

  const triggerId = 'trigger_1';
  const triggerType = workflow?.trigger?.type || 'WEBHOOK';
  const nodes = [
    {
      id: triggerId,
      type: 'trigger',
      position: { x: startX, y: centerY },
      data: {
        label: triggerType === 'SCHEDULE' ? 'Schedule Trigger' : 'Webhook Trigger',
        triggerType,
        config: workflow?.trigger?.config || getDefaultTriggerConfig(triggerType),
      },
    },
  ];

  const edges = [];
  const actions = [...(workflow?.actions || [])].sort((a, b) => a.stepOrder - b.stepOrder);
  let prevId = triggerId;

  actions.forEach((action, idx) => {
    const id = `action_${idx + 1}_${Math.random().toString(36).slice(2, 6)}`;
    nodes.push({
      id,
      type: 'action',
      position: { x: startX + spacingX * (idx + 1), y: centerY },
      data: {
        label: action.name || getDefaultActionName(action.type),
        actionType: action.type,
        stepOrder: idx + 1,
        config: action.config || getDefaultActionConfig(action.type),
      },
    });
    edges.push({
      id: `edge_${prevId}_${id}`,
      source: prevId,
      target: id,
      animated: true,
    });
    prevId = id;
  });

  return { nodes, edges };
}

/**
 * Computes visual stepOrder badges on action nodes connected linearly from the Trigger.
 */
export function annotateStepOrders(nodes, edges) {
  const trigger = nodes.find((n) => n.type === 'trigger');
  const orderMap = new Map();
  if (trigger) {
    let curr = trigger.id;
    let step = 1;
    const seen = new Set([curr]);
    while (curr) {
      const nextEdge = edges.find((e) => e.source === curr);
      if (!nextEdge || seen.has(nextEdge.target)) break;
      seen.add(nextEdge.target);
      orderMap.set(nextEdge.target, step++);
      curr = nextEdge.target;
    }
  }

  let changed = false;
  const nextNodes = nodes.map((n) => {
    if (n.type !== 'action') return n;
    const nextOrder = orderMap.get(n.id) ?? null;
    if (n.data?.stepOrder === nextOrder) return n;
    changed = true;
    return {
      ...n,
      data: {
        ...n.data,
        stepOrder: nextOrder,
      },
    };
  });

  return changed ? nextNodes : nodes;
}
