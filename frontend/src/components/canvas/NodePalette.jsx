import { useMemo, useState } from 'react';
import { Clock, Globe, GripVertical, Mail, PanelLeftClose, Search, Timer, Webhook } from 'lucide-react';

const TRIGGERS = [
  { nodeType: 'trigger', subType: 'WEBHOOK', title: 'Webhook Received', description: 'HMAC-signed HTTP POST', icon: Webhook },
  { nodeType: 'trigger', subType: 'SCHEDULE', title: 'Scheduled Trigger', description: 'Repeatable cron schedule', icon: Clock },
];

const ACTIONS = [
  { nodeType: 'action', subType: 'HTTP_REQUEST', title: 'HTTP Request', description: 'Call GET / POST / PUT API', icon: Globe },
  { nodeType: 'action', subType: 'SEND_EMAIL', title: 'Send Email', description: 'Templated notification', icon: Mail },
  { nodeType: 'action', subType: 'DELAY', title: 'Delay', description: 'Pause 1–300 seconds', icon: Timer },
];

function PaletteItem({ item, disabled, onClickAdd }) {
  const Icon = item.icon;
  const onDragStart = (e) => {
    if (disabled) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('application/autoflow-node', JSON.stringify({ nodeType: item.nodeType, subType: item.subType }));
    e.dataTransfer.effectAllowed = 'move';
  };

  return (
    <button
      type="button"
      draggable={!disabled}
      onDragStart={onDragStart}
      onClick={() => !disabled && onClickAdd(item.nodeType, item.subType)}
      disabled={disabled}
      className={`group flex w-full items-center gap-2.5 rounded-lg border border-af-border bg-af-bg p-2.5 text-left transition ${
        disabled ? 'cursor-not-allowed opacity-35' : 'cursor-grab hover:border-af-border-strong hover:bg-af-elevated active:cursor-grabbing'
      }`}
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-af-border bg-af-petroleum/60 text-af-accent">
        <Icon className="h-3.5 w-3.5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-af-text">{item.title}</p>
        <p className="truncate text-[10px] text-af-dim">{item.description}</p>
      </div>
      {!disabled && <GripVertical className="h-3.5 w-3.5 shrink-0 text-af-dim group-hover:text-af-accent" />}
    </button>
  );
}

export function NodePalette({ triggerCount, actionCount, onAddNode, onClose }) {
  const [query, setQuery] = useState('');

  const filteredTriggers = useMemo(
    () => TRIGGERS.filter((t) => `${t.title} ${t.description}`.toLowerCase().includes(query.toLowerCase())),
    [query]
  );
  const filteredActions = useMemo(
    () => ACTIONS.filter((a) => `${a.title} ${a.description}`.toLowerCase().includes(query.toLowerCase())),
    [query]
  );

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-af-border bg-af-surface">
      <div className="flex items-start justify-between border-b border-af-border px-3.5 py-3">
        <div>
          <h2 className="font-mono text-[10px] font-semibold uppercase tracking-widest text-af-accent">
            Node Library
          </h2>
          <p className="mt-0.5 text-[11px] text-af-dim">Drag or click to place</p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            title="Close Node Library"
            className="rounded-lg p-1 text-af-dim hover:bg-af-elevated hover:text-af-text"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="border-b border-af-border p-2.5">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-af-dim" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search nodes..."
            className="af-input w-full rounded-lg py-1.5 pl-8 pr-2.5 text-xs"
          />
        </div>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-3">
        <div>
          <div className="mb-2 flex items-center justify-between px-1 font-mono text-[10px] uppercase tracking-wider text-af-dim">
            <span>Triggers</span>
            <span>{triggerCount}/1</span>
          </div>
          <div className="space-y-2">
            {filteredTriggers.map((item) => (
              <PaletteItem key={item.subType} item={item} disabled={triggerCount >= 1} onClickAdd={onAddNode} />
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between px-1 font-mono text-[10px] uppercase tracking-wider text-af-dim">
            <span>Actions</span>
            <span>{actionCount}/3</span>
          </div>
          <div className="space-y-2">
            {filteredActions.map((item) => (
              <PaletteItem key={item.subType} item={item} disabled={actionCount >= 3} onClickAdd={onAddNode} />
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-af-border bg-af-bg p-3 text-[11px] leading-relaxed text-af-dim">
          <p className="font-semibold text-af-text">Execution Rules</p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
            <li>Exactly 1 Trigger node</li>
            <li>Max 3 sequential Actions</li>
            <li>Strict linear chain (no cycles)</li>
          </ul>
        </div>
      </div>
    </aside>
  );
}
