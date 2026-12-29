import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Check,
  Cloud,
  Code2,
  Copy,
  KeyRound,
  Rocket,
  ShieldCheck,
  Sparkles,
  Webhook,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient, getWebhookUrl } from '../api/client';
import { Navbar } from '../components/Navbar';

function CopyButton({ text, label = 'Copy' }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition hover:border-zinc-900 hover:text-zinc-950"
    >
      {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
      {copied ? 'Copied' : label}
    </button>
  );
}

function CodeBlock({ title, code }) {
  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-950">
      <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2">
        <span className="font-mono text-[11px] text-zinc-400">{title}</span>
        <CopyButton text={code} />
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-zinc-100">
        {code}
      </pre>
    </div>
  );
}

export function Docs() {
  const [workflows, setWorkflows] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [lang, setLang] = useState('node');
  const [showSecret, setShowSecret] = useState(false);

  useEffect(() => {
    apiClient
      .get('/workflows')
      .then((res) => {
        const hooks = (res.data.workflows || []).filter((w) => w.trigger?.type === 'WEBHOOK');
        setWorkflows(hooks);
        if (hooks.length > 0) setSelectedId(hooks[0]._id);
      })
      .catch(() => {});
  }, []);

  const selectedWorkflow = useMemo(
    () => workflows.find((w) => w._id === selectedId) || null,
    [workflows, selectedId]
  );

  const webhookUrl = selectedWorkflow
    ? getWebhookUrl(selectedWorkflow._id)
    : 'https://YOUR-BACKEND.onrender.com/api/hooks/YOUR_WORKFLOW_ID';

  const secretDisplay = selectedWorkflow?.webhookSecret || 'whsec_YOUR_SIGNING_SECRET';

  const samplePayloadObj = useMemo(() => {
    const obj = { event: 'user.signup', name: 'Alex', email: 'alex@example.com' };
    const extraFields = selectedWorkflow?.setupNotes?.requiredFields || [];
    for (const f of extraFields) {
      if (!Object.prototype.hasOwnProperty.call(obj, f)) {
        obj[f] = `sample_${f}`;
      }
    }
    return obj;
  }, [selectedWorkflow]);

  const samplePayloadJson = JSON.stringify(samplePayloadObj, null, 2);

  const nodeSnippet = `import crypto from "crypto";

// Call this from your website's SERVER (Node.js / Next.js API route / Express)
// NEVER put AUTOFLOW_WEBHOOK_SECRET in frontend browser code.
export async function sendToAutoFlow(payload, eventId) {
  const url = "${webhookUrl}";
  const secret = process.env.AUTOFLOW_WEBHOOK_SECRET; // ${selectedWorkflow ? secretDisplay.slice(0, 12) + '...' : 'whsec_...'}

  const body = JSON.stringify(payload);
  const signature = crypto
    .createHmac("sha256", secret)
    .update(body)
    .digest("hex");

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Webhook-Signature": signature,
      "Idempotency-Key": eventId, // prevents duplicate runs on retries
    },
    body,
  });

  return res.json(); // 202 { executionId, status: "QUEUED" }
}

// Example call:
await sendToAutoFlow(
${samplePayloadJson.split('\n').map((l) => '  ' + l).join('\n')},
  "evt_" + Date.now()
);`;

  const pythonSnippet = `import hmac, hashlib, json, os, requests

url = "${webhookUrl}"
secret = os.environ["AUTOFLOW_WEBHOOK_SECRET"]  # whsec_...
payload = ${JSON.stringify(samplePayloadObj, null, 2).replace(/: true/g, ': True').replace(/: false/g, ': False')}

body = json.dumps(payload, separators=(",", ":"))
signature = hmac.new(secret.encode(), body.encode(), hashlib.sha256).hexdigest()

resp = requests.post(
    url,
    data=body,
    headers={
        "Content-Type": "application/json",
        "X-Webhook-Signature": signature,
        "Idempotency-Key": "evt_unique_123",
    },
)
print(resp.status_code, resp.json())`;

  const curlSnippet = `# Replace <SIGNATURE> with HMAC-SHA256 hex digest of the exact JSON body
BODY='${JSON.stringify(samplePayloadObj)}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "YOUR_WHSEC_SECRET" | awk '{print $2}')

curl -X POST "${webhookUrl}" \\
  -H "Content-Type: application/json" \\
  -H "X-Webhook-Signature: $SIG" \\
  -H "Idempotency-Key: evt_test_001" \\
  -d "$BODY"`;

  const envSnippet = `# Backend (Render Web Service — Free Tier)
NODE_ENV=production
PORT=5000
RUN_WORKER=true
MONGODB_URI=mongodb+srv://<user>:<pass>@cluster.mongodb.net/autoflow
REDIS_URL=rediss://default:<token>@<host>.upstash.io:6379
JWT_SECRET=<auto-generated-strong-secret>
CLIENT_URL=https://<your-app>.vercel.app
GEMINI_API_KEY=<from Google AI Studio>
GEMINI_MODEL=gemini-flash-lite-latest
RESEND_API_KEY=<from resend.com for live emails>
EMAIL_FROM=AutoFlow <onboarding@resend.dev>

# Frontend (Vercel — Hobby Free Tier)
VITE_API_BASE_URL=https://<your-backend>.onrender.com/api`;

  return (
    <div className="min-h-screen bg-[#fafafa]">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        {/* Hero */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-[11px] font-semibold text-zinc-600">
              <BookOpen className="h-3.5 w-3.5" />
              Simplified Setup Guide
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-zinc-950">
              Connect Any Website & Deploy Free
            </h1>
            <p className="mt-1.5 text-sm text-zinc-500">
              Pick one of your workflows below to get a ready-to-paste integration snippet, plus
              every env var needed to go live at $0/month.
            </p>
          </div>
          <Link
            to="/workflows/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
          >
            <Sparkles className="h-3.5 w-3.5" />
            New Workflow
          </Link>
        </div>

        {/* Interactive Workflow Selector */}
        <section className="mb-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-950 text-white">
                <Webhook className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-zinc-950">1. Choose Your Workflow</h2>
                <p className="text-xs text-zinc-500">
                  Snippets below auto-fill with this workflow&apos;s URL and required fields.
                </p>
              </div>
            </div>

            {workflows.length > 0 && (
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-900 focus:border-zinc-900 focus:outline-none"
              >
                {workflows.map((wf) => (
                  <option key={wf._id} value={wf._id}>
                    {wf.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                  Webhook Endpoint (POST)
                </span>
                <CopyButton text={webhookUrl} />
              </div>
              <p className="break-all font-mono text-xs text-zinc-900">{webhookUrl}</p>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                  <KeyRound className="h-3 w-3" />
                  Signing Secret (keep server-side)
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowSecret((s) => !s)}
                    className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-600 hover:text-zinc-950"
                  >
                    {showSecret ? 'Hide' : 'Show'}
                  </button>
                  <CopyButton text={secretDisplay} />
                </div>
              </div>
              <p className="break-all font-mono text-xs text-zinc-900">
                {showSecret ? secretDisplay : `${secretDisplay.slice(0, 12)}••••••••••••••••••••`}
              </p>
            </div>
          </div>

          {selectedWorkflow?.setupNotes?.summary && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
              <span className="font-semibold">What you still need to enter: </span>
              {selectedWorkflow.setupNotes.summary}
            </div>
          )}
        </section>

        {/* Step 2: Code Snippets */}
        <section className="mb-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-700 border border-blue-200">
                <Code2 className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-zinc-950">2. Paste Into Your Website Backend</h2>
                <p className="text-xs text-zinc-500">
                  Sign the exact JSON string with HMAC-SHA256 in{' '}
                  <code className="font-mono text-zinc-800">X-Webhook-Signature</code>.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-zinc-100 p-1">
              {[
                { id: 'node', label: 'Node.js / Next.js' },
                { id: 'python', label: 'Python' },
                { id: 'curl', label: 'cURL' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLang(t.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    lang === t.id
                      ? 'bg-zinc-950 text-white shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {lang === 'node' && <CodeBlock title="autoflow.js (server-side)" code={nodeSnippet} />}
          {lang === 'python' && <CodeBlock title="autoflow.py (server-side)" code={pythonSnippet} />}
          {lang === 'curl' && <CodeBlock title="terminal" code={curlSnippet} />}

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs">
              <p className="font-semibold text-zinc-900">Template Variables</p>
              <p className="mt-1 text-zinc-500">
                Use <code className="font-mono text-zinc-800">{'{{trigger.payload.email}}'}</code> or
                any nested key in Email / HTTP Request steps.
              </p>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs">
              <p className="font-semibold text-zinc-900">Idempotency Safety</p>
              <p className="mt-1 text-zinc-500">
                Send a unique <code className="font-mono text-zinc-800">Idempotency-Key</code> so
                retrying the same event never runs twice (24h lock).
              </p>
            </div>
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs">
              <p className="font-semibold text-zinc-900">Third-Party Apps</p>
              <p className="mt-1 text-zinc-500">
                For Stripe / GitHub / Shopify, receive their webhook on your server first, then
                forward the JSON to AutoFlow with the snippet above.
              </p>
            </div>
          </div>
        </section>

        {/* Step 3: Free Production Deployment */}
        <section className="mb-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Rocket className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-950">3. Deploy 100% Free ($0/month)</h2>
              <p className="text-xs text-zinc-500">
                No Docker needed in the cloud — Render runs <code className="font-mono">npm start</code>{' '}
                straight from GitHub using the included <code className="font-mono">render.yaml</code> &amp;{' '}
                <code className="font-mono">vercel.json</code>.
              </p>
            </div>
          </div>

          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { step: '1. Database', name: 'MongoDB Atlas (M0)', desc: 'Free 512MB DB → copy MONGODB_URI' },
              { step: '2. Redis Queue', name: 'Upstash Redis', desc: 'Free Redis → copy REDIS_URL (rediss://)' },
              { step: '3. Backend + Worker', name: 'Render Web Service', desc: 'Root: backend/ • Start: npm start' },
              { step: '4. Frontend SPA', name: 'Vercel Hobby', desc: 'Root: frontend/ • Build: npm run build' },
            ].map((item) => (
              <div key={item.step} className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                  {item.step}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs font-bold text-zinc-950">
                  <Cloud className="h-3.5 w-3.5 text-zinc-500" />
                  {item.name}
                </p>
                <p className="mt-1 text-[11px] text-zinc-500">{item.desc}</p>
              </div>
            ))}
          </div>

          <CodeBlock title="Production Environment Variables" code={envSnippet} />

          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs text-zinc-600">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <div>
              <span className="font-semibold text-zinc-900">Production Checklist:</span> Make sure{' '}
              <code className="font-mono">JWT_SECRET</code> is a strong random string,{' '}
              <code className="font-mono">ALLOW_PRIVATE_URLS=false</code> stays enabled (SSRF
              protection), and add <code className="font-mono">RESEND_API_KEY</code> on Render
              because Render blocks outbound SMTP ports.
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
