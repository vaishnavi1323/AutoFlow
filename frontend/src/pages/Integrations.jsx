import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, Globe, Mail, RefreshCw, Sparkles, Webhook, XCircle } from 'lucide-react';
import { apiClient } from '../api/client';
import { AppShell } from '../components/layout/AppShell';

export function Integrations() {
  const [health, setHealth] = useState(null);
  const [aiStatus, setAiStatus] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [hRes, aRes] = await Promise.all([
        apiClient.get('/health').catch(() => ({ data: null })),
        apiClient.get('/ai/status').catch(() => ({ data: null })),
      ]);
      setHealth(hRes.data);
      setAiStatus(aRes.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const cards = [
    {
      name: 'MongoDB Atlas / Local',
      desc: 'Persistent storage for users, workflows, execution runs, and logs.',
      connected: health?.mongo === 'connected',
      detail: health?.mongo || 'Unknown',
      icon: Globe,
    },
    {
      name: 'Redis + BullMQ Engine',
      desc: 'Async job queue, exponential retries, repeatable cron schedules, and 24h idempotency locks.',
      connected: health?.redis === 'connected',
      detail: health?.redis || 'Unknown',
      icon: Webhook,
    },
    {
      name: 'Gemini AI Services',
      desc: 'Powers the Natural Language Workflow Builder and DLQ Failure Doctor.',
      connected: Boolean(aiStatus?.configured || health?.aiConfigured),
      detail: aiStatus?.configured ? `Active (${aiStatus.model})` : 'Not configured (GEMINI_API_KEY empty)',
      icon: Sparkles,
    },
    {
      name: 'Email Provider',
      desc: 'Outbound notifications via Resend HTTP API, SMTP, or local Ethereal test inbox.',
      connected: Boolean(health?.emailProvider && health.emailProvider !== 'none'),
      detail: health?.emailProvider ? `Mode: ${health.emailProvider}` : 'Not detected',
      icon: Mail,
    },
  ];

  return (
    <AppShell>
      <div className="mx-auto max-w-[1200px] space-y-6 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-af-copper">
              System Connections
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-af-text">Integrations</h1>
            <p className="mt-1 text-sm text-af-muted">
              Real connection status reported directly from your backend environment. Nothing is simulated.
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={load} disabled={loading} className="af-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Recheck
            </button>
            <Link to="/docs" className="af-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs">
              <BookOpen className="h-3.5 w-3.5" /> Setup Docs
            </Link>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {cards.map(({ name, desc, connected, detail, icon: Icon }) => (
            <div key={name} className="af-panel rounded-xl p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-af-border bg-af-petroleum/50 text-af-accent">
                  <Icon className="h-4 w-4" />
                </div>
                <span
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                    connected
                      ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-500'
                      : 'border-red-500/35 bg-red-500/12 text-red-400'
                  }`}
                >
                  {connected ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                  {connected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold text-af-text">{name}</h3>
              <p className="mt-1 text-xs leading-relaxed text-af-muted">{desc}</p>
              <p className="mt-4 rounded-lg border border-af-border bg-af-bg px-3 py-2 font-mono text-[11px] text-af-muted">
                {detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
