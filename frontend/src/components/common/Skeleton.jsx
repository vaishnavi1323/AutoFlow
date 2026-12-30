export function Skeleton({ className = '' }) {
  return (
    <div
      className={`animate-pulse rounded-lg border border-af-border/40 bg-af-elevated/80 ${className}`}
    />
  );
}

export function MetricSkeleton() {
  return (
    <div className="af-panel rounded-xl p-5">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-4 h-8 w-20" />
      <Skeleton className="mt-3 h-2.5 w-28" />
    </div>
  );
}
