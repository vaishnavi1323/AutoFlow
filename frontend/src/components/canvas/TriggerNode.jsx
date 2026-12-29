import { Handle, Position } from '@xyflow/react';
import { Clock, Webhook } from 'lucide-react';

export function TriggerNode({ data, selected }) {
  const isSchedule = data.triggerType === 'SCHEDULE';
  const Icon = isSchedule ? Clock : Webhook;

  return (
    <div
      className={`cursor-black min-w-[235px] rounded-2xl border bg-white px-4 py-3.5 shadow-sm transition-all duration-150 hover:border-zinc-900 hover:shadow-md ${
        selected ? 'border-zinc-950 ring-2 ring-zinc-950/10' : 'border-zinc-200'
      }`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
            isSchedule
              ? 'border-violet-200 bg-violet-50 text-violet-700'
              : 'border-blue-200 bg-blue-50 text-blue-700'
          }`}
        >
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
            Trigger
          </p>
          <p className="truncate text-sm font-semibold text-zinc-950">
            {data.label || (isSchedule ? 'Schedule' : 'Webhook')}
          </p>
        </div>
      </div>

      <div className="mt-3 border-t border-zinc-100 pt-2 text-[11px] text-zinc-500">
        {isSchedule ? (
          <span className="font-mono">{data.config?.cronExpression || 'No cron set'}</span>
        ) : (
          <span>HMAC-SHA256 verified POST</span>
        )}
      </div>

      <Handle type="source" position={Position.Right} />
    </div>
  );
}
