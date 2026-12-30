import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { addEdge, ReactFlowProvider, useEdgesState, useNodesState } from '@xyflow/react';
import {
  Copy,
  History,
  KeyRound,
  Loader2,
  PanelLeftOpen,
  PanelRightOpen,
  PlayCircle,
  Redo2,
  RefreshCw,
  Save,
  Undo2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient, getApiErrorMessage } from '../api/client';
import { AppShell } from '../components/layout/AppShell';
import { AiPromptBar } from '../components/ai/AiPromptBar';
import { WebhookTesterModal } from '../components/execution/WebhookTesterModal';
import { NodePalette } from '../components/canvas/NodePalette';
import { NodeConfigPanel } from '../components/canvas/NodeConfigPanel';
import { WorkflowCanvas } from '../components/canvas/WorkflowCanvas';
import { useHotkey } from '../hooks/useHotkeys';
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
    data: { label: 'Webhook Trigger', triggerType: 'WEBHOOK', config: getDefaultTriggerConfig('WEBHOOK') },
  },
  {
    id: 'action_1',
    type: 'action',
    position: { x: 400, y: 200 },
    data: { label: 'Send Email', actionType: 'SEND_EMAIL', stepOrder: 1, config: getDefaultActionConfig('SEND_EMAIL') },
  },
];

const INITIAL_EDGES = [{ id: 'edge_trigger_1_action_1', source: 'trigger_1', target: 'action_1', animated: true }];

function BuilderInner() {
  const { id } = useParams();
  const isNew = !id || id === 'new' || id === 'builder';
  const navigate = useNavigate();

  const [name, setName] = useState('Untitled Workflow');
  const [description, setDescription] = useState('');
  const [isEnabled, setIsEnabled] = useState(true);
  const [savedWorkflow, setSavedWorkflow] = useState(null);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [testerOpen, setTesterOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(true);
  const [configOpen, setConfigOpen] = useState(true);
  const [setupNotes, setSetupNotes] = useState({ summary: '', requiredFields: [], checklist: [], customNotes: '' });

  const [nodes, setNodes, onNodesChange] = useNodesState(isNew ? INITIAL_NODES : []);
  const [edges, setEdges, onEdgesChange] = useEdgesState(isNew ? INITIAL_EDGES : []);

  // Simple Undo/Redo history stack
  const pastRef = useRef([]);
  const futureRef = useRef([]);
  const [, bumpHistory] = useState(0);

  const pushSnapshot = useCallback(
    (snapNodes, snapEdges) => {
      pastRef.current.push({
        nodes: JSON.parse(JSON.stringify(snapNodes)),
        edges: JSON.parse(JSON.stringify(snapEdges)),
      });
      if (pastRef.current.length > 30) pastRef.current.shift();
      futureRef.current = [];
      setDirty(true);
      bumpHistory((n) => n + 1);
    },
    []
  );

  const handleUndo = useCallback(() => {
    const prev = pastRef.current.pop();
    if (!prev) return;
    futureRef.current.push({
      nodes: JSON.parse(JSON.stringify(nodes)),
      edges: JSON.parse(JSON.stringify(edges)),
    });
    setNodes(prev.nodes);
    setEdges(prev.edges);
    setDirty(true);
    bumpHistory((n) => n + 1);
  }, [nodes, edges, setNodes, setEdges]);

  const handleRedo = useCallback(() => {
    const next = futureRef.current.pop();
    if (!next) return;
    pastRef.current.push({
      nodes: JSON.parse(JSON.stringify(nodes)),
      edges: JSON.parse(JSON.stringify(edges)),
    });
    setNodes(next.nodes);
    setEdges(next.edges);
    setDirty(true);
    bumpHistory((n) => n + 1);
  }, [nodes, edges, setNodes, setEdges]);

  useHotkey({ mod: true, key: 'z' }, handleUndo, [handleUndo]);
  useHotkey({ mod: true, shift: true, key: 'z' }, handleRedo, [handleRedo]);

  useEffect(() => {
    if (isNew) {
      setLoading(false);
      return;
    }
    let active = true;
    (async () => {
      try {
        const res = await apiClient.get(`/workflows/${id}`);
        if (!active) return;
        const wf = res.data.workflow;
        setSavedWorkflow(wf);
        setName(wf.name);
        setDescription(wf.description || '');
        setIsEnabled(wf.isEnabled);
        setSetupNotes(wf.setupNotes || { summary: '', requiredFields: [], checklist: [], customNotes: '' });
        const built = buildCanvasFromWorkflow(wf);
        setNodes(annotateStepOrders(built.nodes, built.edges));
        setEdges(built.edges);
        setDirty(false);
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'Failed to load workflow'));
        navigate('/workflows');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, isNew, navigate, setNodes, setEdges]);

  useEffect(() => {
    setNodes((curr) => annotateStepOrders(curr, edges));
  }, [edges, setNodes]);

  const triggerCount = useMemo(() => nodes.filter((n) => n.type === 'trigger').length, [nodes]);
  const actionCount = useMemo(() => nodes.filter((n) => n.type === 'action').length, [nodes]);
  const selectedNode = useMemo(() => nodes.find((n) => n.id === selectedNodeId) || null, [nodes, selectedNodeId]);

  const handleConnect = useCallback(
    (connection) => {
      const check = validateNewConnection(connection, nodes, edges);
      if (!check.valid) {
        toast.error(check.reason);
        return;
      }
      pushSnapshot(nodes, edges);
      setEdges((eds) => addEdge({ ...connection, id: `edge_${connection.source}_${connection.target}`, animated: true }, eds));
    },
    [nodes, edges, pushSnapshot, setEdges]
  );

  const addNodeAtPosition = useCallback(
    (nodeType, subType, position) => {
      if (nodeType === 'trigger' && triggerCount >= 1) {
        toast.error('Only 1 Trigger node is allowed.');
        return;
      }
      if (nodeType === 'action' && actionCount >= 3) {
        toast.error('Maximum of 3 Action nodes allowed.');
        return;
      }
      pushSnapshot(nodes, edges);
      const pos = position || { x: 120 + nodes.length * 160, y: 180 + (nodes.length % 2) * 40 };
      const newNode =
        nodeType === 'trigger'
          ? {
              id: createNodeId('trigger'),
              type: 'trigger',
              position: pos,
              data: {
                label: subType === 'SCHEDULE' ? 'Scheduled Trigger' : 'Webhook Trigger',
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
    [triggerCount, actionCount, nodes, edges, pushSnapshot, setNodes]
  );

  const handleChangeNodeData = useCallback(
    (nodeId, newData) => {
      setDirty(true);
      setNodes((curr) => curr.map((n) => (n.id === nodeId ? { ...n, data: newData } : n)));
    },
    [setNodes]
  );

  const handleDeleteNode = useCallback(
    (nodeId) => {
      pushSnapshot(nodes, edges);
      setNodes((curr) => curr.filter((n) => n.id !== nodeId));
      setEdges((curr) => curr.filter((e) => e.source !== nodeId && e.target !== nodeId));
      if (selectedNodeId === nodeId) setSelectedNodeId(null);
    },
    [nodes, edges, pushSnapshot, setNodes, setEdges, selectedNodeId]
  );

  const handleDraftGenerated = useCallback(
    (draft) => {
      pushSnapshot(nodes, edges);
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
    [nodes, edges, pushSnapshot, setNodes, setEdges]
  );

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Enter a workflow name first');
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
        setDirty(false);
        toast.success('Workflow saved!');
        navigate(`/workflows/${res.data.workflow._id}`, { replace: true });
      } else {
        const res = await apiClient.put(`/workflows/${id}`, payload);
        setSavedWorkflow(res.data.workflow);
        setDirty(false);
        toast.success('Changes saved!');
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
    toast.success('Signing secret copied');
  };

  const handleRotateSecret = async () => {
    if (!savedWorkflow?._id) return;
    if (!window.confirm('Rotate webhook secret? External callers must update their signing key.')) return;
    try {
      const res = await apiClient.post(`/workflows/${savedWorkflow._id}/rotate-secret`);
      setSavedWorkflow((prev) => ({ ...prev, webhookSecret: res.data.webhookSecret }));
      toast.success('Secret rotated');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to rotate secret'));
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center bg-af-bg">
        <Loader2 className="h-6 w-6 animate-spin text-af-accent" />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-af-bg">
      {/* Builder Sub-Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-af-border bg-af-surface px-4 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="min-w-0 max-w-sm flex-1">
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setDirty(true);
              }}
              maxLength={100}
              placeholder="Workflow name"
              className="w-full rounded bg-transparent px-1.5 py-0.5 font-display text-sm font-semibold text-af-text hover:bg-af-elevated focus:bg-af-elevated focus:outline-none"
            />
            <div className="flex items-center gap-2 px-1.5">
              <span className={`font-mono text-[10px] ${dirty ? 'text-af-copper' : 'text-af-accent'}`}>
                {dirty ? '● Unsaved changes' : savedWorkflow ? '● Saved' : '● Draft'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center rounded-lg border border-af-border bg-af-bg p-0.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={pastRef.current.length === 0}
              title="Undo (Ctrl+Z)"
              className="rounded p-1.5 text-af-muted hover:bg-af-elevated hover:text-af-text disabled:opacity-30"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={futureRef.current.length === 0}
              title="Redo (Ctrl+Shift+Z)"
              className="rounded p-1.5 text-af-muted hover:bg-af-elevated hover:text-af-text disabled:opacity-30"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {savedWorkflow?.webhookSecret && savedWorkflow?.trigger?.type === 'WEBHOOK' && (
            <div className="hidden items-center gap-1 rounded-lg border border-af-border bg-af-bg px-2.5 py-1 font-mono text-[11px] text-af-muted xl:flex">
              <KeyRound className="h-3 w-3 text-af-copper" />
              <span>{savedWorkflow.webhookSecret.slice(0, 11)}•••</span>
              <button type="button" onClick={handleCopySecret} title="Copy secret" className="rounded p-0.5 hover:text-af-text">
                <Copy className="h-3 w-3" />
              </button>
              <button type="button" onClick={handleRotateSecret} title="Rotate secret" className="rounded p-0.5 hover:text-af-text">
                <RefreshCw className="h-3 w-3" />
              </button>
            </div>
          )}

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-af-border bg-af-bg px-2.5 py-1.5 text-xs text-af-muted">
            <input
              type="checkbox"
              checked={isEnabled}
              onChange={(e) => {
                setIsEnabled(e.target.checked);
                setDirty(true);
              }}
              className="accent-[#C8F169]"
            />
            {isEnabled ? 'Active' : 'Paused'}
          </label>

          {!isNew && savedWorkflow?.trigger?.type === 'WEBHOOK' && (
            <button type="button" onClick={() => setTesterOpen(true)} className="af-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium">
              <PlayCircle className="h-3.5 w-3.5 text-af-accent" /> Test
            </button>
          )}

          {!isNew && (
            <Link to={`/workflows/${id}/executions`} className="af-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium">
              <History className="h-3.5 w-3.5" /> Logs
            </Link>
          )}

          <button type="button" onClick={handleSave} disabled={saving} className="af-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs disabled:opacity-60">
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            {isNew ? 'Save' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* 3-Pane Editor */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {paletteOpen && (
          <NodePalette
            triggerCount={triggerCount}
            actionCount={actionCount}
            onAddNode={(nt, st) => addNodeAtPosition(nt, st)}
            onClose={() => setPaletteOpen(false)}
          />
        )}

        <div className="relative min-w-0 flex-1">
          {!paletteOpen && (
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="af-panel absolute left-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-af-text hover:border-af-border-strong"
            >
              <PanelLeftOpen className="h-3.5 w-3.5 text-af-accent" /> Nodes
            </button>
          )}

          {!configOpen && (
            <button
              type="button"
              onClick={() => setConfigOpen(true)}
              className="af-panel absolute right-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-af-text hover:border-af-border-strong"
            >
              <PanelRightOpen className="h-3.5 w-3.5 text-af-accent" /> Inspector
            </button>
          )}

          <div className="pointer-events-none absolute inset-x-0 top-3 z-10 px-4 sm:px-20">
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
            onSelectNode={(nid) => {
              setSelectedNodeId(nid);
              if (nid) setConfigOpen(true);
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
            onChangeSetupNotes={(next) => {
              setSetupNotes(next);
              setDirty(true);
            }}
            onClose={() => setConfigOpen(false)}
          />
        )}
      </div>

      <WebhookTesterModal workflow={savedWorkflow} isOpen={testerOpen} onClose={() => setTesterOpen(false)} />
    </div>
  );
}

export function WorkflowBuilder() {
  return (
    <AppShell fullBleed>
      <ReactFlowProvider>
        <BuilderInner />
      </ReactFlowProvider>
    </AppShell>
  );
}
