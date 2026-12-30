import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Loader2, RefreshCw, RotateCcw, ShieldAlert, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient, getApiErrorMessage } from '../api/client';
import { AppShell } from '../components/layout/AppShell';
import { StatusBadge } from '../components/common/StatusBadge';
import { AiDiagnosisCard } from '../components/ai/AiDiagnosisCard';

export function DeadLetter() {
  const [executions, setExecutions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [diagnosingId, setDiagnosingId] = useState(null);
  const [replayingId, setReplayingId] = useState(null);
  const [applyingId, setApplyingId] = useState(null);
  const [cachedFlags, setCachedFlags] = useState({});

  const loadDlq = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/executions/dlq', { params: { limit: 50 } });
      setExecutions(res.data.executions || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load DLQ runs'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDlq();
  }, [loadDlq]);

  const handleDiagnose = async (execId) => {
    setDiagnosingId(execId);
    try {
      const res = await apiClient.post(`/executions/${execId}/diagnose`);
      setExecutions((prev) =>
        prev.map((e) => (e._id === execId ? { ...e, aiDiagnosis: res.data.aiDiagnosis } : e))
      );
      setCachedFlags((prev) => ({ ...prev, [execId]: res.data.cached }));
      toast.success(res.data.cached ? 'Loaded cached AI diagnosis' : 'AI Failure Doctor analysis ready');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'AI diagnosis failed'));
    } finally {
      setDiagnosingId(null);
    }
  };

  const handleApplyPatch = async (exec) => {
    const wfId = typeof exec.workflowId === 'object' ? exec.workflowId?._id : exec.workflowId;
    const stepOrder = exec.aiDiagnosis?.patchedStepOrder;
    const configPatch = exec.aiDiagnosis?.patchedActionConfig;
    if (!wfId || !stepOrder || !configPatch) return;
    if (!window.confirm(`Apply this AI-suggested config patch to Step ${stepOrder}?`)) return;

    setApplyingId(exec._id);
    try {
      await apiClient.patch(`/workflows/${wfId}/patch-step`, { stepOrder, configPatch });
      toast.success(`Patch applied to Step ${stepOrder}. Review and click Replay when ready.`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to apply patch'));
    } finally {
      setApplyingId(null);
    }
  };

  const handleReplay = async (execId) => {
    if (!window.confirm('Re-enqueue this execution as a new MANUAL_REPLAY run?')) return;
    setReplayingId(execId);
    try {
      await apiClient.post(`/executions/${execId}/replay`);
      toast.success('Replay queued in BullMQ worker.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to replay execution'));
    } finally {
      setReplayingId(null);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-6 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-af-copper/45 bg-af-petroleum text-[#C8F169]">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-af-copper">
                Diagnostic Console • Dead-Letter Queue
              </p>
              <h1 className="mt-1 font-display text-3xl font-bold text-af-text">AI Failure Doctor</h1>
              <p className="mt-1 text-sm text-af-muted">
                Secrets are automatically redacted before Gemini inspects any failed execution. Nothing is auto-patched or replayed without your confirmation.
              </p>
            </div>
          </div>

          <button type="button" onClick={loadDlq} className="af-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Queue
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-af-accent" />
          </div>
        ) : executions.length === 0 ? (
          <div className="af-panel rounded-2xl px-6 py-20 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-af-border-strong bg-af-petroleum/50 text-[#C8F169]">
              <Sparkles className="h-5 w-5" />
            </div>
            <p className="font-display text-lg font-semibold text-af-text">Zero DLQ failures</p>
            <p className="mt-1 text-xs text-af-muted">
              All workflows are operating within their retry budget.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {executions.map((exec) => {
              const wf = exec.workflowId;
              const wfId = typeof wf === 'object' ? wf?._id : wf;
              const wfName = typeof wf === 'object' ? wf?.name : 'Workflow';
              const isDiagnosing = diagnosingId === exec._id;
              const isReplaying = replayingId === exec._id;

              return (
                <div key={exec._id} className="af-panel rounded-xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={exec.status} />
                        <span className="font-display text-base font-semibold text-af-text">{wfName}</span>
                        <span className="font-mono text-xs text-af-dim">#{exec._id.slice(-8)}</span>
                      </div>
                      <p className="font-mono text-[11px] text-af-dim">
                        Exhausted {exec.attempts}/{exec.maxAttempts} attempts • {new Date(exec.completedAt || exec.createdAt).toLocaleString()}
                      </p>
                      {exec.errorMessage && (
                        <p className="mt-2 rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 font-mono text-xs text-red-400">
                          {exec.errorMessage}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {wfId && (
                        <Link to={`/workflows/${wfId}/executions`} className="af-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium">
                          <ExternalLink className="h-3.5 w-3.5" /> Logs
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDiagnose(exec._id)}
                        disabled={isDiagnosing}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-af-copper/50 bg-af-copper/15 px-3 py-1.5 text-xs font-semibold text-af-text transition hover:bg-af-copper/25 disabled:opacity-60"
                      >
                        {isDiagnosing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-af-copper" />}
                        {isDiagnosing ? 'Analyzing...' : exec.aiDiagnosis?.rootCause ? 'View Diagnosis' : 'Diagnose with AI'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReplay(exec._id)}
                        disabled={isReplaying}
                        className="af-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs disabled:opacity-60"
                      >
                        {isReplaying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                        Replay
                      </button>
                    </div>
                  </div>

                  {isDiagnosing && (
                    <div className="mt-4 flex items-center gap-3 rounded-xl border border-af-border-strong bg-af-petroleum/40 px-4 py-3 font-mono text-xs text-[#C8F169]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Scrubbing secrets → Inspecting step logs → Querying Gemini Failure Doctor...
                    </div>
                  )}

                  {exec.aiDiagnosis?.rootCause && !isDiagnosing && (
                    <div className="mt-4">
                      <AiDiagnosisCard
                        diagnosis={exec.aiDiagnosis}
                        cached={cachedFlags[exec._id] ?? true}
                        onApplyPatch={() => handleApplyPatch(exec)}
                        applyingPatch={applyingId === exec._id}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
