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

function detectIssuesAndFields(nodes = []) {
  const issues = [];
  const fields = new Set();
  const tokenRegex = /\{\{\s*trigger\.payload\.([a-zA-Z0-9_.-]+)\s*\}\}/g;

  for (const node of nodes) {
    const label = node.data?.label || node.data?.actionType || node.data?.triggerType || 'Node';
    const serialized = JSON.stringify(node.data?.config || {});
    let match;
    while ((match = tokenRegex.exec(serialized)) !== null) {
      fields.add(match[1]);
    }

    if (node.type === 'trigger' && node.data?.triggerType === 'SCHEDULE') {
      if (!node.data?.config?.cronExpression?.trim()) {
        issues.push(`${label}: Enter a 5-field cron expression (e.g. 0 9 * * *).`);
      }
    }

    if (node.type === 'action' && node.data?.actionType === 'HTTP_REQUEST') {
      const url = node.data?.config?.url || '';
      if (!url.trim()) {
        issues.push(`${label}: Enter a target HTTP URL.`);
      } else if (/YOUR_WEBHOOK|YOUR\/WEBHOOK|example\.com/i.test(url)) {
        issues.push(`${label}: Replace placeholder URL (${url.slice(0, 40)}${url.length > 40 ? '...' : ''}).`);
      }
    }

    if (node.type === 'action' && node.data?.actionType === 'SEND_EMAIL') {
      const to = node.data?.config?.to || '';
      if (!to.trim()) {
        issues.push(`${label}: Enter a recipient email or {{trigger.payload.email}}.`);
      }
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
    if (node) {
      setActiveTab('config');
    }
  }, [node?.id]);

  const { issues, detectedFields } = useMemo(() => detectIssuesAndFields(nodes), [nodes]);

  const notes = setupNotes || {
    summary: '',
    requiredFields: [],
    checklist: [],
    customNotes: '',
  };

  const pendingTaskCount =
    issues.length + (notes.checklist || []).filter((item) => !item.done).length;

  const updateData = (patch) => {
    onChangeNode(node.id, {
      ...node.data,
      ...patch,
    });
  };

  const updateConfig = (configPatch) => {
    onChangeNode(node.id, {
      ...node.data,
      config: {
        ...(node.data.config || {}),
        ...configPatch,
      },
    });
  };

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

  const handleAddTask = (e) => {
    e.preventDefault();
    const label = newTask.trim();
    if (!label) return;
    onChangeSetupNotes?.({
      ...notes,
      checklist: [...(notes.checklist || []), { label, done: false }],
    });
    setNewTask('');
  };

  const handleToggleTask = (index) => {
    const next = (notes.checklist || []).map((item, idx) =>
      idx === index ? { ...item, done: !item.done } : item
    );
    onChangeSetupNotes?.({ ...notes, checklist: next });
  };

  const handleRemoveTask = (index) => {
    const next = (notes.checklist || []).filter((_item, idx) => idx !== index);
    onChangeSetupNotes?.({ ...notes, checklist: next });
  };

  const handleAddField = (e) => {
    e.preventDefault();
    const field = newField.trim().replace(/^\{\{|\}\}$/g, '');
    if (!field) return;
    const existing = new Set(notes.requiredFields || []);
    existing.add(field);
    onChangeSetupNotes?.({ ...notes, requiredFields: Array.from(existing) });
    setNewField('');
  };

  const handleRemoveField = (field) => {
    onChangeSetupNotes?.({
      ...notes,
      requiredFields: (notes.requiredFields || []).filter((f) => f !== field),
    });
  };

  const mergedFields = Array.from(new Set([...(notes.requiredFields || []), ...detectedFields]));

  const inputClass =
    'w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-zinc-900 focus:outline-none';
  const labelClass = 'mb-1 block text-xs font-medium text-zinc-700';

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-zinc-200 bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-200 px-3 py-2.5">
        <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-0.5">
          <button
            type="button"
            onClick={() => setActiveTab('config')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
              activeTab === 'config'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <Sliders className="h-3 w-3" />
            Node
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('setup')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
              activeTab === 'setup'
                ? 'bg-white text-zinc-950 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <ClipboardList className="h-3 w-3" />
            To Enter
            {pendingTaskCount > 0 && (
              <span className="rounded-full bg-amber-100 px-1.5 py-0.2 text-[10px] font-bold text-amber-800">
                {pendingTaskCount}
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
              className="rounded-lg border border-zinc-200 p-1.5 text-zinc-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Close Configuration Panel"
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-900"
            >
              <PanelRightClose className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Tab 1: Selected Node Config */}
      {activeTab === 'config' && (
        <div className="flex-1 overflow-y-auto">
          {!node ? (
            <div className="flex h-full flex-col items-center justify-center p-6 text-center">
              <p className="text-sm font-semibold text-zinc-800">No node selected</p>
              <p className="mt-1 text-xs text-zinc-500">
                Click any Trigger or Action node to edit its settings, or open{' '}
                <button
                  type="button"
                  onClick={() => setActiveTab('setup')}
                  className="font-semibold text-zinc-950 underline underline-offset-2"
                >
                  To Enter
                </button>{' '}
                to see what still needs configuring.
              </p>
            </div>
          ) : (
            <div className="space-y-4 p-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                  {node.type === 'trigger' ? node.data.triggerType : node.data.actionType}
                </p>
              </div>

              <div>
                <label className={labelClass}>Node Label</label>
                <input
                  type="text"
                  value={node.data.label || ''}
                  onChange={(e) => updateData({ label: e.target.value })}
                  maxLength={80}
                  className={inputClass}
                />
              </div>

              {node.type === 'trigger' && node.data.triggerType === 'WEBHOOK' && (
                <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-xs leading-relaxed text-blue-900">
                  Receives HMAC-SHA256 signed <code className="font-mono">POST</code> requests at{' '}
                  <code className="font-mono">/api/hooks/:workflowId</code>.
                  <Link
                    to="/docs"
                    className="mt-2 inline-flex items-center gap-1 font-semibold text-blue-700 underline underline-offset-2"
                  >
                    <BookOpen className="h-3 w-3" />
                    How to connect your website
                  </Link>
                </div>
              )}

              {node.type === 'trigger' && node.data.triggerType === 'SCHEDULE' && (
                <>
                  <div>
                    <label className={labelClass}>Cron Expression (5-field)</label>
                    <input
                      type="text"
                      value={node.data.config?.cronExpression || ''}
                      onChange={(e) => updateConfig({ cronExpression: e.target.value })}
                      placeholder="0 9 * * *"
                      className={`${inputClass} font-mono`}
                    />
                    <p className="mt-1 text-[11px] text-zinc-400">
                      Example: <code className="font-mono">*/5 * * * *</code> (every 5 min),{' '}
                      <code className="font-mono">0 9 * * *</code> (daily 9am).
                    </p>
                  </div>

                  <div>
                    <label className={labelClass}>Timezone</label>
                    <input
                      type="text"
                      value={node.data.config?.timezone || 'UTC'}
                      onChange={(e) => updateConfig({ timezone: e.target.value })}
                      placeholder="UTC"
                      className={inputClass}
                    />
                  </div>
                </>
              )}

              {node.type === 'action' && node.data.actionType === 'HTTP_REQUEST' && (
                <>
                  <div>
                    <label className={labelClass}>HTTP Method</label>
                    <select
                      value={node.data.config?.method || 'POST'}
                      onChange={(e) => updateConfig({ method: e.target.value })}
                      className={inputClass}
                    >
                      <option value="GET">GET</option>
                      <option value="POST">POST</option>
                      <option value="PUT">PUT</option>
                    </select>
                  </div>

                  <div>
                    <label className={labelClass}>URL</label>
                    <input
                      type="text"
                      value={node.data.config?.url || ''}
                      onChange={(e) => updateConfig({ url: e.target.value })}
                      placeholder="https://api.example.com/webhook"
                      className={`${inputClass} font-mono`}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Headers (JSON)</label>
                    <textarea
                      rows={4}
                      spellCheck={false}
                      value={headersText}
                      onChange={(e) => handleHeadersChange(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                    {headersError && <p className="mt-1 text-[11px] text-red-600">{headersError}</p>}
                  </div>

                  {(node.data.config?.method || 'POST') !== 'GET' && (
                    <div>
                      <label className={labelClass}>Body Template (JSON)</label>
                      <textarea
                        rows={5}
                        spellCheck={false}
                        value={node.data.config?.bodyTemplate || ''}
                        onChange={(e) => updateConfig({ bodyTemplate: e.target.value })}
                        placeholder='{"email": "{{trigger.payload.email}}"}'
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                  )}

                  <div>
                    <label className={labelClass}>Timeout (ms, max 15000)</label>
                    <input
                      type="number"
                      min={500}
                      max={15000}
                      step={500}
                      value={node.data.config?.timeoutMs ?? 5000}
                      onChange={(e) => updateConfig({ timeoutMs: Number(e.target.value) })}
                      className={inputClass}
                    />
                  </div>
                </>
              )}

              {node.type === 'action' && node.data.actionType === 'SEND_EMAIL' && (
                <>
                  <div>
                    <label className={labelClass}>To</label>
                    <input
                      type="text"
                      value={node.data.config?.to || ''}
                      onChange={(e) => updateConfig({ to: e.target.value })}
                      placeholder="{{trigger.payload.email}}"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Subject</label>
                    <input
                      type="text"
                      value={node.data.config?.subject || ''}
                      onChange={(e) => updateConfig({ subject: e.target.value })}
                      placeholder="Welcome!"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Body</label>
                    <textarea
                      rows={6}
                      value={node.data.config?.body || ''}
                      onChange={(e) => updateConfig({ body: e.target.value })}
                      placeholder="Hi {{trigger.payload.name}},"
                      className={inputClass}
                    />
                  </div>
                </>
              )}

              {node.type === 'action' && node.data.actionType === 'DELAY' && (
                <div>
                  <label className={labelClass}>Delay Duration (seconds, 1–300)</label>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={node.data.config?.delaySeconds ?? 5}
                    onChange={(e) => updateConfig({ delaySeconds: Number(e.target.value) })}
                    className={inputClass}
                  />
                  <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
                    Delays ≤ 15s wait inline. Delays &gt; 15s reschedule the BullMQ job cleanly.
                  </p>
                </div>
              )}

              {/* Compact reminder bar linking straight to Setup Notes tab */}
              {pendingTaskCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('setup')}
                  className="flex w-full items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-left text-xs text-amber-900 transition hover:bg-amber-100/70"
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {pendingTaskCount} setup item{pendingTaskCount === 1 ? '' : 's'} to fill in
                  </span>
                  <span className="font-semibold underline">Open →</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Dedicated Blank "What You Need to Enter / Setup Notes" Section */}
      {activeTab === 'setup' && (
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
            <h3 className="text-xs font-bold text-zinc-950">What You Need to Enter</h3>
            <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">
              {notes.summary ||
                'Track placeholder URLs, API keys, and payload fields you still need to configure before going live.'}
            </p>
          </div>

          {/* Auto-detected missing / placeholder inputs */}
          <div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">
              Auto-Detected Issues ({issues.length})
            </p>
            {issues.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                No placeholders or missing URLs detected!
              </div>
            ) : (
              <ul className="space-y-1.5">
                {issues.map((issue, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 text-[11px] leading-snug text-amber-900"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{issue}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Required Website JSON Payload Fields */}
          <div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">
              Required Website Payload Fields
            </p>
            <div className="flex flex-wrap gap-1.5">
              {mergedFields.length === 0 ? (
                <p className="text-[11px] text-zinc-400">No template fields added yet.</p>
              ) : (
                mergedFields.map((field) => {
                  const isCustom = (notes.requiredFields || []).includes(field);
                  return (
                    <span
                      key={field}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[11px] text-zinc-800"
                    >
                      {field}
                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => handleRemoveField(field)}
                          className="text-zinc-400 hover:text-red-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </span>
                  );
                })
              )}
            </div>
            <form onSubmit={handleAddField} className="mt-2 flex items-center gap-1.5">
              <input
                type="text"
                value={newField}
                onChange={(e) => setNewField(e.target.value)}
                placeholder="Add field (e.g. orderId)"
                className={`${inputClass} py-1.5 font-mono`}
              />
              <button
                type="submit"
                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-700 hover:bg-zinc-100"
                title="Add field"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>

          {/* Interactive Blank Setup Checklist */}
          <div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-zinc-400">
              Setup Checklist
            </p>
            <div className="space-y-1.5">
              {(notes.checklist || []).map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-2"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(item.done)}
                    onChange={() => handleToggleTask(idx)}
                    className="mt-0.5 rounded border-zinc-300 text-zinc-950 focus:ring-zinc-950"
                  />
                  <span
                    className={`flex-1 text-[11px] leading-snug ${
                      item.done ? 'text-zinc-400 line-through' : 'text-zinc-800'
                    }`}
                  >
                    {item.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveTask(idx)}
                    className="text-zinc-300 hover:text-red-500"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
            <form onSubmit={handleAddTask} className="mt-2 flex items-center gap-1.5">
              <input
                type="text"
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                placeholder="Add a reminder to enter later..."
                className={`${inputClass} py-1.5`}
              />
              <button
                type="submit"
                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-700 hover:bg-zinc-100"
                title="Add checklist item"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>

          {/* Dedicated Blank Free-Text Notes Box */}
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-widest text-zinc-400">
              Custom Notes / Keys To Paste Later
            </label>
            <textarea
              rows={5}
              value={notes.customNotes || ''}
              onChange={(e) => onChangeSetupNotes?.({ ...notes, customNotes: e.target.value })}
              placeholder="Write down what values you still need to enter here (e.g. target API URL, Discord channel, owner email, website event name)..."
              className={inputClass}
            />
            <p className="mt-1 text-[10px] text-zinc-400">
              Saved with your workflow when you click Save. Do not paste real secret keys here.
            </p>
          </div>

          <Link
            to="/docs"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-3 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Open Connect Website Guide
          </Link>
        </div>
      )}
    </aside>
  );
}
