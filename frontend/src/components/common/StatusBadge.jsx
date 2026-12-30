const STATUS_MAP = {
  QUEUED: {
    pill: 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400 dark:text-zinc-300',
    dot: 'bg-zinc-400',
  },
  RUNNING: {
    pill: 'border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-300',
    dot: 'bg-sky-500 animate-pulse',
  },
  RETRYING: {
    pill: 'border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-300',
    dot: 'bg-amber-500 animate-pulse',
  },
  SUCCESS: {
    pill: 'border-emerald-600/35 bg-emerald-500/12 text-emerald-800 dark:text-emerald-300',
    dot: 'bg-emerald-500',
  },
  FAILED: {
    pill: 'border-red-500/35 bg-red-500/12 text-red-700 dark:text-red-300',
    dot: 'bg-red-500',
  },
  DLQ: {
    pill: 'border-red-600/45 bg-red-500/15 text-red-800 dark:text-red-300',
    dot: 'bg-red-500',
  },
};

export function StatusBadge({ status }) {
  if (!status) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded border border-af-border bg-af-elevated px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-af-dim">
        Idle
      </span>
    );
  }
  const key = String(status).toUpperCase();
  const cfg = STATUS_MAP[key] || STATUS_MAP.QUEUED;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${cfg.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {key}
    </span>
  );
}
