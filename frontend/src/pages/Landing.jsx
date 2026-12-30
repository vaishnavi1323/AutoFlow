import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Cpu,
  Globe,
  KeyRound,
  Lock,
  Mail,
  Menu,
  Play,
  ShieldCheck,
  Sparkles,
  Webhook,
  Workflow,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AutoFlowLogo } from '../components/common/AutoFlowLogo';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { HeroFlowPanel } from '../components/common/HeroFlowPanel';

const reveal = {
  initial: { opacity: 0, y: 22 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
};

const ECOSYSTEM = [
  'MongoDB Atlas',
  'Upstash Redis',
  'BullMQ Core',
  'Gemini Flash',
  'React Flow',
  'Resend HTTP',
];

const INTEGRATIONS = [
  { name: 'Signed Webhooks', desc: 'HMAC-SHA256 verified ingestion on exact raw bytes.', icon: Webhook, status: 'Native' },
  { name: 'HTTP / REST APIs', desc: 'GET, POST, PUT with JSON templates & SSRF guard.', icon: Globe, status: 'Native' },
  { name: 'Transactional Email', desc: 'Resend HTTP API, SMTP, or auto-Ethereal sandbox.', icon: Mail, status: 'Native' },
  { name: 'Scheduled Cron', desc: 'BullMQ repeatable timers with timezone awareness.', icon: Clock, status: 'Native' },
  { name: 'Gemini AI Engine', desc: 'Natural-language drafting & redacted DLQ diagnosis.', icon: Sparkles, status: 'Optional Key' },
  { name: 'Redis Idempotency', desc: 'Atomic 24-hour NX locks prevent duplicate runs.', icon: Zap, status: 'Core' },
];

export function Landing() {
  const { user } = useAuth();
  const [mobileNav, setMobileNav] = useState(false);

  return (
    <div className="af-canvas-bg min-h-screen text-af-text">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-af-border bg-af-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="AutoFlow home">
            <AutoFlowLogo showBadge />
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-medium text-af-muted lg:flex">
            <a href="#product" className="transition hover:text-af-text">Product</a>
            <a href="#solutions" className="transition hover:text-af-text">Solutions</a>
            <a href="#integrations" className="transition hover:text-af-text">Integrations</a>
            <a href="#security" className="transition hover:text-af-text">Resources</a>
            <a href="#pricing" className="transition hover:text-af-text">Pricing</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            {user ? (
              <Link
                to="/dashboard"
                className="af-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs"
              >
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden rounded-lg px-3 py-2 text-xs font-medium text-af-muted transition hover:text-af-text sm:inline-flex"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="af-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs"
                >
                  Start Building
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={() => setMobileNav((v) => !v)}
              className="rounded-lg border border-af-border bg-af-elevated p-2 text-af-text lg:hidden"
              aria-label="Toggle menu"
            >
              {mobileNav ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileNav && (
          <div className="border-t border-af-border bg-af-surface px-4 py-3 lg:hidden">
            <div className="flex flex-col gap-2 text-sm text-af-muted">
              <a href="#product" onClick={() => setMobileNav(false)} className="py-1.5 hover:text-af-text">Product</a>
              <a href="#solutions" onClick={() => setMobileNav(false)} className="py-1.5 hover:text-af-text">Solutions</a>
              <a href="#integrations" onClick={() => setMobileNav(false)} className="py-1.5 hover:text-af-text">Integrations</a>
              <a href="#security" onClick={() => setMobileNav(false)} className="py-1.5 hover:text-af-text">Resources</a>
              <a href="#pricing" onClick={() => setMobileNav(false)} className="py-1.5 hover:text-af-text">Pricing</a>
              {!user && (
                <Link to="/login" onClick={() => setMobileNav(false)} className="py-1.5 font-medium text-af-text">
                  Sign In
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section — Asymmetric Editorial + Live Flow Panel */}
      <section className="relative mx-auto grid max-w-[1360px] items-center gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-12 lg:px-8 lg:pb-24 lg:pt-16">
        {/* Subtle full-width ambient flowing background paths */}
        <svg
          viewBox="0 0 1440 540"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 top-0 h-full w-full opacity-35"
          aria-hidden="true"
        >
          <path
            d="M-60,180 C240,180 340,90 680,140 C980,185 1120,280 1500,240"
            fill="none"
            stroke="var(--af-border-strong)"
            strokeWidth="1"
            className="af-flow-line-slow"
          />
          <path
            d="M-60,360 C280,360 410,270 740,320 C1020,360 1190,190 1500,210"
            fill="none"
            stroke="var(--af-accent)"
            strokeOpacity="0.45"
            strokeWidth="1.2"
            className="af-flow-line"
          />
          <path
            d="M-60,440 C260,440 460,420 790,390 C1080,360 1240,420 1500,380"
            fill="none"
            stroke="var(--af-copper)"
            strokeOpacity="0.38"
            strokeWidth="1"
            className="af-flow-line-slow"
          />
        </svg>
        <div className="relative z-10 lg:col-span-5">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="mb-6 inline-flex items-center gap-2 rounded-md border border-af-border bg-af-surface px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-af-muted"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-af-accent" />
            v1.1 • Reliable Workflow Runtime
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.05 }}
            className="font-display text-4xl font-bold leading-[1.04] tracking-tight text-af-text sm:text-5xl xl:text-[62px]"
          >
            Your workflows.
            <br />
            <span className="text-af-muted">On autopilot.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.14 }}
            className="mt-6 max-w-xl text-base leading-relaxed text-af-muted sm:text-lg"
          >
            Design intelligent systems, connect your tools, and let AI orchestrate the work that
            moves your business forward.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.22 }}
            className="mt-8 flex flex-wrap items-center gap-3"
          >
            <Link
              to={user ? '/dashboard' : '/register'}
              className="af-btn-primary inline-flex items-center gap-2 rounded-lg px-6 py-3 text-sm"
            >
              Start Automating
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#product"
              className="af-btn-secondary inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-medium"
            >
              <Play className="h-3.5 w-3.5 text-af-accent" />
              Explore the Platform
            </a>
          </motion.div>

          <div className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-af-border pt-6 font-mono text-[11px]">
            <div>
              <p className="font-display text-xl font-bold text-af-text">3×</p>
              <p className="text-af-dim">Backoff Retry</p>
            </div>
            <div>
              <p className="font-display text-xl font-bold text-af-accent">24h</p>
              <p className="text-af-dim">NX Idempotency</p>
            </div>
            <div>
              <p className="font-display text-xl font-bold text-af-copper">256kb</p>
              <p className="text-af-dim">HMAC Raw Cap</p>
            </div>
          </div>
        </div>

        {/* Crisp Interactive Flowchart Diagram */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.1 }}
          className="relative z-10 w-full lg:col-span-7"
        >
          <HeroFlowPanel />
        </motion.div>
      </section>

      {/* 1. Trusted Automation Ecosystem */}
      <section className="border-y border-af-border bg-af-surface/50 py-6">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-af-dim">
            Powered by modern open infrastructure
          </span>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            {ECOSYSTEM.map((name) => (
              <span key={name} className="font-display text-sm font-semibold tracking-tight text-af-muted">
                {name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 2. How AutoFlow Works */}
      <section id="solutions" className="mx-auto max-w-[1360px] px-4 py-20 sm:px-6 lg:px-8">
        <motion.div {...reveal} className="mb-12 grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-af-copper">
              01 / Architecture
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-af-text sm:text-5xl">
              Built like an operating system. Operated in minutes.
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-af-muted lg:col-span-5">
            Every incoming webhook is cryptographically verified, deduplicated atomically in Redis,
            and executed sequentially by a step-resume BullMQ worker with zero lost payloads.
          </p>
        </motion.div>

        <div className="grid gap-px overflow-hidden rounded-xl border border-af-border bg-af-border md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Define or Prompt',
              desc: 'Drag Triggers and Actions onto the infinite canvas—or type a sentence and let Gemini synthesize a Zod-validated chain.',
              icon: Sparkles,
            },
            {
              step: '02',
              title: 'Verify & Enqueue',
              desc: 'POST /api/hooks/:id checks timing-safe HMAC-SHA256 signatures, applies a 24h Redis NX lock, and answers 202 immediately.',
              icon: ShieldCheck,
            },
            {
              step: '03',
              title: 'Execute & Self-Heal',
              desc: 'Step-resume workers retry failures with exponential backoff. Exhausted runs enter the DLQ where the AI Failure Doctor diagnoses root causes.',
              icon: Cpu,
            },
          ].map(({ step, title, desc, icon: Icon }) => (
            <div key={step} className="bg-af-surface p-8 transition hover:bg-af-elevated">
              <div className="mb-8 flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-af-copper">{step}</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-af-border bg-af-petroleum/50 text-af-accent">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <h3 className="font-display text-xl font-semibold text-af-text">{title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-af-muted">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Visual Workflow Builder Preview */}
      <section id="product" className="mx-auto max-w-[1360px] px-4 py-12 sm:px-6 lg:px-8">
        <motion.div {...reveal} className="af-panel overflow-hidden rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-af-border bg-af-elevated px-6 py-3.5">
            <div className="flex items-center gap-3">
              <span className="flex gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-af-copper/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-af-accent/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-af-dim/60" />
              </span>
              <span className="font-mono text-xs text-af-muted">workflows / builder — Welcome Onboarding</span>
            </div>
            <Link
              to={user ? '/workflows/builder' : '/register'}
              className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-af-accent hover:underline"
            >
              Open live editor <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-0 lg:grid-cols-12">
            {/* Left fake library */}
            <div className="border-b border-af-border bg-af-bg/60 p-5 lg:col-span-3 lg:border-b-0 lg:border-r">
              <p className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-widest text-af-dim">
                Node Library
              </p>
              <div className="space-y-2 text-xs">
                {[
                  { label: 'Webhook Received', type: 'Trigger', color: 'text-af-accent' },
                  { label: 'Scheduled Trigger', type: 'Trigger', color: 'text-af-copper' },
                  { label: 'HTTP Request', type: 'Action', color: 'text-af-text' },
                  { label: 'Send Email', type: 'Action', color: 'text-af-text' },
                  { label: 'Delay Timer', type: 'Action', color: 'text-af-text' },
                ].map((n) => (
                  <div key={n.label} className="flex items-center justify-between rounded-lg border border-af-border bg-af-surface px-3 py-2">
                    <span className={`font-medium ${n.color}`}>{n.label}</span>
                    <span className="font-mono text-[9px] uppercase text-af-dim">{n.type}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Center pipeline visualization */}
            <div className="af-canvas-bg flex items-center justify-center p-8 lg:col-span-6">
              <div className="flex w-full max-w-sm flex-col items-center gap-3">
                {[
                  { tag: 'TRIGGER', title: 'Webhook Trigger', sub: 'POST /api/hooks/onboarding', border: 'border-af-accent' },
                  { tag: 'STEP 01', title: 'Delay', sub: 'Wait 10 seconds', border: 'border-af-border-strong' },
                  { tag: 'STEP 02', title: 'Send Email', sub: 'To: {{trigger.payload.email}}', border: 'border-af-copper/70' },
                ].map((node, i) => (
                  <div key={node.title} className="flex w-full flex-col items-center">
                    <div className={`w-full rounded-xl border ${node.border} bg-af-surface px-4 py-3.5 shadow-af-card`}>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-af-accent">
                          {node.tag}
                        </span>
                        <CheckCircle2 className="h-3.5 w-3.5 text-af-accent" />
                      </div>
                      <p className="mt-1 font-display text-base font-semibold text-af-text">{node.title}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-af-muted">{node.sub}</p>
                    </div>
                    {i < 2 && <div className="h-6 w-px bg-af-accent/70" />}
                  </div>
                ))}
              </div>
            </div>

            {/* Right Inspector preview */}
            <div className="border-t border-af-border bg-af-bg/60 p-5 lg:col-span-3 lg:border-l lg:border-t-0">
              <p className="mb-3 font-mono text-[10px] font-semibold uppercase tracking-widest text-af-dim">
                Inspector — Step 02
              </p>
              <div className="space-y-3 font-mono text-[11px]">
                <div>
                  <p className="mb-1 text-af-dim">To</p>
                  <div className="rounded border border-af-border bg-af-surface px-2.5 py-1.5 text-af-accent">
                    {'{{trigger.payload.email}}'}
                  </div>
                </div>
                <div>
                  <p className="mb-1 text-af-dim">Subject</p>
                  <div className="rounded border border-af-border bg-af-surface px-2.5 py-1.5 text-af-text">
                    Welcome to AutoFlow
                  </div>
                </div>
                <div>
                  <p className="mb-1 text-af-dim">Status</p>
                  <div className="rounded border border-af-accent/40 bg-af-petroleum/60 px-2.5 py-1.5 text-af-accent">
                    ● Validated via Zod
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* 4 & 5. AI Workflow Generation + AI Failure Doctor */}
      <section className="mx-auto grid max-w-[1360px] gap-6 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
        <motion.div {...reveal} className="af-panel flex flex-col justify-between rounded-2xl p-8">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-af-accent">
              02 / AI Workflow Generation
            </p>
            <h3 className="mt-2 font-display text-2xl font-bold text-af-text sm:text-3xl">
              Describe the outcome. Ship the graph.
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-af-muted">
              Type a plain-English instruction above the canvas. AutoFlow uses Gemini Flash with
              parallel model racing to draft a strict, schema-validated linear workflow plus an
              actionable setup checklist.
            </p>
          </div>
          <div className="mt-8 rounded-xl border border-af-border bg-af-bg p-4 font-mono text-xs text-af-text">
            <span className="text-af-accent">prompt &gt;</span> &ldquo;When a new user registers,
            wait 10 seconds, send a welcome email, and notify my team.&rdquo;
            <div className="mt-3 flex flex-wrap gap-2 text-[10px]">
              <span className="rounded border border-af-border bg-af-surface px-2 py-0.5 text-af-accent">WEBHOOK</span>
              <span className="text-af-dim">→</span>
              <span className="rounded border border-af-border bg-af-surface px-2 py-0.5 text-af-muted">DELAY 10s</span>
              <span className="text-af-dim">→</span>
              <span className="rounded border border-af-border bg-af-surface px-2 py-0.5 text-af-muted">SEND_EMAIL</span>
              <span className="text-af-dim">→</span>
              <span className="rounded border border-af-copper/50 bg-af-surface px-2 py-0.5 text-af-copper">HTTP_REQUEST</span>
            </div>
          </div>
        </motion.div>

        <motion.div {...reveal} className="af-panel flex flex-col justify-between rounded-2xl p-8">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-af-copper">
              03 / AI Failure Doctor
            </p>
            <h3 className="mt-2 font-display text-2xl font-bold text-af-text sm:text-3xl">
              Root-cause diagnostics with zero secret leaks.
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-af-muted">
              When retries exhaust into the Dead-Letter Queue, AutoFlow redacts Authorization,
              cookies, API keys, and signing secrets before asking Gemini for the exact fix and
              optional patch—never auto-replaying without your approval.
            </p>
          </div>
          <div className="mt-8 rounded-xl border border-af-copper/40 bg-af-bg p-4 font-mono text-[11px] leading-relaxed">
            <p className="text-af-copper">● DIAGNOSIS CACHED — STEP 02 (HTTP_REQUEST)</p>
            <p className="mt-1.5 text-af-text">Root Cause: Upstream returned HTTP 404 (stale path).</p>
            <p className="mt-1 text-af-muted">Headers scrubbed: Authorization → [REDACTED]</p>
          </div>
        </motion.div>
      </section>

      {/* 6. Real-Time Execution Monitoring Strip */}
      <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="af-panel grid items-center gap-8 rounded-2xl p-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-af-accent">
              04 / Observability
            </p>
            <h3 className="mt-2 font-display text-2xl font-bold text-af-text sm:text-3xl">
              Real-time execution telemetry down to the millisecond.
            </h3>
            <p className="mt-3 text-sm text-af-muted">
              Inspect every step input, response snippet, retry attempt, and duration in an
              auditable step-by-step timeline.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-7">
            {[
              { label: 'Step 01', val: '0.2s', status: 'SUCCESS' },
              { label: 'Step 02', val: '10.0s', status: 'SUCCESS' },
              { label: 'Step 03', val: '0.4s', status: 'SUCCESS' },
              { label: 'Total Run', val: '10.6s', status: 'QUEUED → DONE' },
            ].map((m) => (
              <div key={m.label} className="rounded-xl border border-af-border bg-af-bg p-4">
                <p className="font-mono text-[10px] text-af-dim">{m.label}</p>
                <p className="mt-1 font-display text-xl font-bold text-af-text">{m.val}</p>
                <p className="mt-1 font-mono text-[9px] text-af-accent">{m.status}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Integration Ecosystem */}
      <section id="integrations" className="mx-auto max-w-[1360px] px-4 py-20 sm:px-6 lg:px-8">
        <motion.div {...reveal} className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-af-copper">
              05 / Ecosystem
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold text-af-text sm:text-4xl">
              Connect any stack. Honestly and securely.
            </h2>
          </div>
          <Link to={user ? '/docs' : '/register'} className="inline-flex items-center gap-1 text-xs font-semibold text-af-accent hover:underline">
            Read integration docs <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </motion.div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {INTEGRATIONS.map(({ name, desc, icon: Icon, status }) => (
            <div key={name} className="af-panel rounded-xl p-6 hover:border-af-border-strong">
              <div className="flex items-center justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-af-border bg-af-petroleum/50 text-af-accent">
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <span className="rounded border border-af-border bg-af-elevated px-2 py-0.5 font-mono text-[9px] font-semibold uppercase text-af-muted">
                  {status}
                </span>
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold text-af-text">{name}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-af-muted">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 8. Security & Reliability */}
      <section id="security" className="border-y border-af-border bg-af-surface/50 py-16">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-4">
            {[
              { icon: KeyRound, title: 'HMAC-SHA256', desc: 'Timing-safe verification on raw 256kb request bytes.' },
              { icon: Lock, title: 'SSRF Guard', desc: 'Blocks localhost, RFC1918 & cloud metadata endpoints.' },
              { icon: ShieldCheck, title: 'Secret Redaction', desc: 'Masks Bearer tokens, API keys & whsec_ before AI calls.' },
              { icon: Activity, title: 'Tenant Isolation', desc: 'Strict JWT auth and userId scoping on every route.' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex gap-3.5">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-af-accent" />
                <div>
                  <h4 className="font-display text-sm font-semibold text-af-text">{title}</h4>
                  <p className="mt-1 text-xs leading-relaxed text-af-muted">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Pricing / Final Conversion */}
      <section id="pricing" className="mx-auto max-w-[1360px] px-4 py-20 sm:px-6 lg:px-8">
        <motion.div
          {...reveal}
          className="relative overflow-hidden rounded-2xl border border-af-border-strong bg-af-petroleum p-10 text-[#EAE8DE] sm:p-14"
        >
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#C8F169]/10 blur-3xl" />
          <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C8F169]">
                Open &amp; Free-Tier Native
              </span>
              <h2 className="mt-3 font-display text-3xl font-bold leading-tight text-[#EAE8DE] sm:text-5xl">
                Run production automation for $0/month.
              </h2>
              <p className="mt-3 text-sm text-[#A9B0B4]">
                Deploy cleanly on MongoDB Atlas M0, Upstash Redis, Render or Railway, Vercel, and
                Google AI Studio. Full source ownership. Zero vendor lock-in.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 rounded-lg bg-[#C8F169] px-6 py-3.5 text-sm font-semibold text-[#101114] transition hover:brightness-105"
              >
                Start Automating
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/docs"
                className="inline-flex items-center gap-2 rounded-lg border border-[#EAE8DE]/25 px-5 py-3.5 text-sm font-medium text-[#EAE8DE] transition hover:bg-white/10"
              >
                Deployment Guide
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      {/* 10. Footer */}
      <footer className="border-t border-af-border py-10">
        <div className="mx-auto flex max-w-[1360px] flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <AutoFlowLogo size="sm" showBadge />
          <div className="flex flex-wrap items-center gap-6 text-xs text-af-dim">
            <Link to="/dashboard" className="hover:text-af-text">Dashboard</Link>
            <Link to="/workflows/builder" className="hover:text-af-text">Builder</Link>
            <Link to="/executions" className="hover:text-af-text">Executions</Link>
            <Link to="/dead-letter-queue" className="hover:text-af-text">AI Doctor</Link>
            <Link to="/docs" className="hover:text-af-text">Docs</Link>
          </div>
          <p className="font-mono text-[10px] text-af-dim">Automate. Optimize. Accelerate.</p>
        </div>
      </footer>
    </div>
  );
}
