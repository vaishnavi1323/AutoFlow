import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  PanelRightClose,
  Plus,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';

const QUICK_VARS = ['{{trigger.payload.email}}', '{{trigger.payload.name}}', '{{trigger.payload.event}}'];

function detectIssuesAndFields(nodes = []) {
  const issues = [];
  const fields = new Set();
  const tokenRegex = /\{\{\s*trigger\.payload\.([a-zA-Z0-9_.-]+)\s*\}\}/g;

  for (const node of nodes) {
    const label = node.data?.label || node.data?.actionType || node.data?.triggerType || 'Node';
    const serialized = JSON.stringify(node.data?.config || {});
    let match;
    while ((match = tokenRegex.exec(serialized)) !== null) fields.add(match[1]);

    if (node.type === 'trigger' && node.data?.triggerType === 'SCHEDULE' && !node.data?.config?.cronExpression?.trim()) {
      issues.push(`${label}: Enter a 5-field cron expression.`);
    }
    if (node.type === 'action' && node.data?.actionType === 'HTTP_REQUEST') {
      const url = node.data?.config?.url || '';
      if (!url.trim()) issues.push(`${label}: Enter a target HTTP URL.`);
      else if (/YOUR_WEBHOOK|YOUR\/WEBHOOK|example\.com/i.test(url)) {
        issues.push(`${label}: Replace placeholder URL.`);
      }
    }
    if (node.type === 'action' && node.data?.actionType === 'SEND_EMAIL' && !(node.data?.config?.to || '').trim()) {
      issues.push(`${label}: Enter a recipient email.`);
    }
  }
  return { issues, detectedFields: Array.from(fields) };
}

export function NodeConfigPanel({
  node,
  nodes = [],
  setupNotes,
  onChangeNode,
  onDeleteNode,
  onChangeSetupNotes,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('config');
  const [headersText, setHeadersText] = useState('{}');
  const [headersError, setHeadersError] = useState('');
  const [newTask, setNewTask] = useState('');
  const [newField, setNewField] = useState('');

  useEffect(() => {
    if (node?.data?.actionType === 'HTTP_REQUEST') {
      setHeadersText(JSON.stringify(node.data.config?.headers || {}, null, 2));
      setHeadersError('');
    }
    if (node) setActiveTab('config');
  }, [node?.id]);

  const { issues, detectedFields } = useMemo(() => detectIssuesAndFields(nodes), [nodes]);
  const notes = setupNotes || { summary: '', requiredFields: [], checklist: [], customNotes: '' };
  const pendingCount = issues.length + (notes.checklist || []).filter((i) => !i.done).length;

  const updateData = (patch) => onChangeNode(node.id, { ...node.data, ...patch });
  const updateConfig = (cfgPatch) =>
    onChangeNode(node.id, { ...node.data, config: { ...(node.data.config || {}), ...cfgPatch } });

  const handleHeadersChange = (value) => {
    setHeadersText(value);
    try {
      const parsed = JSON.parse(value || '{}');
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        setHeadersError('');
        updateConfig({ headers: parsed });
      } else {
        setHeadersError('Headers must be a JSON object');
      }
    } catch {
      setHeadersError('Invalid JSON');
    }
  };

  const insertVar = (field, token) => {
    const curr = node?.data?.config?.[field] || '';
    updateConfig({ [field]: `${curr}${token}` });
  };

  const mergedFields = Array.from(new Set([...(notes.requiredFields || []), ...detectedFields]));

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-af-border bg-af-surface">
      <div className="flex items-center justify-between border-b border-af-border px-3 py-2.5">
        <div className="flex items-center gap-1 rounded-lg border border-af-border bg-af-bg p-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('config')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
              activeTab === 'config' ? 'bg-af-petroleum text-[#C8F169]' : 'text-af-dim hover:text-af-text'
            }`}
          >
            <Sliders className="h-3 w-3" /> Inspector
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('setup')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
              activeTab === 'setup' ? 'bg-af-petroleum text-[#C8F169]' : 'text-af-dim hover:text-af-text'
            }`}
          >
            <ClipboardList className="h-3 w-3" /> To Enter
            {pendingCount > 0 && (
              <span className="rounded bg-af-copper/25 px-1.5 font-mono text-[9px] text-af-copper">
                {pendingCount}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-1">
          {activeTab === 'config' && node && (
            <button
              type="button"
              onClick={() => onDeleteNode(node.id)}
              title="Delete node"
              className="rounded-lg border border-af-border p-1.5 text-af-dim hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Close Inspector"
              className="rounded-lg p-1.5 text-af-dim hover:bg-af-elevated hover:text-af-text"
            >
              <PanelRightClose className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {activeTab === 'config' ? (
        <div className="flex-1 overflow-y-auto">
          {!node ? (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center">
              <p className="font-display text-sm font-semibold text-af-text">No node selected</p>
              <p className="mt-1 text-xs text-af-dim">
                Select any node on the canvas to configure it, or inspect{' '}
                <button type="button" onClick={() => setActiveTab('setup')} className="font-semibold text-af-accent underline">
                  To Enter
                </button>.
              </p>
            </div>
          ) : (
            <div className="space-y-4 p-4">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-af-copper">
                {node.type === 'trigger' ? node.data.triggerType : node.data.actionType}
              </p>

              <div>
                <label className="mb-1 block text-xs font-medium text-af-muted">Node Label</label>
                <input
                  value={node.data.label || ''}
                  onChange={(e) => updateData({ label: e.target.value })}
                  maxLength={80}
                  className="af-input w-full rounded-lg px-3 py-2 text-xs"
                />
              </div>

              {node.type === 'trigger' && node.data.triggerType === 'WEBHOOK' && (
                <div className="rounded-lg border border-af-border-strong bg-af-petroleum/40 p-3 text-xs leading-relaxed text-[#EAE8DE]">
                  Receives HMAC-SHA256 signed <code className="font-mono text-[#C8F169]">POST</code> events.
                  <Link to="/docs" className="mt-2 inline-flex items-center gap-1 font-semibold text-[#C8F169] underline">
                    <BookOpen className="h-3 w-3" /> Website connect guide
                  </Link>
                </div>
              )}

              {node.type === 'trigger' && node.data.triggerType === 'SCHEDULE' && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-af-muted">Cron Expression (5-field)</label>
                    <input
                      value={node.data.config?.cronExpression || ''}
                      onChange={(e) => updateConfig({ cronExpression: e.target.value })}
                      placeholder="0 9 * * *"
                      className="af-input w-full rounded-lg px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-af-muted">Timezone</label>
                    <input
                      value={node.data.config?.timezone || 'UTC'}
                      onChange={(e) => updateConfig({ timezone: e.target.value })}
                      className="af-input w-full rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                </>
              )}

              {node.type === 'action' && node.data.actionType === 'HTTP_REQUEST' && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-af-muted">Method</label>
                    <select
                      value={node.data.config?.method || 'POST'}
                      onChange={(e) => updateConfig({ method: e.target.value })}
                      className="af-input w-full rounded-lg px-3 py-2 text-xs"
                    >
                      <option value="GET">GET</option>
                      <option value="POST">POST</option>
                      <option value="PUT">PUT</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-af-muted">Target URL</label>
                    <input
                      value={node.data.config?.url || ''}
                      onChange={(e) => updateConfig({ url: e.target.value })}
                      placeholder="https://api.example.com/webhook"
                      className="af-input w-full rounded-lg px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-af-muted">Headers (JSON)</label>
                    <textarea rows={4} spellCheck={false} value={headersText} onChange={(e) => handleHeadersChange(e.target.value)} className="af-input w-full rounded-lg px-3 py-2 font-mono text-xs" />
                    {headersError && <p className="mt-1 text-[11px] text-red-400">{headersError}</p>}
                  </div>
                  {(node.data.config?.method || 'POST') !== 'GET' && (
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="text-xs font-medium text-af-muted">JSON Body Template</label>
                      </div>
                      <textarea rows={5} spellCheck={false} value={node.data.config?.bodyTemplate || ''} onChange={(e) => updateConfig({ bodyTemplate: e.target.value })} className="af-input w-full rounded-lg px-3 py-2 font-mono text-xs" />
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {QUICK_VARS.map((v) => (
                          <button key={v} type="button" onClick={() => insertVar('bodyTemplate', v)} className="rounded border border-af-border bg-af-elevated px-1.5 py-0.5 font-mono text-[9px] text-af-accent hover:border-af-accent">
                            +{v.split('.').pop().replace('}}', '')}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-xs font-medium text-af-muted">Timeout (ms, max 15000)</label>
                    <input type="number" min={500} max={15000} step={500} value={node.data.config?.timeoutMs ?? 5000} onChange={(e) => updateConfig({ timeoutMs: Number(e.target.value) })} className="af-input w-full rounded-lg px-3 py-2 text-xs" />
                  </div>
                </>
              )}

              {node.type === 'action' && node.data.actionType === 'SEND_EMAIL' && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-af-muted">Recipient</label>
                    <input value={node.data.config?.to || ''} onChange={(e) => updateConfig({ to: e.target.value })} placeholder="{{trigger.payload.email}}" className="af-input w-full rounded-lg px-3 py-2 text-xs" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-af-muted">Subject</label>
                    <input value={node.data.config?.subject || ''} onChange={(e) => updateConfig({ subject: e.target.value })} placeholder="Welcome to AutoFlow!" className="af-input w-full rounded-lg px-3 py-2 text-xs" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-af-muted">Email Body</label>
                    <textarea rows={6} value={node.data.config?.body || ''} onChange={(e) => updateConfig({ body: e.target.value })} className="af-input w-full rounded-lg px-3 py-2 text-xs" />
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {QUICK_VARS.map((v) => (
                        <button key={v} type="button" onClick={() => insertVar('body', v)} className="rounded border border-af-border bg-af-elevated px-1.5 py-0.5 font-mono text-[9px] text-af-accent hover:border-af-accent">
                          +{v.split('.').pop().replace('}}', '')}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {node.type === 'action' && node.data.actionType === 'DELAY' && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-af-muted">Delay Duration (seconds, 1–300)</label>
                  <input type="number" min={1} max={300} value={node.data.config?.delaySeconds ?? 5} onChange={(e) => updateConfig({ delaySeconds: Number(e.target.value) })} className="af-input w-full rounded-lg px-3 py-2 text-xs" />
                  <p className="mt-1.5 text-[11px] text-af-dim">
                    ≤ 15s executes inline. &gt; 15s parks cleanly in BullMQ delayed state.
                  </p>
                </div>
              )}

              {pendingCount > 0 && (
                <button type="button" onClick={() => setActiveTab('setup')} className="flex w-full items-center justify-between rounded-lg border border-af-copper/40 bg-af-copper/10 px-3 py-2 text-xs text-af-text">
                  <span className="flex items-center gap-1.5"><AlertCircle className="h-3.5 w-3.5 text-af-copper" /> {pendingCount} item(s) to enter</span>
                  <span className="font-mono text-[10px] font-semibold text-af-copper">OPEN →</span>
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          <div className="rounded-lg border border-af-border bg-af-bg p-3">
            <h3 className="font-display text-xs font-bold text-af-text">What You Need to Enter</h3>
            <p className="mt-1 text-[11px] leading-relaxed text-af-muted">
              {notes.summary || 'Track placeholder URLs, required payload fields, and notes before deploying.'}
            </p>
          </div>

          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-af-dim">Auto-Detected ({issues.length})</p>
            {issues.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-500">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> All fields look ready!
              </div>
            ) : (
              <ul className="space-y-1.5">
                {issues.map((iss, i) => (
                  <li key={i} className="flex items-start gap-2 rounded-lg border border-af-copper/40 bg-af-copper/10 px-3 py-2 text-[11px] text-af-text">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-af-copper" />
                    <span>{iss}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-af-dim">Required Payload Keys</p>
            <div className="flex flex-wrap gap-1.5">
              {mergedFields.map((f) => (
                <span key={f} className="inline-flex items-center gap-1 rounded border border-af-border bg-af-elevated px-2 py-0.5 font-mono text-[10px] text-af-accent">
                  {f}
                  {(notes.requiredFields || []).includes(f) && (
                    <button type="button" onClick={() => onChangeSetupNotes?.({ ...notes, requiredFields: notes.requiredFields.filter((x) => x !== f) })} className="text-af-dim hover:text-red-400">
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = newField.trim().replace(/^\{\{|\}\}$/g, '');
                if (!val) return;
                onChangeSetupNotes?.({ ...notes, requiredFields: Array.from(new Set([...(notes.requiredFields || []), val])) });
                setNewField('');
              }}
              className="mt-2 flex gap-1.5"
            >
              <input value={newField} onChange={(e) => setNewField(e.target.value)} placeholder="Add field (e.g. orderId)" className="af-input flex-1 rounded-lg px-2.5 py-1.5 font-mono text-xs" />
              <button type="submit" className="af-btn-secondary rounded-lg p-1.5"><Plus className="h-3.5 w-3.5" /></button>
            </form>
          </div>

          <div>
            <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-af-dim">Setup Checklist</p>
            <div className="space-y-1.5">
              {(notes.checklist || []).map((item, idx) => (
                <div key={idx} className="flex items-start gap-2 rounded-lg border border-af-border bg-af-bg px-2.5 py-2">
                  <input
                    type="checkbox"
                    checked={Boolean(item.done)}
                    onChange={() =>
                      onChangeSetupNotes?.({
                        ...notes,
                        checklist: notes.checklist.map((it, i) => (i === idx ? { ...it, done: !it.done } : it)),
                      })
                    }
                    className="mt-0.5 accent-[#C8F169]"
                  />
                  <span className={`flex-1 text-[11px] ${item.done ? 'text-af-dim line-through' : 'text-af-text'}`}>
                    {item.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeSetupNotes?.({ ...notes, checklist: notes.checklist.filter((_, i) => i !== idx) })}
                    className="text-af-dim hover:text-red-400"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTask.trim()) return;
                onChangeSetupNotes?.({ ...notes, checklist: [...(notes.checklist || []), { label: newTask.trim(), done: false }] });
                setNewTask('');
              }}
              className="mt-2 flex gap-1.5"
            >
              <input value={newTask} onChange={(e) => setNewTask(e.target.value)} placeholder="Add reminder..." className="af-input flex-1 rounded-lg px-2.5 py-1.5 text-xs" />
              <button type="submit" className="af-btn-secondary rounded-lg p-1.5"><Plus className="h-3.5 w-3.5" /></button>
            </form>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-af-dim">Custom Setup Notes</label>
            <textarea
              rows={4}
              value={notes.customNotes || ''}
              onChange={(e) => onChangeSetupNotes?.({ ...notes, customNotes: e.target.value })}
              placeholder="Write down values to enter before going live (never paste real secrets)..."
              className="af-input w-full rounded-lg p-2.5 text-xs"
            />
          </div>

          <Link to="/docs" className="af-btn-primary flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs">
            <BookOpen className="h-3.5 w-3.5" /> Open Connect Guide
          </Link>
        </div>
      )}
    </aside>
  );
}
