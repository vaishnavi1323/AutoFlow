import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  addEdge,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
} from '@xyflow/react';
import {
  ArrowLeft,
  Copy,
  History,
  KeyRound,
  Loader2,
  PanelLeftOpen,
  PanelRightOpen,
  PlayCircle,
  RefreshCw,
  Save,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient, getApiErrorMessage } from '../api/client';
import { Navbar } from '../components/Navbar';
import { AiPromptBar } from '../components/AiPromptBar';
import { WebhookTesterModal } from '../components/WebhookTesterModal';
import { NodePalette } from '../components/canvas/NodePalette';
import { NodeConfigPanel } from '../components/canvas/NodeConfigPanel';
import { WorkflowCanvas } from '../components/canvas/WorkflowCanvas';
import {
  annotateStepOrders,
  buildCanvasFromWorkflow,
  compileCanvasToWorkflow,
  createNodeId,
  getDefaultActionConfig,
  getDefaultActionName,
  getDefaultTriggerConfig,
  validateNewConnection,
} from '../utils/graphUtils';

const INITIAL_NODES = [
  {
    id: 'trigger_1',
    type: 'trigger',
    position: { x: 80, y: 200 },
    data: {
      label: 'Webhook Trigger',
      triggerType: 'WEBHOOK',
      config: getDefaultTriggerConfig('WEBHOOK'),
    },
  },
  {
    id: 'action_1',
    type: 'action',
    position: { x: 390, y: 200 },
    data: {
      label: 'Send Email',
      actionType: 'SEND_EMAIL',
      stepOrder: 1,
      config: getDefaultActionConfig('SEND_EMAIL'),
    },
  },
];

const INITIAL_EDGES = [
  {
    id: 'edge_trigger_1_action_1',
    source: 'trigger_1',
    target: 'action_1',
    animated: true,
  },
];

function BuilderInner() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();

  const [name, setName] = useState('Untitled Workflow');
  const [description, setDescription] = useState('');
  const [isEnabled, setIsEnabled] = useState(true);
  const [savedWorkflow, setSavedWorkflow] = useState(null);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [testerOpen, setTesterOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(true);
  const [configOpen, setConfigOpen] = useState(true);
  const [setupNotes, setSetupNotes] = useState({
    summary: '',
    requiredFields: [],
    checklist: [],
    customNotes: '',
  });

  const [nodes, setNodes, onNodesChange] = useNodesState(isNew ? INITIAL_NODES : []);
  const [edges, setEdges, onEdgesChange] = useEdgesState(isNew ? INITIAL_EDGES : []);

  useEffect(() => {
    if (isNew) {
      setLoading(false);
      return;
    }

    let active = true;
    async function load() {
      try {
        const res = await apiClient.get(`/workflows/${id}`);
        if (!active) return;
        const wf = res.data.workflow;
        setSavedWorkflow(wf);
        setName(wf.name);
        setDescription(wf.description || '');
        setIsEnabled(wf.isEnabled);
        setSetupNotes(
          wf.setupNotes || {
            summary: '',
            requiredFields: [],
            checklist: [],
            customNotes: '',
          }
        );
        const built = buildCanvasFromWorkflow(wf);
        setNodes(annotateStepOrders(built.nodes, built.edges));
        setEdges(built.edges);
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Failed to load workflow'));
        navigate('/dashboard');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, isNew, navigate, setNodes, setEdges]);

  // Keep stepOrder badges in sync whenever edges or nodes change
  useEffect(() => {
    setNodes((curr) => annotateStepOrders(curr, edges));
  }, [edges, setNodes]);

  const triggerCount = useMemo(() => nodes.filter((n) => n.type === 'trigger').length, [nodes]);
  const actionCount = useMemo(() => nodes.filter((n) => n.type === 'action').length, [nodes]);
  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId]
  );

  const handleConnect = useCallback(
    (connection) => {
      const check = validateNewConnection(connection, nodes, edges);
      if (!check.valid) {
        toast.error(check.reason);
        return;
      }
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            id: `edge_${connection.source}_${connection.target}`,
            animated: true,
          },
          eds
        )
      );
    },
    [nodes, edges, setEdges]
  );

  const addNodeAtPosition = useCallback(
    (nodeType, subType, position) => {
      if (nodeType === 'trigger' && triggerCount >= 1) {
        toast.error('Only 1 Trigger node is allowed per workflow.');
        return;
      }
      if (nodeType === 'action' && actionCount >= 3) {
        toast.error('Maximum of 3 Action nodes allowed per workflow.');
        return;
      }

      const pos = position || {
        x: 120 + nodes.length * 160,
        y: 180 + (nodes.length % 2) * 40,
      };

      const newNode =
        nodeType === 'trigger'
          ? {
              id: createNodeId('trigger'),
              type: 'trigger',
              position: pos,
              data: {
                label: subType === 'SCHEDULE' ? 'Schedule Trigger' : 'Webhook Trigger',
                triggerType: subType,
                config: getDefaultTriggerConfig(subType),
              },
            }
          : {
              id: createNodeId('action'),
              type: 'action',
              position: pos,
              data: {
                label: getDefaultActionName(subType),
                actionType: subType,
                stepOrder: null,
                config: getDefaultActionConfig(subType),
              },
            };

      setNodes((curr) => [...curr, newNode]);
      setSelectedNodeId(newNode.id);
      setConfigOpen(true);
    },
    [triggerCount, actionCount, nodes.length, setNodes]
  );

  const handleChangeNodeData = useCallback(
    (nodeId, newData) => {
      setNodes((curr) => curr.map((n) => (n.id === nodeId ? { ...n, data: newData } : n)));
    },
    [setNodes]
  );

  const handleDeleteNode = useCallback(
    (nodeId) => {
      setNodes((curr) => curr.filter((n) => n.id !== nodeId));
      setEdges((curr) => curr.filter((e) => e.source !== nodeId && e.target !== nodeId));
      if (selectedNodeId === nodeId) setSelectedNodeId(null);
    },
    [setNodes, setEdges, selectedNodeId]
  );

  const handleDraftGenerated = useCallback(
    (draft) => {
      setName(draft.name || 'AI Generated Workflow');
      setDescription(draft.description || '');
      if (draft.setupNotes) {
        setSetupNotes({
          summary: draft.setupNotes.summary || '',
          requiredFields: draft.setupNotes.requiredFields || [],
          checklist: draft.setupNotes.checklist || [],
          customNotes: draft.setupNotes.customNotes || '',
        });
      }
      const built = buildCanvasFromWorkflow(draft, { forceAutoLayout: true });
      setNodes(annotateStepOrders(built.nodes, built.edges));
      setEdges(built.edges);
      setSelectedNodeId(null);
      setConfigOpen(true);
    },
    [setNodes, setEdges]
  );

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Please enter a workflow name');
      return;
    }

    const compiled = compileCanvasToWorkflow(nodes, edges);
    if (!compiled.ok) {
      toast.error(compiled.error);
      return;
    }

    const payload = {
      name: name.trim(),
      description: description.trim(),
      isEnabled,
      trigger: compiled.trigger,
      actions: compiled.actions,
      canvasLayout: compiled.canvasLayout,
      setupNotes,
    };

    setSaving(true);
    try {
      if (isNew) {
        const res = await apiClient.post('/workflows', payload);
        setSavedWorkflow(res.data.workflow);
        toast.success('Workflow created!');
        navigate(`/workflows/${res.data.workflow._id}`, { replace: true });
      } else {
        const res = await apiClient.put(`/workflows/${id}`, payload);
        setSavedWorkflow(res.data.workflow);
        toast.success('Workflow saved!');
      }
    } catch (err) {
      const details = err?.response?.data?.details;
      const msg =
        Array.isArray(details) && details.length > 0
          ? `${err.response.data.error}: ${details[0].message}`
          : getApiErrorMessage(err, 'Failed to save workflow');
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleCopySecret = async () => {
    if (!savedWorkflow?.webhookSecret) return;
    await navigator.clipboard.writeText(savedWorkflow.webhookSecret);
    toast.success('Webhook signing secret copied');
  };

  const handleRotateSecret = async () => {
    if (!savedWorkflow?._id) return;
    if (!window.confirm('Rotate webhook secret? Existing callers must update their signature key.')) {
      return;
    }
    try {
      const res = await apiClient.post(`/workflows/${savedWorkflow._id}/rotate-secret`);
      setSavedWorkflow((prev) => ({ ...prev, webhookSecret: res.data.webhookSecret }));
      toast.success('Signing secret rotated');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to rotate secret'));
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <Navbar />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-white">
      <Navbar />

      {/* Builder Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Link
            to="/dashboard"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1 max-w-md">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              placeholder="Workflow name"
              className="w-full rounded px-1.5 py-0.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 focus:bg-slate-50 focus:outline-none"
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              placeholder="Add an optional description..."
              className="w-full rounded px-1.5 py-0.5 text-[11px] text-slate-500 hover:bg-slate-50 focus:bg-slate-50 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedWorkflow?.webhookSecret && savedWorkflow?.trigger?.type === 'WEBHOOK' && (
            <div className="hidden items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 lg:flex">
              <KeyRound className="h-3 w-3 text-slate-400" />
              <span className="font-mono">
                {savedWorkflow.webhookSecret.slice(0, 12)}•••
              </span>
              <button
                type="button"
                onClick={handleCopySecret}
                title="Copy webhook secret"
                className="ml-1 rounded p-0.5 hover:bg-slate-200"
              >
                <Copy className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={handleRotateSecret}
                title="Rotate webhook secret"
                className="rounded p-0.5 hover:bg-slate-200"
              >
                <RefreshCw className="h-3 w-3" />
              </button>
            </div>
          )}

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
            <input
              type="checkbox"
              checked={isEnabled}
              onChange={(e) => setIsEnabled(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            {isEnabled ? 'Enabled' : 'Paused'}
          </label>

          {!isNew && savedWorkflow?.trigger?.type === 'WEBHOOK' && (
            <button
              type="button"
              onClick={() => setTesterOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <PlayCircle className="h-3.5 w-3.5" />
              Test Webhook
            </button>
          )}

          {!isNew && (
            <Link
              to={`/workflows/${id}/executions`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <History className="h-3.5 w-3.5" />
              History
            </Link>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {isNew ? 'Save Workflow' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* 3-Pane Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {paletteOpen && (
          <NodePalette
            triggerCount={triggerCount}
            actionCount={actionCount}
            onAddNode={(nodeType, subType) => addNodeAtPosition(nodeType, subType)}
            onClose={() => setPaletteOpen(false)}
          />
        )}

        <div className="relative min-w-0 flex-1">
          {!paletteOpen && (
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              title="Open Node Palette"
              className="absolute left-3 top-4 z-20 inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 text-xs font-semibold text-zinc-700 shadow-md backdrop-blur transition hover:border-zinc-900 hover:text-zinc-950"
            >
              <PanelLeftOpen className="h-4 w-4" />
              Nodes
            </button>
          )}

          {!configOpen && (
            <button
              type="button"
              onClick={() => setConfigOpen(true)}
              title="Open Configuration Panel"
              className="absolute right-3 top-4 z-20 inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 text-xs font-semibold text-zinc-700 shadow-md backdrop-blur transition hover:border-zinc-900 hover:text-zinc-950"
            >
              <PanelRightOpen className="h-4 w-4" />
              Config
            </button>
          )}

          <div className="pointer-events-none absolute inset-x-0 top-4 z-10 px-20">
            <div className="pointer-events-auto">
              <AiPromptBar onDraftGenerated={handleDraftGenerated} />
            </div>
          </div>

          <WorkflowCanvas
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={handleConnect}
            onDropNode={addNodeAtPosition}
            onSelectNode={(nodeId) => {
              setSelectedNodeId(nodeId);
              if (nodeId) setConfigOpen(true);
            }}
          />
        </div>

        {configOpen && (
          <NodeConfigPanel
            node={selectedNode}
            nodes={nodes}
            setupNotes={setupNotes}
            onChangeNode={handleChangeNodeData}
            onDeleteNode={handleDeleteNode}
            onChangeSetupNotes={setSetupNotes}
            onClose={() => setConfigOpen(false)}
          />
        )}
      </div>

      <WebhookTesterModal
        workflow={savedWorkflow}
        isOpen={testerOpen}
        onClose={() => setTesterOpen(false)}
      />
    </div>
  );
}

export function WorkflowBuilder() {
  return (
    <ReactFlowProvider>
      <BuilderInner />
    </ReactFlowProvider>
  );
}
