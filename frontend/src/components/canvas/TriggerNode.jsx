import { Handle, Position } from '@xyflow/react';
import { Clock, Webhook } from 'lucide-react';

export function TriggerNode({ data, selected }) {
  const isSchedule = data.triggerType === 'SCHEDULE';
  const Icon = isSchedule ? Clock : Webhook;

  return (
    <div
      className={`min-w-[252px] overflow-hidden rounded-lg border bg-af-surface shadow-af-card transition ${
        selected
          ? 'border-af-accent ring-1 ring-af-accent/40'
          : 'border-af-border hover:border-af-border-strong'
      }`}
    >
      <div className="flex items-center justify-between border-b border-af-border bg-af-elevated/70 px-3 py-1.5">
        <span className="flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-widest text-af-text">
          <span className="h-1.5 w-1.5 rounded-full bg-af-accent" />
          TRG • {isSchedule ? 'SCHEDULE' : 'WEBHOOK'}
        </span>
        <span className="font-mono text-[9px] text-af-dim">ENTRY</span>
      </div>

      <div className="p-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-af-border bg-af-bg text-af-text">
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-sm font-semibold text-af-text">
              {data.label || (isSchedule ? 'Scheduled Trigger' : 'Webhook Trigger')}
            </p>
            <p className="mt-0.5 truncate font-mono text-[10px] text-af-muted">
              {isSchedule ? data.config?.cronExpression || 'No cron set' : 'POST • HMAC-SHA256'}
            </p>
          </div>
        </div>
      </div>

      <Handle type="source" position={Position.Right} />
    </div>
  );
}
