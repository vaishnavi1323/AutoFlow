import { Clock, Globe, GripVertical, Mail, PanelLeftClose, Timer, Webhook } from 'lucide-react';

const TRIGGERS = [
  {
    nodeType: 'trigger',
    subType: 'WEBHOOK',
    title: 'Webhook Trigger',
    description: 'Signed HTTP POST event',
    icon: Webhook,
    accent: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  {
    nodeType: 'trigger',
    subType: 'SCHEDULE',
    title: 'Schedule Trigger',
    description: 'Recurring cron expression',
    icon: Clock,
    accent: 'bg-violet-50 text-violet-700 border-violet-200',
  },
];

const ACTIONS = [
  {
    nodeType: 'action',
    subType: 'HTTP_REQUEST',
    title: 'HTTP Request',
    description: 'GET / POST / PUT external API',
    icon: Globe,
    accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    nodeType: 'action',
    subType: 'SEND_EMAIL',
    title: 'Send Email',
    description: 'Templated email notification',
    icon: Mail,
    accent: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    nodeType: 'action',
    subType: 'DELAY',
    title: 'Delay',
    description: 'Wait 1–300 seconds',
    icon: Timer,
    accent: 'bg-sky-50 text-sky-700 border-sky-200',
  },
];

function PaletteItem({ item, disabled, onClickAdd }) {
  const Icon = item.icon;

  const onDragStart = (event) => {
    if (disabled) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData(
      'application/autoflow-node',
      JSON.stringify({ nodeType: item.nodeType, subType: item.subType })
    );
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <button
      type="button"
      draggable={!disabled}
      onDragStart={onDragStart}
      onClick={() => !disabled && onClickAdd(item.nodeType, item.subType)}
      disabled={disabled}
      className={`group flex w-full items-center gap-2.5 rounded-xl border border-zinc-200 bg-white p-2.5 text-left transition-all duration-150 ${
        disabled
          ? 'cursor-not-allowed opacity-40'
          : 'cursor-black hover:border-zinc-900 hover:bg-zinc-50 hover:shadow-sm'
      }`}
    >
      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${item.accent}`}>
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-zinc-900">{item.title}</p>
        <p className="truncate text-[11px] text-zinc-500">{item.description}</p>
      </div>
      {!disabled && <GripVertical className="h-3.5 w-3.5 shrink-0 text-zinc-300 group-hover:text-zinc-600" />}
    </button>
  );
}

export function NodePalette({ triggerCount, actionCount, onAddNode, onClose }) {
  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-zinc-200 bg-zinc-50/70">
      <div className="flex items-start justify-between border-b border-zinc-200 px-4 py-3.5">
        <div>
          <h2 className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">
            Node Palette
          </h2>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            Drag or click to add nodes.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            title="Close Node Palette"
            className="rounded-lg p-1 text-zinc-400 transition hover:bg-zinc-200/70 hover:text-zinc-900"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-3">
        <div>
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
              Triggers
            </span>
            <span className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-600">
              {triggerCount}/1
            </span>
          </div>
          <div className="space-y-2">
            {TRIGGERS.map((item) => (
              <PaletteItem
                key={item.subType}
                item={item}
                disabled={triggerCount >= 1}
                onClickAdd={onAddNode}
              />
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
              Actions
            </span>
            <span className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-600">
              {actionCount}/3
            </span>
          </div>
          <div className="space-y-2">
            {ACTIONS.map((item) => (
              <PaletteItem
                key={item.subType}
                item={item}
                disabled={actionCount >= 3}
                onClickAdd={onAddNode}
              />
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-3 text-[11px] leading-relaxed text-zinc-500">
          <p className="font-semibold text-zinc-900">Chain Rules</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            <li>Exactly 1 Trigger node</li>
            <li>1 to 3 Action nodes</li>
            <li>Strict linear chain</li>
            <li>
              Templates:{' '}
              <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[10px] text-zinc-800">
                {'{{trigger.payload.email}}'}
              </code>
            </li>
          </ul>
        </div>
      </div>
    </aside>
  );
}
