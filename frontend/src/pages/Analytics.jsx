import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Loader2, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient, getApiErrorMessage } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { AppShell } from '../components/layout/AppShell';

const RANGES = [
  { label: '7D', value: 7 },
  { label: '14D', value: 14 },
  { label: '30D', value: 30 },
];

export function Analytics() {
  const { isDark } = useTheme();
  const [days, setDays] = useState(14);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get(`/executions/analytics?days=${days}`);
      setData(res.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load analytics'));
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  const summary = data?.summary || {};
  const series = data?.timeSeries || [];
  const wfStats = (data?.workflowStats || []).slice(0, 6);
  const statusPie = (data?.statusBreakdown || []).filter((x) => x.count > 0);

  const lime = isDark ? '#C8F169' : '#243C35';
  const copper = isDark ? '#B87352' : '#B76C50';
  const grid = isDark ? 'rgba(234,232,222,0.06)' : 'rgba(32,36,33,0.08)';
  const tick = isDark ? '#6F777C' : '#525954';
  const tooltipStyle = {
    backgroundColor: isDark ? '#15171B' : '#FBFAF6',
    border: `1px solid ${isDark ? 'rgba(234,232,222,0.14)' : 'rgba(32,36,33,0.16)'}`,
    borderRadius: '10px',
    fontSize: '12px',
    color: isDark ? '#EAE8DE' : '#202421',
  };

  const PIE_COLORS = {
    SUCCESS: lime,
    DLQ: '#EF4444',
    FAILED: copper,
    RETRYING: '#F59E0B',
    RUNNING: '#38BDF8',
    QUEUED: '#71717A',
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-6 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-af-copper">
              Operational Intelligence
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-af-text">Analytics &amp; Insights</h1>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex gap-1 rounded-lg border border-af-border bg-af-surface p-1">
              {RANGES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setDays(r.value)}
                  className={`rounded-md px-3 py-1 font-mono text-[10px] font-semibold ${
                    days === r.value ? 'bg-af-petroleum text-[#C8F169]' : 'text-af-dim hover:text-af-text'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <button onClick={load} className="af-btn-secondary rounded-lg p-2" title="Refresh">
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="h-6 w-6 animate-spin text-af-accent" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
              {[
                { label: 'Total Volume', val: summary.totalExecutions ?? 0 },
                { label: 'Success Rate', val: `${summary.successRate ?? 0}%`, accent: 'text-af-accent' },
                { label: 'Failure Rate', val: `${summary.failureRate ?? 0}%`, accent: 'text-af-copper' },
                { label: 'Avg Duration', val: `${summary.avgDurationMs ?? 0} ms` },
                { label: 'Retries Triggered', val: summary.totalRetries ?? 0 },
              ].map((m) => (
                <div key={m.label} className="af-panel rounded-xl p-5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-af-dim">{m.label}</p>
                  <p className={`mt-2 font-display text-2xl font-bold ${m.accent || 'text-af-text'}`}>{m.val}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-6 xl:grid-cols-12">
              <div className="af-panel rounded-xl p-6 xl:col-span-8">
                <h2 className="mb-4 font-display text-base font-semibold text-af-text">Performance Over Time</h2>
                {series.length === 0 ? (
                  <div className="flex h-64 items-center justify-center text-xs text-af-dim">No execution data in this range.</div>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={series} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                        <CartesianGrid stroke={grid} vertical={false} />
                        <XAxis dataKey="date" tick={{ fill: tick, fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fill: tick, fontSize: 10 }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Area type="monotone" dataKey="success" stroke={lime} strokeWidth={2} fill={lime} fillOpacity={0.18} />
                        <Area type="monotone" dataKey="dlq" stroke="#EF4444" strokeWidth={1.8} fill="#EF4444" fillOpacity={0.14} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="af-panel rounded-xl p-6 xl:col-span-4">
                <h2 className="mb-4 font-display text-base font-semibold text-af-text">Status Breakdown</h2>
                {statusPie.length === 0 ? (
                  <div className="flex h-64 items-center justify-center text-xs text-af-dim">No runs yet.</div>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={statusPie} dataKey="count" nameKey="status" innerRadius={56} outerRadius={84} paddingAngle={3}>
                          {statusPie.map((entry) => (
                            <Cell key={entry.status} fill={PIE_COLORS[entry.status] || '#6B7280'} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={tooltipStyle} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            <div className="af-panel rounded-xl p-6">
              <h2 className="mb-4 font-display text-base font-semibold text-af-text">Workflow Utilization</h2>
              {wfStats.length === 0 ? (
                <div className="flex h-56 items-center justify-center text-xs text-af-dim">No workflow runs recorded yet.</div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={wfStats} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid stroke={grid} vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: tick, fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fill: tick, fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="success" name="Success" fill={lime} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="dlq" name="DLQ" fill={copper} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
