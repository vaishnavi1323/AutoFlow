import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ExternalLink,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient, getApiErrorMessage } from '../api/client';
import { Navbar } from '../components/Navbar';
import { StatusBadge } from '../components/StatusBadge';
import { AiDiagnosisCard } from '../components/AiDiagnosisCard';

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
      toast.success(res.data.cached ? 'Loaded cached AI diagnosis' : 'AI diagnosis complete');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to run AI Failure Doctor'));
    } finally {
      setDiagnosingId(null);
    }
  };

  const handleApplyPatch = async (exec) => {
    const wfId = typeof exec.workflowId === 'object' ? exec.workflowId?._id : exec.workflowId;
    const stepOrder = exec.aiDiagnosis?.patchedStepOrder;
    const configPatch = exec.aiDiagnosis?.patchedActionConfig;
    if (!wfId || !stepOrder || !configPatch) return;

    setApplyingId(exec._id);
    try {
      await apiClient.patch(`/workflows/${wfId}/patch-step`, {
        stepOrder,
        configPatch,
      });
      toast.success(`Applied AI patch to Step ${stepOrder}! You can click Replay now.`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to apply AI patch'));
    } finally {
      setApplyingId(null);
    }
  };

  const handleReplay = async (execId) => {
    setReplayingId(execId);
    try {
      await apiClient.post(`/executions/${execId}/replay`);
      toast.success('Replay queued in background worker!');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to replay execution'));
    } finally {
      setReplayingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/40">
      <Navbar />

      <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                Dead-Letter Queue
              </h1>
              <p className="text-sm text-slate-500">
                Permanently failed executions after 3 retries. Diagnose with AI, fix the issue, and replay.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadDlq}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
          </div>
        ) : executions.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
            <p className="text-sm font-semibold text-slate-900">All clear — DLQ is empty</p>
            <p className="mt-1 text-xs text-slate-500">
              No workflow executions have exhausted their retry budget.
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
                <div
                  key={exec._id}
                  className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition-all duration-200 hover:border-zinc-950 hover:shadow-md"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={exec.status} />
                        <span className="text-sm font-semibold text-slate-900">{wfName}</span>
                        <span className="font-mono text-xs text-slate-400">
                          #{exec._id.slice(-8)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        Failed after {exec.attempts}/{exec.maxAttempts} attempts •{' '}
                        {new Date(exec.completedAt || exec.createdAt).toLocaleString()}
                      </p>
                      {exec.errorMessage && (
                        <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-mono text-xs text-red-800">
                          {exec.errorMessage}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {wfId && (
                        <Link
                          to={`/workflows/${wfId}/executions`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Logs
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDiagnose(exec._id)}
                        disabled={isDiagnosing}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-60"
                      >
                        {isDiagnosing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        {exec.aiDiagnosis?.rootCause ? 'View Diagnosis' : 'Diagnose with AI'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReplay(exec._id)}
                        disabled={isReplaying}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
                      >
                        {isReplaying ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="h-3.5 w-3.5" />
                        )}
                        Replay
                      </button>
                    </div>
                  </div>

                  {exec.aiDiagnosis?.rootCause && (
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
      </main>
    </div>
  );
}
