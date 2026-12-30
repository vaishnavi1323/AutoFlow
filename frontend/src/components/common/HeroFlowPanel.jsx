import { useEffect, useState } from 'react';
import { AlertTriangle, Play, RotateCcw, ShieldCheck } from 'lucide-react';

const NODES = {
  trigger: {
    id: 'trigger',
    code: 'TRG',
    title: 'Webhook Received',
    sub: 'POST /hooks/onboarding',
    badge: '202 ACK',
    latency: '12 ms',
    role: 'accent',
    detail: 'Verifies raw JSON payload (max 256kb) and responds immediately with 202 Accepted.',
  },
  guard: {
    id: 'guard',
    code: 'GUARD',
    title: 'Redis NX Lock',
    sub: '24h Idempotency TTL',
    badge: 'ATOMIC',
    latency: '3 ms',
    role: 'neutral',
    detail: 'Runs SET idempotency:key NX EX 86400 in Redis so duplicate retries never double-run.',
  },
  decision: {
    id: 'decision',
    code: 'CHECK',
    title: 'Valid & New?',
    sub: 'HMAC + Dedup Gate',
    badge: 'BRANCH',
    latency: '1 ms',
    role: 'neutral',
    detail: 'Timing-safe HMAC-SHA256 signature verification paired with the Redis dedup flag.',
  },
  blocked: {
    id: 'blocked',
    code: 'DROP',
    title: '401 / Dedup Skip',
    sub: 'Zero side effects',
    badge: 'SAFE',
    latency: '1 ms',
    role: 'copper',
    detail: 'Invalid signatures return 401; duplicate keys return 200 without re-executing steps.',
  },
  step1: {
    id: 'step1',
    code: 'STEP 01',
    title: 'Delay Timer',
    sub: 'Wait 10s inline',
    badge: 'TIMER',
    latency: '10.0 s',
    role: 'neutral',
    detail: 'Short delays (≤15s) run inline; longer delays park cleanly in BullMQ DelayedError.',
  },
  step2: {
    id: 'step2',
    code: 'STEP 02',
    title: 'Send Email',
    sub: 'Resend / SMTP',
    badge: 'EMAIL',
    latency: '240 ms',
    role: 'neutral',
    detail: 'Safely interpolates {{trigger.payload.email}} and saves currentStep so retries skip it.',
  },
  step3: {
    id: 'step3',
    code: 'STEP 03',
    title: 'Notify Team API',
    sub: 'HTTP POST + SSRF',
    badge: 'HTTP',
    latency: '180 ms',
    role: 'accent',
    detail: 'Blocks private/metadata IPs. On 5xx/timeout, hands off cleanly to BullMQ retry queue.',
  },
  retry: {
    id: 'retry',
    code: 'RETRY',
    title: '3× Backoff Queue',
    sub: '5s → 10s → 20s',
    badge: 'BULLMQ',
    latency: 'AUTO',
    role: 'copper',
    detail: 'Resumes strictly from the failed step without re-sending already completed emails.',
  },
  dlq: {
    id: 'dlq',
    code: 'DLQ',
    title: 'AI Failure Doctor',
    sub: 'Root cause & patch',
    badge: 'GEMINI',
    latency: '~2.1 s',
    role: 'copper',
    detail: 'Diagnoses redacted failure logs and suggests a JSON patch. Never replays without consent.',
  },
  done: {
    id: 'done',
    code: 'END',
    title: '200 Completed',
    sub: 'Logged to MongoDB',
    badge: 'OK',
    latency: '10.4 s',
    role: 'accent',
    detail: 'Step-by-step inputs, outputs, and timings are stored in ExecutionLog for full auditability.',
  },
};

const HAPPY_SEQUENCE = ['trigger', 'guard', 'decision', 'step1', 'step2', 'step3', 'done'];
const FAULT_SEQUENCE = ['trigger', 'guard', 'decision', 'step1', 'step2', 'step3', 'retry', 'dlq'];

// Continuous motion paths aligned exactly to node ports
const HAPPY_MOTION_PATH =
  'M80,64 L168,64 L294,64 L382,64 L488,64 L555,64 L555,156 L555,216 L555,266 L555,326 L555,356';
const FAULT_MOTION_PATH =
  'M555,296 L488,296 L434,296 L276,296 L182,296';
const DROP_MOTION_PATH =
  'M382,106 L382,158';

export function HeroFlowPanel() {
  const [mode, setMode] = useState('happy'); // 'happy' | 'fault'
  const [activeIdx, setActiveIdx] = useState(0);
  const [selectedId, setSelectedId] = useState('trigger');
  const [hovered, setHovered] = useState(false);
  const [runCount, setRunCount] = useState(142);

  const sequence = mode === 'fault' ? FAULT_SEQUENCE : HAPPY_SEQUENCE;
  const activeId = sequence[activeIdx] || 'trigger';

  useEffect(() => {
    if (hovered) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => {
        const next = (prev + 1) % sequence.length;
        if (next === 0) setRunCount((c) => c + 1);
        return next;
      });
    }, 1050);
    return () => clearInterval(timer);
  }, [hovered, sequence.length]);

  const startMode = (nextMode) => {
    setMode(nextMode);
    setActiveIdx(0);
    setSelectedId(nextMode === 'fault' ? 'dlq' : 'trigger');
    setRunCount((c) => c + 1);
  };

  const selectNode = (id) => {
    setSelectedId(id);
    const idx = sequence.indexOf(id);
    if (idx !== -1) setActiveIdx(idx);
  };

  const isActive = (id) => activeId === id;
  const isPassed = (id) => {
    const idx = sequence.indexOf(id);
    return idx !== -1 && idx < activeIdx;
  };

  const nodeStroke = (id, defaultRole = 'neutral') => {
    if (isActive(id)) {
      return defaultRole === 'copper' ? 'var(--af-copper)' : 'var(--af-accent)';
    }
    if (selectedId === id) return 'var(--af-border-strong)';
    if (isPassed(id)) {
      return defaultRole === 'copper'
        ? 'color-mix(in srgb, var(--af-copper) 55%, var(--af-border))'
        : 'color-mix(in srgb, var(--af-accent) 45%, var(--af-border))';
    }
    return 'var(--af-border-strong)';
  };

  const nodeFill = (id) => {
    if (isActive(id)) return 'var(--af-elevated)';
    return 'var(--af-surface)';
  };

  const inspected = NODES[selectedId] || NODES[activeId] || NODES.trigger;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative w-full"
    >
      {/* Minimal Frameless Control Strip */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span
              className="af-pulse-ring absolute inline-flex h-full w-full rounded-full"
              style={{
                backgroundColor: mode === 'fault' ? 'var(--af-copper)' : 'var(--af-accent)',
              }}
            />
            <span
              className="relative inline-flex h-2 w-2 rounded-full"
              style={{
                backgroundColor: mode === 'fault' ? 'var(--af-copper)' : 'var(--af-accent)',
              }}
            />
          </span>
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.15em] text-af-muted">
            {mode === 'fault' ? 'Fault & Recovery Path' : 'Live Execution Flow'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => startMode('happy')}
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
              mode === 'happy'
                ? 'border-af-accent/70 bg-af-petroleum text-[#C8F169]'
                : 'border-af-border bg-af-surface/80 text-af-muted hover:text-af-text'
            }`}
          >
            <Play className="h-2.5 w-2.5" />
            Run Flow
          </button>
          <button
            type="button"
            onClick={() => startMode('fault')}
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
              mode === 'fault'
                ? 'border-af-copper bg-af-copper/15 text-af-copper'
                : 'border-af-border bg-af-surface/80 text-af-muted hover:text-af-text'
            }`}
          >
            <AlertTriangle className="h-2.5 w-2.5" />
            Test Fault
          </button>
        </div>
      </div>

      {/* Frameless Flowchart Directly on Hero Canvas */}
      <div className="relative">
        <svg
          viewBox="0 0 640 412"
          className="h-auto w-full select-none overflow-visible"
          role="img"
          aria-label="AutoFlow interactive execution flowchart showing Webhook trigger, Redis idempotency lock, HMAC decision diamond, Delay, Email, HTTP notification, retry backoff queue, and AI Failure Doctor"
        >
          <defs>
            <marker
              id="af-arrow"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--af-border-strong)" />
            </marker>
            <marker
              id="af-arrow-accent"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--af-accent)" />
            </marker>
            <marker
              id="af-arrow-copper"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--af-copper)" />
            </marker>
            <filter id="af-dot-glow" x="-120%" y="-120%" width="340%" height="340%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* ================= CONNECTORS (BASE + ANIMATED STREAM) ================= */}

          {/* Trigger -> Guard */}
          <line
            x1="142"
            y1="64"
            x2="165"
            y2="64"
            stroke="var(--af-border-strong)"
            strokeWidth="1.6"
            markerEnd="url(#af-arrow)"
          />
          <line
            x1="142"
            y1="64"
            x2="165"
            y2="64"
            stroke="var(--af-accent)"
            strokeWidth="1.4"
            className="af-flow-line"
            opacity="0.7"
          />

          {/* Guard -> Decision Diamond */}
          <line
            x1="294"
            y1="64"
            x2="318"
            y2="64"
            stroke="var(--af-border-strong)"
            strokeWidth="1.6"
            markerEnd="url(#af-arrow)"
          />
          <line
            x1="294"
            y1="64"
            x2="318"
            y2="64"
            stroke="var(--af-accent)"
            strokeWidth="1.4"
            className="af-flow-line"
            opacity="0.7"
          />

          {/* Decision -> Step 1 (PASS) */}
          <line
            x1="444"
            y1="64"
            x2="485"
            y2="64"
            stroke="var(--af-accent)"
            strokeWidth="1.6"
            strokeOpacity={mode === 'happy' ? '0.9' : '0.45'}
            markerEnd="url(#af-arrow-accent)"
          />
          <rect
            x="450"
            y="45"
            width="28"
            height="13"
            rx="3"
            fill="var(--af-bg)"
            stroke="var(--af-border)"
          />
          <text
            x="464"
            y="54.2"
            textAnchor="middle"
            fontFamily="'JetBrains Mono', monospace"
            fontSize="7"
            fontWeight="700"
            fill="var(--af-accent)"
          >
            PASS
          </text>

          {/* Decision -> Blocked (401 / DUP) */}
          <line
            x1="382"
            y1="106"
            x2="382"
            y2="155"
            stroke="var(--af-border-strong)"
            strokeWidth="1.4"
            strokeDasharray="4 4"
            markerEnd="url(#af-arrow)"
          />
          <rect
            x="352"
            y="124"
            width="60"
            height="14"
            rx="3"
            fill="var(--af-bg)"
            stroke="var(--af-border)"
          />
          <text
            x="382"
            y="133.5"
            textAnchor="middle"
            fontFamily="'JetBrains Mono', monospace"
            fontSize="7"
            fontWeight="600"
            fill="var(--af-muted)"
          >
            401 / DUP
          </text>

          {/* Step 1 -> Step 2 */}
          <line
            x1="555"
            y1="94"
            x2="555"
            y2="153"
            stroke="var(--af-border-strong)"
            strokeWidth="1.6"
            markerEnd="url(#af-arrow)"
          />
          <line
            x1="555"
            y1="94"
            x2="555"
            y2="153"
            stroke="var(--af-accent)"
            strokeWidth="1.5"
            className="af-flow-line"
            opacity="0.85"
          />

          {/* Step 2 -> Step 3 */}
          <line
            x1="555"
            y1="216"
            x2="555"
            y2="263"
            stroke="var(--af-border-strong)"
            strokeWidth="1.6"
            markerEnd="url(#af-arrow)"
          />
          <line
            x1="555"
            y1="216"
            x2="555"
            y2="263"
            stroke="var(--af-accent)"
            strokeWidth="1.5"
            className="af-flow-line"
            opacity="0.85"
          />

          {/* Step 3 -> Completed (200 OK) */}
          <line
            x1="555"
            y1="326"
            x2="555"
            y2="353"
            stroke={mode === 'happy' ? 'var(--af-accent)' : 'var(--af-border-strong)'}
            strokeWidth="1.6"
            strokeOpacity={mode === 'happy' ? '0.9' : '0.45'}
            markerEnd={mode === 'happy' ? 'url(#af-arrow-accent)' : 'url(#af-arrow)'}
          />
          <rect
            x="562"
            y="333"
            width="38"
            height="13"
            rx="3"
            fill="var(--af-bg)"
            stroke="var(--af-border)"
          />
          <text
            x="581"
            y="342"
            textAnchor="middle"
            fontFamily="'JetBrains Mono', monospace"
            fontSize="6.8"
            fontWeight="700"
            fill="var(--af-accent)"
          >
            200 OK
          </text>

          {/* Step 3 -> Retry Backoff (5xx ERR) */}
          <line
            x1="488"
            y1="296"
            x2="437"
            y2="296"
            stroke="var(--af-copper)"
            strokeWidth="1.5"
            strokeDasharray={mode === 'fault' ? 'none' : '4 4'}
            strokeOpacity={mode === 'fault' ? '1' : '0.6'}
            markerEnd="url(#af-arrow-copper)"
          />
          <rect
            x="445"
            y="277"
            width="32"
            height="13"
            rx="3"
            fill="var(--af-bg)"
            stroke="var(--af-border)"
          />
          <text
            x="461"
            y="286"
            textAnchor="middle"
            fontFamily="'JetBrains Mono', monospace"
            fontSize="7"
            fontWeight="700"
            fill="var(--af-copper)"
          >
            5xx
          </text>

          {/* Retry Self-Loop (3x Exponential Backoff) */}
          <path
            d="M326,266 C326,236 384,236 384,263"
            fill="none"
            stroke="var(--af-copper)"
            strokeWidth="1.3"
            strokeOpacity="0.65"
            className="af-flow-line-slow"
            markerEnd="url(#af-arrow-copper)"
          />
          <text
            x="355"
            y="233"
            textAnchor="middle"
            fontFamily="'JetBrains Mono', monospace"
            fontSize="7"
            fontWeight="600"
            fill="var(--af-copper)"
          >
            RETRY LOOP ×3
          </text>

          {/* Retry -> DLQ AI Doctor */}
          <line
            x1="276"
            y1="296"
            x2="185"
            y2="296"
            stroke="var(--af-copper)"
            strokeWidth="1.5"
            strokeDasharray={mode === 'fault' ? 'none' : '4 4'}
            strokeOpacity={mode === 'fault' ? '1' : '0.6'}
            markerEnd="url(#af-arrow-copper)"
          />
          <rect
            x="201"
            y="277"
            width="56"
            height="13"
            rx="3"
            fill="var(--af-bg)"
            stroke="var(--af-border)"
          />
          <text
            x="229"
            y="286"
            textAnchor="middle"
            fontFamily="'JetBrains Mono', monospace"
            fontSize="6.8"
            fontWeight="700"
            fill="var(--af-copper)"
          >
            EXHAUSTED
          </text>

          {/* Completed Manual Patch & Replay Return Loop (DLQ -> Retry Queue) */}
          <path
            d="M100,328 L100,350 L355,350 L355,329"
            fill="none"
            stroke="var(--af-border-strong)"
            strokeWidth="1.2"
            strokeDasharray="4 4"
            markerEnd="url(#af-arrow)"
          />
          <rect
            x="160"
            y="342"
            width="136"
            height="15"
            rx="7.5"
            fill="var(--af-bg)"
            stroke="var(--af-border)"
          />
          <text
            x="228"
            y="352"
            textAnchor="middle"
            fontFamily="'JetBrains Mono', monospace"
            fontSize="6.8"
            fontWeight="600"
            fill="var(--af-muted)"
          >
            MANUAL PATCH &amp; REPLAY
          </text>

          {/* ================= ANIMATED TRAVELING PACKETS ================= */}
          <circle r="3.6" fill="var(--af-accent)" filter="url(#af-dot-glow)">
            <animateMotion
              dur={mode === 'happy' ? '4.8s' : '6.8s'}
              repeatCount="indefinite"
              path={HAPPY_MOTION_PATH}
            />
          </circle>
          <circle r="3.2" fill="var(--af-copper)" filter="url(#af-dot-glow)" opacity={mode === 'fault' ? '1' : '0.7'}>
            <animateMotion
              dur={mode === 'fault' ? '2.4s' : '4.6s'}
              repeatCount="indefinite"
              path={FAULT_MOTION_PATH}
            />
          </circle>
          <circle r="2.2" fill="var(--af-muted)" opacity="0.65">
            <animateMotion dur="3.4s" repeatCount="indefinite" path={DROP_MOTION_PATH} />
          </circle>

          {/* ================= FLOWCHART NODES ================= */}

          {/* 1. START TERMINATOR: Webhook Trigger */}
          <g onClick={() => selectNode('trigger')} className="cursor-pointer">
            <rect
              x="24"
              y="38"
              width="118"
              height="52"
              rx="26"
              fill={nodeFill('trigger')}
              stroke={nodeStroke('trigger', 'accent')}
              strokeWidth={isActive('trigger') ? '2' : '1.2'}
            />
            <circle
              cx="42"
              cy="64"
              r="4"
              fill={isActive('trigger') ? 'var(--af-accent)' : 'var(--af-petroleum)'}
            />
            <text
              x="54"
              y="58"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7.5"
              fontWeight="600"
              fill="var(--af-dim)"
            >
              TRG · START
            </text>
            <text
              x="54"
              y="73"
              fontFamily="'Space Grotesk', sans-serif"
              fontSize="11.5"
              fontWeight="700"
              fill="var(--af-text)"
            >
              Webhook
            </text>
          </g>

          {/* 2. PROCESS: Redis NX Lock */}
          <g onClick={() => selectNode('guard')} className="cursor-pointer">
            <rect
              x="168"
              y="38"
              width="126"
              height="52"
              rx="8"
              fill={nodeFill('guard')}
              stroke={nodeStroke('guard')}
              strokeWidth={isActive('guard') ? '2' : '1.2'}
            />
            <text
              x="182"
              y="57"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7.5"
              fontWeight="600"
              fill="var(--af-dim)"
            >
              GUARD · 24H TTL
            </text>
            <text
              x="182"
              y="73"
              fontFamily="'Space Grotesk', sans-serif"
              fontSize="11.5"
              fontWeight="700"
              fill="var(--af-text)"
            >
              Redis NX Lock
            </text>
          </g>

          {/* 3. DECISION DIAMOND: HMAC & New? */}
          <g onClick={() => selectNode('decision')} className="cursor-pointer">
            <polygon
              points="382,22 444,64 382,106 320,64"
              fill={isActive('decision') ? 'var(--af-petroleum)' : nodeFill('decision')}
              stroke={nodeStroke('decision', 'accent')}
              strokeWidth={isActive('decision') ? '2' : '1.3'}
              strokeLinejoin="round"
            />
            <text
              x="382"
              y="59"
              textAnchor="middle"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7.2"
              fontWeight="600"
              fill={isActive('decision') ? '#C8F169' : 'var(--af-dim)'}
            >
              HMAC + NEW?
            </text>
            <text
              x="382"
              y="73"
              textAnchor="middle"
              fontFamily="'Space Grotesk', sans-serif"
              fontSize="10.5"
              fontWeight="700"
              fill={isActive('decision') ? '#EAE8DE' : 'var(--af-text)'}
            >
              Verify Gate
            </text>
          </g>

          {/* 4. DROP TERMINATOR: 401 / Dedup */}
          <g onClick={() => selectNode('blocked')} className="cursor-pointer">
            <rect
              x="319"
              y="158"
              width="126"
              height="46"
              rx="23"
              fill={nodeFill('blocked')}
              stroke={nodeStroke('blocked', 'copper')}
              strokeWidth={isActive('blocked') ? '2' : '1.1'}
              strokeDasharray={isActive('blocked') ? 'none' : '3 2'}
            />
            <text
              x="382"
              y="177"
              textAnchor="middle"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7.2"
              fontWeight="600"
              fill="var(--af-dim)"
            >
              REJECT / SKIP
            </text>
            <text
              x="382"
              y="192"
              textAnchor="middle"
              fontFamily="'Space Grotesk', sans-serif"
              fontSize="10.8"
              fontWeight="700"
              fill="var(--af-muted)"
            >
              401 · Safe Drop
            </text>
          </g>

          {/* 5. STEP 01: Delay */}
          <g onClick={() => selectNode('step1')} className="cursor-pointer">
            <rect
              x="488"
              y="38"
              width="134"
              height="56"
              rx="8"
              fill={nodeFill('step1')}
              stroke={nodeStroke('step1')}
              strokeWidth={isActive('step1') ? '2' : '1.2'}
            />
            {isActive('step1') && (
              <rect x="488" y="38" width="4" height="56" rx="2" fill="var(--af-accent)" />
            )}
            <text
              x="502"
              y="57"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7.5"
              fontWeight="600"
              fill="var(--af-dim)"
            >
              STEP 01 · 10.0s
            </text>
            <text
              x="502"
              y="74"
              fontFamily="'Space Grotesk', sans-serif"
              fontSize="12"
              fontWeight="700"
              fill="var(--af-text)"
            >
              Delay Timer
            </text>
          </g>

          {/* 6. STEP 02: Send Email */}
          <g onClick={() => selectNode('step2')} className="cursor-pointer">
            <rect
              x="488"
              y="156"
              width="134"
              height="60"
              rx="8"
              fill={nodeFill('step2')}
              stroke={nodeStroke('step2')}
              strokeWidth={isActive('step2') ? '2' : '1.2'}
            />
            {isActive('step2') && (
              <rect x="488" y="156" width="4" height="60" rx="2" fill="var(--af-accent)" />
            )}
            <text
              x="502"
              y="176"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7.5"
              fontWeight="600"
              fill="var(--af-dim)"
            >
              STEP 02 · RESEND
            </text>
            <text
              x="502"
              y="194"
              fontFamily="'Space Grotesk', sans-serif"
              fontSize="12"
              fontWeight="700"
              fill="var(--af-text)"
            >
              Send Email
            </text>
            <text
              x="502"
              y="206"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7"
              fill="var(--af-dim)"
            >
              {'{{payload.email}}'}
            </text>
          </g>

          {/* 7. STEP 03: Notify Team API */}
          <g onClick={() => selectNode('step3')} className="cursor-pointer">
            <rect
              x="488"
              y="266"
              width="134"
              height="60"
              rx="8"
              fill={nodeFill('step3')}
              stroke={nodeStroke('step3', mode === 'fault' ? 'copper' : 'accent')}
              strokeWidth={isActive('step3') ? '2' : '1.2'}
            />
            {isActive('step3') && (
              <rect
                x="488"
                y="266"
                width="4"
                height="60"
                rx="2"
                fill={mode === 'fault' ? 'var(--af-copper)' : 'var(--af-accent)'}
              />
            )}
            <text
              x="502"
              y="286"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7.5"
              fontWeight="600"
              fill="var(--af-dim)"
            >
              STEP 03 · HTTP
            </text>
            <text
              x="502"
              y="304"
              fontFamily="'Space Grotesk', sans-serif"
              fontSize="12"
              fontWeight="700"
              fill="var(--af-text)"
            >
              Notify Team
            </text>
            <text
              x="502"
              y="316"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7"
              fill="var(--af-dim)"
            >
              SSRF Guard Active
            </text>
          </g>

          {/* 8. END TERMINATOR: Completed */}
          <g onClick={() => selectNode('done')} className="cursor-pointer">
            <rect
              x="492"
              y="356"
              width="126"
              height="32"
              rx="16"
              fill={isActive('done') ? 'var(--af-petroleum)' : nodeFill('done')}
              stroke={nodeStroke('done', 'accent')}
              strokeWidth={isActive('done') ? '2' : '1.2'}
            />
            <text
              x="555"
              y="375.5"
              textAnchor="middle"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="9"
              fontWeight="700"
              fill={isActive('done') ? '#C8F169' : 'var(--af-text)'}
            >
              ● Completed
            </text>
          </g>

          {/* 9. RETRY QUEUE */}
          <g onClick={() => selectNode('retry')} className="cursor-pointer">
            <rect
              x="276"
              y="266"
              width="158"
              height="60"
              rx="8"
              fill={nodeFill('retry')}
              stroke={nodeStroke('retry', 'copper')}
              strokeWidth={isActive('retry') ? '2' : '1.2'}
            />
            {isActive('retry') && (
              <rect x="276" y="266" width="4" height="60" rx="2" fill="var(--af-copper)" />
            )}
            <text
              x="290"
              y="286"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7.5"
              fontWeight="600"
              fill="var(--af-copper)"
            >
              BULLMQ · BACKOFF
            </text>
            <text
              x="290"
              y="303"
              fontFamily="'Space Grotesk', sans-serif"
              fontSize="12"
              fontWeight="700"
              fill="var(--af-text)"
            >
              Retry Queue
            </text>
            <text
              x="290"
              y="316"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7.2"
              fill="var(--af-dim)"
            >
              5s → 10s → 20s
            </text>
          </g>

          {/* 10. DLQ AI DOCTOR */}
          <g onClick={() => selectNode('dlq')} className="cursor-pointer">
            <rect
              x="18"
              y="264"
              width="164"
              height="64"
              rx="10"
              fill={isActive('dlq') ? 'var(--af-petroleum)' : nodeFill('dlq')}
              stroke={nodeStroke('dlq', 'copper')}
              strokeWidth={isActive('dlq') ? '2' : '1.3'}
            />
            <text
              x="32"
              y="285"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7.5"
              fontWeight="600"
              fill="var(--af-copper)"
            >
              DLQ · GEMINI AI
            </text>
            <text
              x="32"
              y="303"
              fontFamily="'Space Grotesk', sans-serif"
              fontSize="12"
              fontWeight="700"
              fill={isActive('dlq') ? '#EAE8DE' : 'var(--af-text)'}
            >
              AI Failure Doctor
            </text>
            <text
              x="32"
              y="317"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7"
              fill={isActive('dlq') ? '#98A0A5' : 'var(--af-dim)'}
            >
              Redacted Diagnose + Patch
            </text>
          </g>

          {/* Flowchart Legend (Bottom Left open area) */}
          <g transform="translate(20, 372)">
            <circle cx="6" cy="11" r="3.5" fill="var(--af-accent)" />
            <text
              x="15"
              y="14"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7.5"
              fill="var(--af-muted)"
            >
              Happy Path
            </text>

            <circle cx="94" cy="11" r="3.5" fill="var(--af-copper)" />
            <text
              x="103"
              y="14"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7.5"
              fill="var(--af-muted)"
            >
              Fault / DLQ
            </text>

            <polygon
              points="186,6 194,11 186,16 178,11"
              fill="none"
              stroke="var(--af-border-strong)"
              strokeWidth="1.2"
            />
            <text
              x="199"
              y="14"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7.5"
              fill="var(--af-muted)"
            >
              Decision Gate
            </text>

            <text
              x="0"
              y="31"
              fontFamily="'JetBrains Mono', monospace"
              fontSize="7.2"
              fill="var(--af-dim)"
            >
              Click any node to inspect • Hover pauses stream
            </text>
          </g>
        </svg>
      </div>

      {/* Minimal Frameless Inspector Line */}
      <div className="mt-3 border-t border-af-border px-1 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`font-mono text-[9.5px] font-semibold uppercase tracking-widest ${
                inspected.role === 'copper' ? 'text-af-copper' : 'text-af-accent'
              }`}
            >
              {inspected.code} • {inspected.title}
            </span>
            <span className="rounded border border-af-border bg-af-surface/80 px-1.5 py-0.5 font-mono text-[8.5px] text-af-dim">
              {inspected.badge}
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono text-[9.5px] text-af-muted">
            <span className="inline-flex items-center gap-1">
              {inspected.role === 'copper' ? (
                <RotateCcw className="h-3 w-3 text-af-copper" />
              ) : (
                <ShieldCheck className="h-3 w-3 text-af-accent" />
              )}
              {inspected.latency}
            </span>
            <span className="hidden text-af-dim sm:inline">RUN #{runCount}</span>
          </div>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-af-muted">{inspected.detail}</p>
      </div>
    </div>
  );
}
