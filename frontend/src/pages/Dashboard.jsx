import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  ArrowUpRight,
  Clock,
  History,
  Pencil,
  PlayCircle,
  Plus,
  ShieldAlert,
  Trash2,
  Webhook,
  Workflow as WorkflowIcon,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { AppShell } from '../components/layout/AppShell';
import { StatusBadge } from '../components/common/StatusBadge';
import { MetricSkeleton } from '../components/common/Skeleton';
import { WebhookTesterModal } from '../components/execution/WebhookTesterModal';

function StatBlock({ label, value, sub, accent = 'text-af-text', borderAccent = '' }) {
  return (
    <div className={`af-panel rounded-xl p-5 ${borderAccent}`}>
      <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-af-dim">
        {label}
      </p>
      <p className={`mt-2.5 font-display text-3xl font-bold tracking-tight ${accent}`}>{value}</p>
      {sub && <p className="mt-1 text-[11px] text-af-muted">{sub}</p>}
    </div>
  );
}

export function Dashboard() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const [workflows, setWorkflows] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [recentRuns, setRecentRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [testerWorkflow, setTesterWorkflow] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const [wfRes, anRes, exRes] = await Promise.all([
        apiClient.get('/workflows'),
        apiClient.get('/executions/analytics?days=14').catch(() => ({ data: null })),
        apiClient.get('/executions?limit=6').catch(() => ({ data: { executions: [] } })),
      ]);
      setWorkflows(wfRes.data.workflows || []);
      setAnalytics(anRes.data);
      setRecentRuns(exRes.data?.executions || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load dashboard data'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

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
    if (!window.confirm(`Delete "${wf.name}" and its execution history?`)) return;
    try {
      await apiClient.delete(`/workflows/${wf._id}`);
      toast.success('Workflow deleted');
      loadAll();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to delete workflow'));
    }
  };

  const summary = analytics?.summary || {};
  const chartData = analytics?.timeSeries || [];
  const strokeMain = isDark ? '#C8F169' : '#243C35';
  const strokeFail = isDark ? '#B87352' : '#B76C50';
  const gridColor = isDark ? 'rgba(234,232,222,0.06)' : 'rgba(32,36,33,0.08)';
  const tickColor = isDark ? '#6F777C' : '#525954';

  const activeCount = workflows.filter((w) => w.isEnabled).length;
  const runs24h = summary.totalExecutions ?? 0;

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-6 p-4 sm:p-6 lg:p-8">
        {/* Welcome Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-af-copper">
              Command Center • Overview
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-af-text">
              Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
            </h1>
            <p className="mt-1 text-sm text-af-muted">
              Real-time orchestration status across your workflows, queues, and DLQ.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/dead-letter-queue" className="af-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium">
              <ShieldAlert className="h-3.5 w-3.5 text-af-copper" />
              Failure Doctor ({summary.dlqCount || 0})
            </Link>
            <Link to="/workflows/builder" className="af-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs">
              <Plus className="h-3.5 w-3.5" />
              New Workflow
            </Link>
          </div>
        </div>

        {/* Metrics Grid */}
        {loading ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => <MetricSkeleton key={i} />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            <StatBlock label="Total Workflows" value={workflows.length} sub="All pipelines" />
            <StatBlock label="Active" value={activeCount} sub="Accepting events" accent="text-af-accent" />
            <StatBlock label="Runs (14d)" value={runs24h} sub="Tracked executions" />
            <StatBlock label="Succeeded" value={summary.successCount ?? 0} sub={`${summary.successRate ?? 0}% rate`} accent="text-emerald-500" />
            <StatBlock label="Failed" value={summary.failedCount ?? 0} sub="Transient errors" accent="text-af-copper" />
            <Link to="/dead-letter-queue" className="block">
              <StatBlock
                label="DLQ Queue"
                value={summary.dlqCount ?? 0}
                sub="Needs AI Doctor →"
                accent={(summary.dlqCount ?? 0) > 0 ? 'text-red-500' : 'text-af-text'}
                borderAccent={(summary.dlqCount ?? 0) > 0 ? 'border-red-500/40' : ''}
              />
            </Link>
          </div>
        )}

        {/* Activity Intelligence: Chart + Recent Timeline */}
        <div className="grid gap-6 xl:grid-cols-12">
          <div className="af-panel rounded-xl p-6 xl:col-span-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-af-text">Execution Volume</h2>
                <p className="text-xs text-af-muted">Success vs failed/DLQ runs over the last 14 days</p>
              </div>
              <Link to="/analytics" className="inline-flex items-center gap-1 font-mono text-[11px] text-af-accent hover:underline">
                Full Analytics <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {chartData.length === 0 ? (
              <div className="flex h-60 flex-col items-center justify-center rounded-lg border border-dashed border-af-border text-center">
                <Activity className="mb-2 h-6 w-6 text-af-dim" />
                <p className="text-xs font-medium text-af-text">No executions recorded yet</p>
                <p className="mt-1 text-[11px] text-af-dim">Trigger a webhook to populate live volume trends.</p>
              </div>
            ) : (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="afSuccessFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={strokeMain} stopOpacity={0.35} />
                        <stop offset="100%" stopColor={strokeMain} stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="afFailFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={strokeFail} stopOpacity={0.28} />
                        <stop offset="100%" stopColor={strokeFail} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={gridColor} vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: tickColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: tickColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#15171B' : '#FBFAF6',
                        border: `1px solid ${isDark ? 'rgba(234,232,222,0.14)' : 'rgba(32,36,33,0.16)'}`,
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: isDark ? '#EAE8DE' : '#202421',
                      }}
                    />
                    <Area type="monotone" dataKey="success" name="Success" stroke={strokeMain} strokeWidth={2} fill="url(#afSuccessFill)" />
                    <Area type="monotone" dataKey="failed" name="Failed / Retry" stroke={strokeFail} strokeWidth={1.8} fill="url(#afFailFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="af-panel rounded-xl p-6 xl:col-span-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-af-text">Recent Activity</h2>
              <Link to="/executions" className="font-mono text-[11px] text-af-accent hover:underline">
                View all →
              </Link>
            </div>
            {recentRuns.length === 0 ? (
              <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-af-border text-xs text-af-dim">
                No recent runs yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentRuns.map((run) => (
                  <Link
                    key={run._id}
                    to="/executions"
                    className="flex items-center justify-between gap-2 rounded-lg border border-af-border bg-af-bg p-3 transition hover:border-af-border-strong"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-af-text">
                        {run.workflowId?.name || 'Workflow Run'}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-af-dim">
                        {run.triggerType} • {new Date(run.createdAt).toLocaleTimeString()}
                      </p>
                    </div>
                    <StatusBadge status={run.status} />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Workflows Table */}
        <div className="af-panel overflow-hidden rounded-xl">
          <div className="flex items-center justify-between border-b border-af-border px-6 py-4">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-semibold text-af-text">Recent Workflows</h2>
              <span className="rounded border border-af-border bg-af-elevated px-2 py-0.5 font-mono text-[10px] text-af-muted">
                {workflows.length}
              </span>
            </div>
            <Link to="/workflows" className="font-mono text-[11px] text-af-accent hover:underline">
              Manage all →
            </Link>
          </div>

          {workflows.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-af-border bg-af-petroleum/40 text-af-accent">
                <WorkflowIcon className="h-5 w-5" />
              </div>
              <p className="font-display text-base font-semibold text-af-text">No workflows created yet</p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-af-muted">
                Launch the AI Workflow Builder to drag nodes or generate a workflow from a single sentence.
              </p>
              <Link to="/workflows/builder" className="af-btn-primary mt-5 inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs">
                <Plus className="h-3.5 w-3.5" />
                Open Workflow Builder
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-af-border bg-af-elevated/60 font-mono text-[10px] uppercase tracking-wider text-af-dim">
                  <tr>
                    <th className="px-6 py-3">Workflow</th>
                    <th className="px-4 py-3">Trigger</th>
                    <th className="px-4 py-3">Actions</th>
                    <th className="px-4 py-3">Runs</th>
                    <th className="px-4 py-3">Last Run</th>
                    <th className="px-4 py-3">Enabled</th>
                    <th className="px-6 py-3 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-af-border">
                  {workflows.slice(0, 8).map((wf) => (
                    <tr key={wf._id} className="transition hover:bg-af-elevated/50">
                      <td className="px-6 py-3.5">
                        <Link to={`/workflows/${wf._id}`} className="font-semibold text-af-text hover:text-af-accent">
                          {wf.name}
                        </Link>
                        {wf.description && (
                          <p className="max-w-xs truncate text-xs text-af-dim">{wf.description}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 rounded border border-af-border bg-af-bg px-2 py-0.5 font-mono text-[10px] font-medium text-af-muted">
                          {wf.trigger?.type === 'SCHEDULE' ? (
                            <Clock className="h-3 w-3 text-af-copper" />
                          ) : (
                            <Webhook className="h-3 w-3 text-af-accent" />
                          )}
                          {wf.trigger?.type}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-af-muted">
                        {wf.actions?.length || 0} step{wf.actions?.length === 1 ? '' : 's'}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-af-text">{wf.totalRuns || 0}</td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={wf.lastRunStatus} />
                      </td>
                      <td className="px-4 py-3.5">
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
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          {wf.trigger?.type === 'WEBHOOK' && (
                            <button
                              type="button"
                              onClick={() => setTesterWorkflow(wf)}
                              title="Test Webhook"
                              className="rounded-lg p-1.5 text-af-muted hover:bg-af-bg hover:text-af-accent"
                            >
                              <PlayCircle className="h-4 w-4" />
                            </button>
                          )}
                          <Link
                            to={`/workflows/${wf._id}/executions`}
                            title="History"
                            className="rounded-lg p-1.5 text-af-muted hover:bg-af-bg hover:text-af-text"
                          >
                            <History className="h-4 w-4" />
                          </Link>
                          <Link
                            to={`/workflows/${wf._id}`}
                            title="Edit"
                            className="rounded-lg p-1.5 text-af-muted hover:bg-af-bg hover:text-af-text"
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(wf)}
                            title="Delete"
                            className="rounded-lg p-1.5 text-af-dim hover:bg-red-500/10 hover:text-red-400"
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
      </div>

      <WebhookTesterModal
        workflow={testerWorkflow}
        isOpen={Boolean(testerWorkflow)}
        onClose={() => setTesterWorkflow(null)}
        onSent={() => setTimeout(loadAll, 800)}
      />
    </AppShell>
  );
}
