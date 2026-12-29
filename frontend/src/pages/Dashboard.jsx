import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Clock,
  History,
  Loader2,
  Pencil,
  PlayCircle,
  Plus,
  Trash2,
  Webhook,
  Workflow as WorkflowIcon,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient, getApiErrorMessage } from '../api/client';
import { Navbar } from '../components/Navbar';
import { StatusBadge } from '../components/StatusBadge';
import { WebhookTesterModal } from '../components/WebhookTesterModal';

function MetricCard({ label, value, icon: Icon, tone = 'slate', hint }) {
  const toneStyles = {
    slate: 'bg-zinc-100 text-zinc-700 border-zinc-200',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    red: 'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <div className="cursor-black rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:border-zinc-900 hover:shadow-md">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-zinc-500">{label}</span>
        <div className={`flex h-8 w-8 items-center justify-center rounded-xl border ${toneStyles[tone]}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3 flex items-baseline justify-between">
        <p className="text-3xl font-bold tracking-tight text-zinc-950">{value}</p>
        {hint && <span className="text-[11px] font-medium text-zinc-400">{hint}</span>}
      </div>
    </div>
  );
}

export function Dashboard() {
  const [workflows, setWorkflows] = useState([]);
  const [metrics, setMetrics] = useState({
    totalWorkflows: 0,
    activeWorkflows: 0,
    runs24h: 0,
    dlqCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [testerWorkflow, setTesterWorkflow] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const res = await apiClient.get('/workflows');
      setWorkflows(res.data.workflows || []);
      setMetrics(
        res.data.metrics || {
          totalWorkflows: 0,
          activeWorkflows: 0,
          runs24h: 0,
          dlqCount: 0,
        }
      );
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load workflows'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggle = async (workflow) => {
    try {
      const res = await apiClient.patch(`/workflows/${workflow._id}/toggle`, {
        isEnabled: !workflow.isEnabled,
      });
      setWorkflows((prev) =>
        prev.map((w) =>
          w._id === workflow._id ? { ...w, isEnabled: res.data.workflow.isEnabled } : w
        )
      );
      setMetrics((prev) => ({
        ...prev,
        activeWorkflows: prev.activeWorkflows + (res.data.workflow.isEnabled ? 1 : -1),
      }));
      toast.success(res.data.workflow.isEnabled ? 'Workflow enabled' : 'Workflow paused');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to toggle workflow'));
    }
  };

  const handleDelete = async (workflow) => {
    if (!window.confirm(`Delete "${workflow.name}" and all its execution logs?`)) return;
    try {
      await apiClient.delete(`/workflows/${workflow._id}`);
      toast.success('Workflow deleted');
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete workflow'));
    }
  };

  return (
    <div className="min-h-screen bg-[#fafafa]">
      <Navbar />

      <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
              Automation Workspace
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-zinc-950">Dashboard</h1>
            <p className="mt-1 text-sm text-zinc-500">
              Monitor automated workflows, background runs, and dead-letter failures.
            </p>
          </div>
          <Link
            to="/workflows/new"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:scale-[1.02] hover:bg-zinc-800 hover:shadow-md"
          >
            <Plus className="h-4 w-4" />
            New Workflow
          </Link>
        </div>

        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <MetricCard
            label="Total Workflows"
            value={metrics.totalWorkflows}
            icon={WorkflowIcon}
            tone="slate"
            hint="All flows"
          />
          <MetricCard
            label="Active"
            value={metrics.activeWorkflows}
            icon={Activity}
            tone="emerald"
            hint="Accepting events"
          />
          <MetricCard
            label="24h Runs"
            value={metrics.runs24h}
            icon={Clock}
            tone="blue"
            hint="Last 24 hours"
          />
          <Link to="/dlq" className="block">
            <MetricCard
              label="DLQ Count"
              value={metrics.dlqCount}
              icon={AlertTriangle}
              tone={metrics.dlqCount > 0 ? 'red' : 'slate'}
              hint="View console →"
            />
          </Link>
        </div>

        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <h2 className="text-sm font-semibold text-zinc-950">Your Workflows</h2>
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-600">
                {workflows.length}
              </span>
            </div>
            <p className="hidden text-[11px] text-zinc-400 sm:block">
              Click a workflow to open the visual builder
            </p>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
            </div>
          ) : workflows.length === 0 ? (
            <div className="px-6 py-20 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-200 bg-zinc-50 text-zinc-700">
                <WorkflowIcon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-zinc-950">No workflows yet</h3>
              <p className="mx-auto mt-1 max-w-sm text-xs text-zinc-500">
                Build your first automation with the drag-and-drop canvas or describe it in plain
                English using the AI Prompt Bar.
              </p>
              <Link
                to="/workflows/new"
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Workflow
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="px-6 py-3">Workflow</th>
                    <th className="px-4 py-3">Trigger</th>
                    <th className="px-4 py-3">Steps</th>
                    <th className="px-4 py-3">Last Run</th>
                    <th className="px-4 py-3">Total Runs</th>
                    <th className="px-4 py-3">Enabled</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {workflows.map((wf) => (
                    <tr
                      key={wf._id}
                      className="cursor-black group bg-white transition-colors duration-150 hover:bg-zinc-50"
                    >
                      <td className="px-6 py-4">
                        <Link
                          to={`/workflows/${wf._id}`}
                          className="flex items-center gap-1.5 font-semibold text-zinc-950 hover:underline"
                        >
                          <span>{wf.name}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400 opacity-0 transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
                        </Link>
                        {wf.description && (
                          <p className="mt-0.5 max-w-xs truncate text-xs text-zinc-500">
                            {wf.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700">
                          {wf.trigger?.type === 'SCHEDULE' ? (
                            <Clock className="h-3.5 w-3.5 text-violet-600" />
                          ) : (
                            <Webhook className="h-3.5 w-3.5 text-blue-600" />
                          )}
                          {wf.trigger?.type === 'SCHEDULE' ? 'Schedule' : 'Webhook'}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-xs font-medium text-zinc-600">
                        {wf.actions?.length || 0} action{wf.actions?.length === 1 ? '' : 's'}
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={wf.lastRunStatus} />
                      </td>
                      <td className="px-4 py-4 font-mono text-xs font-medium text-zinc-700">
                        {wf.totalRuns || 0}
                      </td>
                      <td className="px-4 py-4">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggle(wf);
                          }}
                          aria-label="Toggle workflow enabled"
                          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                            wf.isEnabled ? 'bg-emerald-500' : 'bg-zinc-200'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                              wf.isEnabled ? 'translate-x-4' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          {wf.trigger?.type === 'WEBHOOK' && (
                            <button
                              type="button"
                              onClick={() => setTesterWorkflow(wf)}
                              title="Test Webhook"
                              className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-950"
                            >
                              <PlayCircle className="h-4 w-4" />
                            </button>
                          )}
                          <Link
                            to={`/workflows/${wf._id}/executions`}
                            title="Execution History"
                            className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-950"
                          >
                            <History className="h-4 w-4" />
                          </Link>
                          <Link
                            to={`/workflows/${wf._id}`}
                            title="Edit Workflow"
                            className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-950"
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(wf)}
                            title="Delete Workflow"
                            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      <WebhookTesterModal
        workflow={testerWorkflow}
        isOpen={Boolean(testerWorkflow)}
        onClose={() => setTesterWorkflow(null)}
        onSent={() => setTimeout(loadData, 800)}
      />
    </div>
  );
}
