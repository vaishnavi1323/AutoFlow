import { CheckCircle2, Loader2, Sparkles, Wrench } from 'lucide-react';

export function AiDiagnosisCard({ diagnosis, cached, onApplyPatch, applyingPatch }) {
  if (!diagnosis) return null;

  const canApply =
    typeof onApplyPatch === 'function' &&
    diagnosis.patchedActionConfig &&
    Object.keys(diagnosis.patchedActionConfig).length > 0 &&
    diagnosis.patchedStepOrder >= 1;

  return (
    <div className="rounded-xl border border-teal-400/35 bg-teal-950/35 p-4 backdrop-blur-md">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#14B8A6] to-[#2DD4BF] text-white shadow-[0_0_14px_rgba(45, 212, 191, 0.45)]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-semibold text-white">AI Failure Doctor</h4>
            {diagnosis.diagnosedAt && (
              <p className="text-[11px] text-teal-300/70">
                {cached ? 'Cached diagnosis • ' : 'Fresh diagnosis • '}
                {new Date(diagnosis.diagnosedAt).toLocaleString()}
              </p>
            )}
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
          <CheckCircle2 className="h-3 w-3" />
          Secrets redacted
        </span>
      </div>

      <div className="space-y-3 text-xs">
        <div>
          <p className="font-semibold uppercase tracking-wide text-teal-300/70">Root Cause</p>
          <p className="mt-0.5 font-medium text-white">{diagnosis.rootCause}</p>
        </div>

        <div>
          <p className="font-semibold uppercase tracking-wide text-teal-300/70">Explanation</p>
          <p className="mt-0.5 leading-relaxed text-zinc-300">{diagnosis.explanation}</p>
        </div>

        <div className="rounded-lg border border-[#17333B] surface-inset bg-[#061114]/80 p-3">
          <p className="flex items-center gap-1 font-semibold text-teal-200">
            <Wrench className="h-3.5 w-3.5 text-amber-400" />
            Suggested Fix
          </p>
          <p className="mt-1 leading-relaxed text-zinc-300">{diagnosis.suggestedFix}</p>
        </div>

        {diagnosis.patchedActionConfig && (
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="font-semibold uppercase tracking-wide text-teal-300/70">
                Suggested Patch
                {diagnosis.patchedStepOrder ? ` (Step ${diagnosis.patchedStepOrder})` : ''}
              </p>
              {canApply && (
                <button
                  type="button"
                  onClick={onApplyPatch}
                  disabled={applyingPatch}
                  className="btn-glow inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-60"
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
            <pre className="max-h-40 overflow-auto rounded-lg border border-[#17333B] surface-inset bg-[#061114]/90 p-2.5 font-mono text-[11px] text-teal-100">
              {JSON.stringify(diagnosis.patchedActionConfig, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
