const STATUS_STYLES = {
  QUEUED: 'bg-zinc-100 text-zinc-700 border-zinc-200',
  RUNNING: 'bg-blue-50 text-blue-700 border-blue-200',
  RETRYING: 'bg-amber-50 text-amber-700 border-amber-200',
  SUCCESS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FAILED: 'bg-red-50 text-red-700 border-red-200',
  DLQ: 'bg-red-50 text-red-700 border-red-200',
};

const DOT_STYLES = {
  QUEUED: 'bg-zinc-400',
  RUNNING: 'bg-blue-500 animate-pulse',
  RETRYING: 'bg-amber-500',
  SUCCESS: 'bg-emerald-500',
  FAILED: 'bg-red-500',
  DLQ: 'bg-red-500',
};

export function StatusBadge({ status }) {
  if (!status) {
    return (
      <span className="inline-flex items-center rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[11px] font-medium text-zinc-500">
        No runs yet
      </span>
    );
  }
  const key = String(status).toUpperCase();
  const classes = STATUS_STYLES[key] || STATUS_STYLES.QUEUED;
  const dot = DOT_STYLES[key] || DOT_STYLES.QUEUED;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${classes}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {key}
    </span>
  );
}
