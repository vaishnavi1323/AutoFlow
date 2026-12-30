import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient, getApiErrorMessage } from '../api/client';
import { AppShell } from '../components/layout/AppShell';
import { StatusBadge } from '../components/common/StatusBadge';
import { AiDiagnosisCard } from '../components/ai/AiDiagnosisCard';

const STATUS_TABS = ['ALL', 'SUCCESS', 'FAILED', 'RETRYING', 'DLQ'];

export function ExecutionHistory() {
  const { id } = useParams();
  const isWorkflowScoped = Boolean(id);

  const [workflow, setWorkflow] = useState(null);
  const [executions, setExecutions] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [daysFilter, setDaysFilter] = useState('');
  const [search, setSearch] = useState('');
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
      const url = isWorkflowScoped ? `/workflows/${id}/executions` : '/executions';
      const params = { page, limit: 15, status: statusFilter };
      if (!isWorkflowScoped && daysFilter) params.days = daysFilter;
      const res = await apiClient.get(url, { params });
      if (res.data.workflow) setWorkflow(res.data.workflow);
      setExecutions(res.data.executions || []);
      setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load executions'));
    } finally {
      setLoading(false);
    }
  }, [id, isWorkflowScoped, page, statusFilter, daysFilter]);

  useEffect(() => {
    loadExecutions();
  }, [loadExecutions]);

  useEffect(() => {
    if (!selectedExecId) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setSelectedExecId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedExecId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return executions;
    return executions.filter((ex) => {
      const wfName = (typeof ex.workflowId === 'object' ? ex.workflowId?.name : workflow?.name) || '';
      return (
        ex._id.toLowerCase().includes(q) ||
        wfName.toLowerCase().includes(q) ||
        (ex.triggerType || '').toLowerCase().includes(q)
      );
    });
  }, [executions, search, workflow]);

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
      toast.success('Replay queued in BullMQ worker.');
      loadExecutions();
      openDetails(res.data.execution._id);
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
          <div className="flex items-center gap-3">
            {isWorkflowScoped && (
              <Link to="/workflows" className="af-btn-secondary rounded-lg p-2">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            )}
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-af-copper">
                Execution Telemetry
              </p>
              <h1 className="mt-1 font-display text-3xl font-bold text-af-text">
                {isWorkflowScoped ? workflow?.name || 'Workflow Runs' : 'Execution History'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={loadExecutions} className="af-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium">
              <RefreshCw className="h-3.5 w-3.5" /> Refresh
            </button>
            {isWorkflowScoped && (
              <Link to={`/workflows/${id}`} className="af-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs">
                <Pencil className="h-3.5 w-3.5" /> Edit Workflow
              </Link>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap gap-1 rounded-lg border border-af-border bg-af-surface p-1">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab);
                    setPage(1);
                  }}
                  className={`rounded-md px-3 py-1 font-mono text-[10px] font-semibold uppercase transition ${
                    statusFilter === tab ? 'bg-af-petroleum text-[#C8F169]' : 'text-af-dim hover:text-af-text'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            {!isWorkflowScoped && (
              <select
                value={daysFilter}
                onChange={(e) => {
                  setDaysFilter(e.target.value);
                  setPage(1);
                }}
                className="af-input rounded-lg px-3 py-1.5 text-xs"
              >
                <option value="">All time</option>
                <option value="1">Last 24 hours</option>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
              </select>
            )}
          </div>

          <div className="relative w-full max-w-xs">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-af-dim" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, workflow, trigger..."
              className="af-input w-full rounded-lg py-1.5 pl-9 pr-3 text-xs"
            />
          </div>
        </div>

        <div className="af-panel overflow-hidden rounded-xl">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-5 w-5 animate-spin text-af-accent" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-xs text-af-dim">
              No executions match the current filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-af-border bg-af-elevated/60 font-mono text-[10px] uppercase tracking-wider text-af-dim">
                  <tr>
                    <th className="px-5 py-3">Execution ID</th>
                    {!isWorkflowScoped && <th className="px-4 py-3">Workflow</th>}
                    <th className="px-4 py-3">Trigger</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Step / Attempt</th>
                    <th className="px-4 py-3">Duration</th>
                    <th className="px-4 py-3">Started</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-af-border">
                  {filtered.map((ex) => {
                    const wfName = typeof ex.workflowId === 'object' ? ex.workflowId?.name : workflow?.name;
                    return (
                      <tr
                        key={ex._id}
                        onClick={() => openDetails(ex._id)}
                        className={`cursor-pointer transition hover:bg-af-elevated/60 ${
                          selectedExecId === ex._id ? 'bg-af-petroleum/30' : ''
                        }`}
                      >
                        <td className="px-5 py-3.5 font-mono text-xs text-af-text">
                          {ex._id.slice(-8)}
                          {ex.parentExecutionId && (
                            <span className="ml-2 rounded border border-af-border px-1.5 py-0.5 text-[9px] text-af-copper">
                              replay
                            </span>
                          )}
                        </td>
                        {!isWorkflowScoped && (
                          <td className="px-4 py-3.5 text-xs font-medium text-af-text">{wfName || '—'}</td>
                        )}
                        <td className="px-4 py-3.5 font-mono text-[11px] text-af-muted">{ex.triggerType}</td>
                        <td className="px-4 py-3.5"><StatusBadge status={ex.status} /></td>
                        <td className="px-4 py-3.5 font-mono text-xs text-af-muted">
                          S{ex.currentStep ?? 0} • {ex.attempts}/{ex.maxAttempts}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-af-muted">
                          {ex.durationMs != null ? `${ex.durationMs} ms` : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-af-dim">
                          {new Date(ex.createdAt).toLocaleString()}
                        </td>
                        <td className="px-5 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleReplay(ex._id)}
                            disabled={replayingId === ex._id}
                            className="af-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium disabled:opacity-50"
                          >
                            <RotateCcw className="h-3 w-3" /> Replay
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-af-border px-5 py-3 text-xs text-af-dim">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="flex gap-1">
                <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="af-btn-secondary rounded p-1 disabled:opacity-35">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="af-btn-secondary rounded p-1 disabled:opacity-35">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Execution Detail Drawer */}
      {selectedExecId && (
        <div onClick={() => setSelectedExecId(null)} className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          <div onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-2xl flex-col border-l border-af-border bg-af-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-af-border px-5 py-4">
              <div>
                <h2 className="font-display text-sm font-bold text-af-text">Execution Timeline</h2>
                <p className="font-mono text-[11px] text-af-dim">{selectedExecId}</p>
              </div>
              <button onClick={() => setSelectedExecId(null)} className="rounded-lg p-1.5 text-af-dim hover:bg-af-elevated hover:text-af-text">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {detailLoading || !detail ? (
                <div className="flex items-center justify-center py-20">
                  <Loader2 className="h-5 w-5 animate-spin text-af-accent" />
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-af-border bg-af-bg p-4">
                    <div className="space-y-1">
                      <StatusBadge status={detail.execution.status} />
                      <p className="font-mono text-[11px] text-af-muted">
                        Attempts {detail.execution.attempts}/{detail.execution.maxAttempts} • Step {detail.execution.currentStep}
                        {detail.execution.durationMs != null ? ` • ${detail.execution.durationMs} ms` : ''}
                      </p>
                    </div>
                    <button
                      onClick={() => handleReplay(detail.execution._id)}
                      disabled={replayingId === detail.execution._id}
                      className="af-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Replay Run
                    </button>
                  </div>

                  {detail.execution.errorMessage && (
                    <div className="rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-400">
                      <p className="font-semibold">Failure Summary</p>
                      <p className="mt-1 font-mono">{detail.execution.errorMessage}</p>
                    </div>
                  )}

                  {detail.execution.aiDiagnosis?.rootCause && (
                    <AiDiagnosisCard diagnosis={detail.execution.aiDiagnosis} cached />
                  )}

                  <div>
                    <h3 className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-af-dim">
                      Trigger Payload
                    </h3>
                    <pre className="max-h-44 overflow-auto rounded-lg border border-af-border bg-af-bg p-3 font-mono text-[11px] text-af-text">
                      {JSON.stringify(detail.execution.triggerPayload, null, 2)}
                    </pre>
                  </div>

                  <div>
                    <h3 className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-widest text-af-dim">
                      Step-by-Step Timeline ({detail.logs.length})
                    </h3>
                    {detail.logs.length === 0 ? (
                      <p className="text-xs text-af-dim">No step logs recorded yet.</p>
                    ) : (
                      <div className="relative space-y-4 border-l border-af-border pl-5">
                        {detail.logs.map((log) => (
                          <div key={log._id} className="relative rounded-xl border border-af-border bg-af-bg p-3.5">
                            <span
                              className={`absolute -left-[25px] top-4 h-2.5 w-2.5 rounded-full border-2 border-af-surface ${
                                log.status === 'SUCCESS' ? 'bg-af-accent' : 'bg-red-500'
                              }`}
                            />
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="rounded border border-af-border bg-af-elevated px-1.5 py-0.5 font-mono text-[10px] font-semibold text-af-text">
                                  STEP 0{log.stepOrder}
                                </span>
                                <span className="text-xs font-semibold text-af-text">
                                  {log.actionName || log.actionType}
                                </span>
                                <span className="font-mono text-[10px] text-af-dim">#{log.attemptNumber}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[10px] text-af-dim">{log.durationMs} ms</span>
                                <StatusBadge status={log.status} />
                              </div>
                            </div>

                            {log.errorMessage && (
                              <p className="mb-2 rounded border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 font-mono text-[11px] text-red-400">
                                {log.errorMessage}
                              </p>
                            )}

                            <div className="grid gap-2 sm:grid-cols-2">
                              <div>
                                <p className="mb-1 font-mono text-[9px] uppercase text-af-dim">Resolved Input</p>
                                <pre className="max-h-32 overflow-auto rounded border border-af-border bg-af-surface p-2 font-mono text-[10px] text-af-muted">
                                  {JSON.stringify(log.resolvedInput, null, 2)}
                                </pre>
                              </div>
                              <div>
                                <p className="mb-1 font-mono text-[9px] uppercase text-af-dim">Output</p>
                                <pre className="max-h-32 overflow-auto rounded border border-af-border bg-af-surface p-2 font-mono text-[10px] text-af-muted">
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
    </AppShell>
  );
}
