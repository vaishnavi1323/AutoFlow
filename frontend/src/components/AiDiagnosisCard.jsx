import { CheckCircle2, Loader2, Sparkles, Wrench } from 'lucide-react';

export function AiDiagnosisCard({ diagnosis, cached, onApplyPatch, applyingPatch }) {
  if (!diagnosis) return null;

  const canApply =
    typeof onApplyPatch === 'function' &&
    diagnosis.patchedActionConfig &&
    Object.keys(diagnosis.patchedActionConfig).length > 0 &&
    diagnosis.patchedStepOrder >= 1;

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-indigo-950">AI Failure Doctor</h4>
            {diagnosis.diagnosedAt && (
              <p className="text-[11px] text-indigo-700/80">
                {cached ? 'Cached diagnosis • ' : 'Fresh diagnosis • '}
                {new Date(diagnosis.diagnosedAt).toLocaleString()}
              </p>
            )}
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-white px-2 py-0.5 text-[10px] font-medium text-indigo-700">
          <CheckCircle2 className="h-3 w-3" />
          Secrets redacted
        </span>
      </div>

      <div className="space-y-3 text-xs">
        <div>
          <p className="font-semibold uppercase tracking-wide text-indigo-900/70">Root Cause</p>
          <p className="mt-0.5 font-medium text-zinc-900">{diagnosis.rootCause}</p>
        </div>

        <div>
          <p className="font-semibold uppercase tracking-wide text-indigo-900/70">Explanation</p>
          <p className="mt-0.5 leading-relaxed text-zinc-700">{diagnosis.explanation}</p>
        </div>

        <div className="rounded-lg border border-indigo-100 bg-white p-3">
          <p className="flex items-center gap-1 font-semibold text-zinc-900">
            <Wrench className="h-3.5 w-3.5 text-indigo-600" />
            Suggested Fix
          </p>
          <p className="mt-1 leading-relaxed text-zinc-700">{diagnosis.suggestedFix}</p>
        </div>

        {diagnosis.patchedActionConfig && (
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="font-semibold uppercase tracking-wide text-indigo-900/70">
                Suggested Patch
                {diagnosis.patchedStepOrder ? ` (Step ${diagnosis.patchedStepOrder})` : ''}
              </p>
              {canApply && (
                <button
                  type="button"
                  onClick={onApplyPatch}
                  disabled={applyingPatch}
                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
                >
                  {applyingPatch ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Wrench className="h-3 w-3" />
                  )}
                  Apply Fix to Workflow
                </button>
              )}
            </div>
            <pre className="max-h-40 overflow-auto rounded-lg border border-indigo-100 bg-white p-2.5 font-mono text-[11px] text-zinc-800">
              {JSON.stringify(diagnosis.patchedActionConfig, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
