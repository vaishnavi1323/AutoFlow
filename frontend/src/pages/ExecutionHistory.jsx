import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient, getApiErrorMessage } from '../api/client';
import { Navbar } from '../components/Navbar';
import { StatusBadge } from '../components/StatusBadge';
import { AiDiagnosisCard } from '../components/AiDiagnosisCard';

const STATUS_TABS = ['ALL', 'SUCCESS', 'FAILED', 'DLQ'];

export function ExecutionHistory() {
  const { id } = useParams();
  const [workflow, setWorkflow] = useState(null);
  const [executions, setExecutions] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [selectedExecId, setSelectedExecId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [replayingId, setReplayingId] = useState(null);

  const loadExecutions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/workflows/${id}/executions`, {
        params: { page, limit: 15, status: statusFilter },
      });
      setWorkflow(res.data.workflow);
      setExecutions(res.data.executions || []);
      setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load execution history'));
    } finally {
      setLoading(false);
    }
  }, [id, page, statusFilter]);

  useEffect(() => {
    loadExecutions();
  }, [loadExecutions]);

  useEffect(() => {
    if (!selectedExecId) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedExecId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedExecId]);

  const openDetails = async (execId) => {
    setSelectedExecId(execId);
    setDetail(null);
    setDetailLoading(true);
    try {
      const res = await apiClient.get(`/executions/${execId}`);
      setDetail(res.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load execution logs'));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleReplay = async (execId) => {
    setReplayingId(execId);
    try {
      const res = await apiClient.post(`/executions/${execId}/replay`);
      toast.success('Replay queued!');
      loadExecutions();
      openDetails(res.data.execution._id);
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
            <Link
              to="/dashboard"
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                Execution History
              </h1>
              <p className="text-xs text-slate-500">{workflow?.name || 'Loading...'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadExecutions}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <Link
              to={`/workflows/${id}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Workflow
            </Link>
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="mb-4 flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 w-fit">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setStatusFilter(tab);
                setPage(1);
              }}
              className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                statusFilter === tab
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
            </div>
          ) : executions.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-500">
              No executions match the selected filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Execution ID</th>
                    <th className="px-4 py-3">Trigger</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Attempts</th>
                    <th className="px-4 py-3">Duration</th>
                    <th className="px-4 py-3">Created</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {executions.map((exec) => (
                    <tr
                      key={exec._id}
                      onClick={() => openDetails(exec._id)}
                      className={`cursor-black transition-colors duration-150 hover:bg-zinc-50 ${
                        selectedExecId === exec._id ? 'bg-zinc-100' : 'bg-white'
                      }`}
                    >
                      <td className="px-5 py-3.5 font-mono text-xs text-zinc-700">
                        {exec._id.slice(-8)}
                        {exec.parentExecutionId && (
                          <span className="ml-2 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-500">
                            replay
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-zinc-600">
                        {exec.triggerType}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={exec.status} />
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-zinc-600">
                        {exec.attempts}/{exec.maxAttempts}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-zinc-600">
                        {exec.durationMs != null ? `${exec.durationMs} ms` : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-zinc-500">
                        {new Date(exec.createdAt).toLocaleString()}
                      </td>
                      <td
                        className="px-5 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => handleReplay(exec._id)}
                          disabled={replayingId === exec._id}
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-900 hover:bg-zinc-50 disabled:opacity-50"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Replay
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-600">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} runs)
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded border border-slate-200 p-1 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded border border-slate-200 p-1 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Slide-over Execution Inspector Drawer */}
      {selectedExecId && (
        <div
          onClick={() => setSelectedExecId(null)}
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-[1px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Execution Details</h2>
                <p className="font-mono text-[11px] text-slate-500">{selectedExecId}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedExecId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {detailLoading || !detail ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="space-y-1">
                      <StatusBadge status={detail.execution.status} />
                      <p className="text-xs text-slate-500">
                        Attempts: {detail.execution.attempts}/{detail.execution.maxAttempts} •
                        Current step: {detail.execution.currentStep}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleReplay(detail.execution._id)}
                      disabled={replayingId === detail.execution._id}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Replay Run
                    </button>
                  </div>

                  {detail.execution.errorMessage && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                      <p className="font-semibold">Error</p>
                      <p className="mt-0.5 font-mono">{detail.execution.errorMessage}</p>
                    </div>
                  )}

                  {detail.execution.aiDiagnosis?.rootCause && (
                    <AiDiagnosisCard diagnosis={detail.execution.aiDiagnosis} cached />
                  )}

                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Trigger Payload
                    </h3>
                    <pre className="max-h-48 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-800">
                      {JSON.stringify(detail.execution.triggerPayload, null, 2)}
                    </pre>
                  </div>

                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Step-by-Step Logs ({detail.logs.length})
                    </h3>
                    {detail.logs.length === 0 ? (
                      <p className="text-xs text-slate-400">No step logs recorded yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {detail.logs.map((log) => (
                          <div
                            key={log._id}
                            className="rounded-xl border border-slate-200 bg-white p-3.5"
                          >
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                  Step {log.stepOrder}
                                </span>
                                <span className="text-xs font-semibold text-slate-900">
                                  {log.actionName || log.actionType}
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  Attempt #{log.attemptNumber}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[11px] text-slate-500">
                                  {log.durationMs} ms
                                </span>
                                <StatusBadge status={log.status} />
                              </div>
                            </div>

                            {log.errorMessage && (
                              <p className="mb-2 rounded border border-red-200 bg-red-50 px-2.5 py-1.5 font-mono text-[11px] text-red-700">
                                {log.errorMessage}
                              </p>
                            )}

                            <div className="grid gap-2 sm:grid-cols-2">
                              <div>
                                <p className="mb-1 text-[10px] font-semibold uppercase text-slate-400">
                                  Resolved Input
                                </p>
                                <pre className="max-h-36 overflow-auto rounded border border-slate-100 bg-slate-50 p-2 font-mono text-[10px] text-slate-700">
                                  {JSON.stringify(log.resolvedInput, null, 2)}
                                </pre>
                              </div>
                              <div>
                                <p className="mb-1 text-[10px] font-semibold uppercase text-slate-400">
                                  Output
                                </p>
                                <pre className="max-h-36 overflow-auto rounded border border-slate-100 bg-slate-50 p-2 font-mono text-[10px] text-slate-700">
                                  {JSON.stringify(log.output, null, 2)}
                                </pre>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
