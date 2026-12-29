import { Handle, Position } from '@xyflow/react';
import { Globe, Mail, Timer } from 'lucide-react';

const ACTION_META = {
  HTTP_REQUEST: {
    icon: Globe,
    box: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    label: 'HTTP Request',
  },
  SEND_EMAIL: {
    icon: Mail,
    box: 'border-amber-200 bg-amber-50 text-amber-700',
    label: 'Send Email',
  },
  DELAY: {
    icon: Timer,
    box: 'border-sky-200 bg-sky-50 text-sky-700',
    label: 'Delay',
  },
};

function getSubtitle(actionType, config) {
  if (!config) return 'Click to configure';
  if (actionType === 'HTTP_REQUEST') {
    return `${config.method || 'POST'} ${config.url || 'No URL'}`;
  }
  if (actionType === 'SEND_EMAIL') {
    return config.to ? `To: ${config.to}` : 'No recipient';
  }
  if (actionType === 'DELAY') {
    return `Wait ${config.delaySeconds || 1}s`;
  }
  return 'Action step';
}

export function ActionNode({ data, selected }) {
  const meta = ACTION_META[data.actionType] || ACTION_META.HTTP_REQUEST;
  const Icon = meta.icon;

  return (
    <div
      className={`cursor-black min-w-[240px] max-w-[270px] rounded-2xl border bg-white px-4 py-3.5 shadow-sm transition-all duration-150 hover:border-zinc-900 hover:shadow-md ${
        selected ? 'border-zinc-950 ring-2 ring-zinc-950/10' : 'border-zinc-200'
      }`}
    >
      <Handle type="target" position={Position.Left} />

      <div className="flex items-center gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${meta.box}`}
        >
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
              {meta.label}
            </p>
            {data.stepOrder ? (
              <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700">
                Step {data.stepOrder}
              </span>
            ) : (
              <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                Unlinked
              </span>
            )}
          </div>
          <p className="truncate text-sm font-semibold text-zinc-950">
            {data.label || meta.label}
          </p>
        </div>
      </div>

      <div className="mt-3 border-t border-zinc-100 pt-2">
        <p className="truncate font-mono text-[11px] text-zinc-500">
          {getSubtitle(data.actionType, data.config)}
        </p>
      </div>

      <Handle type="source" position={Position.Right} />
    </div>
  );
}
