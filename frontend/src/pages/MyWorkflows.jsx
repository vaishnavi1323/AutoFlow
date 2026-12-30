import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  History,
  Loader2,
  Pencil,
  PlayCircle,
  Plus,
  Search,
  Trash2,
  Webhook,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient, getApiErrorMessage } from '../api/client';
import { AppShell } from '../components/layout/AppShell';
import { StatusBadge } from '../components/common/StatusBadge';
import { WebhookTesterModal } from '../components/execution/WebhookTesterModal';

export function MyWorkflows() {
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [testerWorkflow, setTesterWorkflow] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await apiClient.get('/workflows');
      setWorkflows(res.data.workflows || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load workflows'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    return workflows.filter((wf) => {
      const matchText =
        !search.trim() ||
        wf.name.toLowerCase().includes(search.toLowerCase()) ||
        (wf.description || '').toLowerCase().includes(search.toLowerCase());
      const matchFilter =
        filter === 'ALL' ||
        (filter === 'ACTIVE' && wf.isEnabled) ||
        (filter === 'PAUSED' && !wf.isEnabled) ||
        (filter === 'WEBHOOK' && wf.trigger?.type === 'WEBHOOK') ||
        (filter === 'SCHEDULE' && wf.trigger?.type === 'SCHEDULE');
      return matchText && matchFilter;
    });
  }, [workflows, search, filter]);

  const handleToggle = async (wf) => {
    try {
      const res = await apiClient.patch(`/workflows/${wf._id}/toggle`, { isEnabled: !wf.isEnabled });
      setWorkflows((prev) =>
        prev.map((w) => (w._id === wf._id ? { ...w, isEnabled: res.data.workflow.isEnabled } : w))
      );
      toast.success(res.data.workflow.isEnabled ? 'Workflow enabled' : 'Workflow paused');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to toggle workflow'));
    }
  };

  const handleDelete = async (wf) => {
    if (!window.confirm(`Delete "${wf.name}"?`)) return;
    try {
      await apiClient.delete(`/workflows/${wf._id}`);
      toast.success('Workflow deleted');
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete workflow'));
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-6 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-af-copper">
              Pipeline Registry
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-af-text">My Workflows</h1>
          </div>
          <Link to="/workflows/builder" className="af-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs">
            <Plus className="h-3.5 w-3.5" />
            Create Workflow
          </Link>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-xs">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-af-dim" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter workflows..."
              className="af-input w-full rounded-lg py-2 pl-9 pr-3 text-xs"
            />
          </div>
          <div className="flex flex-wrap gap-1 rounded-lg border border-af-border bg-af-surface p-1">
            {['ALL', 'ACTIVE', 'PAUSED', 'WEBHOOK', 'SCHEDULE'].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-md px-3 py-1 font-mono text-[10px] font-semibold uppercase transition ${
                  filter === f
                    ? 'bg-af-petroleum text-[#C8F169]'
                    : 'text-af-dim hover:text-af-text'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-af-accent" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="af-panel rounded-xl px-6 py-20 text-center">
            <p className="font-display text-base font-semibold text-af-text">No workflows match your filter</p>
            <p className="mt-1 text-xs text-af-muted">Create a new automation or clear your search filter.</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((wf) => (
              <div key={wf._id} className="af-panel flex flex-col justify-between rounded-xl p-5 hover:border-af-border-strong">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded border border-af-border bg-af-bg px-2 py-0.5 font-mono text-[10px] font-medium text-af-muted">
                      {wf.trigger?.type === 'SCHEDULE' ? (
                        <Clock className="h-3 w-3 text-af-copper" />
                      ) : (
                        <Webhook className="h-3 w-3 text-af-accent" />
                      )}
                      {wf.trigger?.type}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggle(wf)}
                      aria-label="Toggle workflow"
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
                        wf.isEnabled ? 'bg-af-accent' : 'bg-af-border'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full transition ${
                          wf.isEnabled ? 'translate-x-4 bg-af-accent-fg' : 'translate-x-1 bg-af-muted'
                        }`}
                      />
                    </button>
                  </div>

                  <Link to={`/workflows/${wf._id}`} className="mt-3 block font-display text-lg font-semibold text-af-text hover:text-af-accent">
                    {wf.name}
                  </Link>
                  <p className="mt-1 line-clamp-2 text-xs text-af-muted">
                    {wf.description || 'No description provided.'}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-af-border pt-3.5">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={wf.lastRunStatus} />
                    <span className="font-mono text-[11px] text-af-dim">{wf.totalRuns || 0} runs</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {wf.trigger?.type === 'WEBHOOK' && (
                      <button
                        type="button"
                        onClick={() => setTesterWorkflow(wf)}
                        title="Test Webhook"
                        className="rounded-lg p-1.5 text-af-muted hover:bg-af-elevated hover:text-af-accent"
                      >
                        <PlayCircle className="h-4 w-4" />
                      </button>
                    )}
                    <Link to={`/workflows/${wf._id}/executions`} title="History" className="rounded-lg p-1.5 text-af-muted hover:bg-af-elevated hover:text-af-text">
                      <History className="h-4 w-4" />
                    </Link>
                    <Link to={`/workflows/${wf._id}`} title="Edit" className="rounded-lg p-1.5 text-af-muted hover:bg-af-elevated hover:text-af-text">
                      <Pencil className="h-4 w-4" />
                    </Link>
                    <button type="button" onClick={() => handleDelete(wf)} title="Delete" className="rounded-lg p-1.5 text-af-dim hover:bg-red-500/10 hover:text-red-400">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <WebhookTesterModal
        workflow={testerWorkflow}
        isOpen={Boolean(testerWorkflow)}
        onClose={() => setTesterWorkflow(null)}
        onSent={() => setTimeout(load, 800)}
      />
    </AppShell>
  );
}
