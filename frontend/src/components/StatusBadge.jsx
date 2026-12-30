const STATUS_STYLES = {
  QUEUED: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
  RUNNING: 'bg-blue-500/15 text-blue-300 border-blue-400/35',
  RETRYING: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
  SUCCESS: 'bg-[#2DD4BF]/15 text-[#2DD4BF] border-[#2DD4BF]/35',
  FAILED: 'bg-red-500/15 text-red-300 border-red-400/35',
  DLQ: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
};

const DOT_STYLES = {
  QUEUED: 'bg-zinc-400',
  RUNNING: 'bg-blue-400 animate-pulse',
  RETRYING: 'bg-amber-400',
  SUCCESS: 'bg-[#2DD4BF]',
  FAILED: 'bg-red-400',
  DLQ: 'bg-amber-400',
};

export function StatusBadge({ status }) {
  if (!status) {
    return (
      <span className="inline-flex items-center rounded-full border border-[#17333B] bg-teal-950/30 px-2.5 py-0.5 text-[11px] font-medium text-teal-300/70">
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
