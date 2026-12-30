import { useState } from 'react';
import { Check, CheckCircle2, Copy, Loader2, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import toast from 'react-hot-toast';

export function AiDiagnosisCard({ diagnosis, cached, onApplyPatch, applyingPatch }) {
  const [copiedFix, setCopiedFix] = useState(false);

  if (!diagnosis) return null;

  const canApply =
    typeof onApplyPatch === 'function' &&
    diagnosis.patchedActionConfig &&
    Object.keys(diagnosis.patchedActionConfig).length > 0 &&
    diagnosis.patchedStepOrder >= 1;

  const copyFix = async () => {
    await navigator.clipboard.writeText(diagnosis.suggestedFix || '');
    setCopiedFix(true);
    toast.success('Suggested fix copied');
    setTimeout(() => setCopiedFix(false), 1500);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-af-copper/45 bg-af-bg">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-af-border bg-af-petroleum/50 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-7 w-7 items-center justify-center rounded-lg bg-af-copper/20 text-[#B87352]">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <div>
            <h4 className="font-display text-xs font-bold text-[#EAE8DE]">AI Failure Doctor</h4>
            {diagnosis.diagnosedAt && (
              <p className="font-mono text-[10px] text-[#A9B0B4]">
                {cached ? 'CACHED • ' : 'FRESH • '}
                {new Date(diagnosis.diagnosedAt).toLocaleString()}
              </p>
            )}
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded border border-[#C8F169]/35 bg-[#C8F169]/10 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase text-[#C8F169]">
          <ShieldCheck className="h-3 w-3" /> Secrets Redacted
        </span>
      </div>

      <div className="space-y-3.5 p-4 text-xs">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-af-copper">
            Root Cause
          </p>
          <p className="mt-1 font-semibold text-af-text">{diagnosis.rootCause}</p>
        </div>

        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-af-dim">
            Plain-English Explanation
          </p>
          <p className="mt-1 leading-relaxed text-af-muted">{diagnosis.explanation}</p>
        </div>

        <div className="rounded-lg border border-af-border bg-af-surface p-3">
          <div className="mb-1 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-semibold text-af-text">
              <Wrench className="h-3.5 w-3.5 text-af-accent" /> Suggested Fix
            </span>
            <button
              type="button"
              onClick={copyFix}
              className="inline-flex items-center gap-1 rounded border border-af-border px-2 py-0.5 font-mono text-[10px] text-af-muted hover:text-af-text"
            >
              {copiedFix ? <Check className="h-3 w-3 text-af-accent" /> : <Copy className="h-3 w-3" />}
              {copiedFix ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="leading-relaxed text-af-muted">{diagnosis.suggestedFix}</p>
        </div>

        {diagnosis.patchedActionConfig && (
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-af-dim">
                Review Patched Config
                {diagnosis.patchedStepOrder ? ` (Step ${diagnosis.patchedStepOrder})` : ''}
              </p>
              {canApply && (
                <button
                  type="button"
                  onClick={onApplyPatch}
                  disabled={applyingPatch}
                  className="af-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[11px] disabled:opacity-60"
                >
                  {applyingPatch ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                  Confirm &amp; Apply Patch
                </button>
              )}
            </div>
            <pre className="max-h-44 overflow-auto rounded-lg border border-af-border bg-af-surface p-3 font-mono text-[11px] text-af-accent">
              {JSON.stringify(diagnosis.patchedActionConfig, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
