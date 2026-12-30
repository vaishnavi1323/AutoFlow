import { Handle, Position } from '@xyflow/react';
import { Globe, Mail, Timer } from 'lucide-react';

const META = {
  HTTP_REQUEST: { icon: Globe, code: 'HTTP', label: 'HTTP Request', dot: 'bg-af-accent' },
  SEND_EMAIL: { icon: Mail, code: 'MAIL', label: 'Send Email', dot: 'bg-af-copper' },
  DELAY: { icon: Timer, code: 'WAIT', label: 'Delay Timer', dot: 'bg-af-muted' },
};

function getSubtitle(actionType, config) {
  if (!config) return 'Click to configure';
  if (actionType === 'HTTP_REQUEST') return `${config.method || 'POST'} ${config.url || 'No URL'}`;
  if (actionType === 'SEND_EMAIL') return config.to ? `To: ${config.to}` : 'No recipient';
  if (actionType === 'DELAY') return `Pause ${config.delaySeconds || 1}s`;
  return 'Action step';
}

export function ActionNode({ data, selected }) {
  const meta = META[data.actionType] || META.HTTP_REQUEST;
  const Icon = meta.icon;

  return (
    <div
      className={`min-w-[252px] max-w-[280px] overflow-hidden rounded-lg border bg-af-surface shadow-af-card transition ${
        selected
          ? 'border-af-accent ring-1 ring-af-accent/40'
          : 'border-af-border hover:border-af-border-strong'
      }`}
    >
      <Handle type="target" position={Position.Left} />

      <div className="flex items-center justify-between border-b border-af-border bg-af-elevated/70 px-3 py-1.5">
        <span className="flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-widest text-af-muted">
          <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
          ACT • {meta.code}
        </span>
        {data.stepOrder ? (
          <span className="font-mono text-[9px] font-semibold text-af-accent">
            STEP 0{data.stepOrder}
          </span>
        ) : (
          <span className="font-mono text-[9px] font-semibold text-amber-500">
            UNLINKED
          </span>
        )}
      </div>

      <div className="p-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-af-border bg-af-bg text-af-text">
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-sm font-semibold text-af-text">
              {data.label || meta.label}
            </p>
            <p className="mt-0.5 truncate font-mono text-[10px] text-af-muted">
              {getSubtitle(data.actionType, data.config)}
            </p>
          </div>
        </div>
      </div>

      <Handle type="source" position={Position.Right} />
    </div>
  );
}
