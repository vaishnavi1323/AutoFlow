import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Check, Cloud, Code2, Copy, KeyRound, Rocket, ShieldCheck, Sparkles, Webhook } from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient, getWebhookUrl } from '../api/client';
import { AppShell } from '../components/layout/AppShell';

function CopyButton({ text, label = 'Copy' }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        toast.success('Copied');
        setTimeout(() => setCopied(false), 1500);
      }}
      className="af-btn-secondary inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[10px]"
    >
      {copied ? <Check className="h-3 w-3 text-af-accent" /> : <Copy className="h-3 w-3" />}
      {copied ? 'Copied' : label}
    </button>
  );
}

function CodeBlock({ title, code }) {
  return (
    <div className="overflow-hidden rounded-xl border border-af-border bg-[#101114] text-[#EAE8DE]">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <span className="font-mono text-[11px] text-[#A9B0B4]">{title}</span>
        <CopyButton text={code} />
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-[#EAE8DE]">{code}</pre>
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

  const selectedWorkflow = useMemo(() => workflows.find((w) => w._id === selectedId) || null, [workflows, selectedId]);
  const webhookUrl = selectedWorkflow ? getWebhookUrl(selectedWorkflow._id) : 'https://YOUR-BACKEND/api/hooks/YOUR_WORKFLOW_ID';
  const secretDisplay = selectedWorkflow?.webhookSecret || 'whsec_YOUR_SIGNING_SECRET';

  const samplePayloadObj = useMemo(() => {
    const obj = { event: 'user.signup', name: 'Alex', email: 'alex@example.com' };
    for (const f of selectedWorkflow?.setupNotes?.requiredFields || []) {
      if (!Object.prototype.hasOwnProperty.call(obj, f)) obj[f] = `sample_${f}`;
    }
    return obj;
  }, [selectedWorkflow]);

  const nodeSnippet = `import crypto from "crypto";

export async function sendToAutoFlow(payload, eventId) {
  const url = "${webhookUrl}";
  const secret = process.env.AUTOFLOW_WEBHOOK_SECRET;
  const body = JSON.stringify(payload);
  const signature = crypto.createHmac("sha256", secret).update(body).digest("hex");

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Webhook-Signature": signature,
      "Idempotency-Key": eventId,
    },
    body,
  });
  return res.json(); // 202 { executionId, status: "QUEUED" }
}`;

  const pythonSnippet = `import hmac, hashlib, json, os, requests

url = "${webhookUrl}"
secret = os.environ["AUTOFLOW_WEBHOOK_SECRET"]
payload = ${JSON.stringify(samplePayloadObj, null, 2)}
body = json.dumps(payload, separators=(",", ":"))
signature = hmac.new(secret.encode(), body.encode(), hashlib.sha256).hexdigest()

resp = requests.post(url, data=body, headers={
    "Content-Type": "application/json",
    "X-Webhook-Signature": signature,
    "Idempotency-Key": "evt_unique_123",
})
print(resp.status_code, resp.json())`;

  const curlSnippet = `BODY='${JSON.stringify(samplePayloadObj)}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "YOUR_WHSEC_SECRET" | awk '{print $2}')

curl -X POST "${webhookUrl}" \\
  -H "Content-Type: application/json" \\
  -H "X-Webhook-Signature: $SIG" \\
  -H "Idempotency-Key: evt_test_001" \\
  -d "$BODY"`;

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-af-copper">
              <BookOpen className="h-3.5 w-3.5" /> Integration Guide
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-af-text">Connect Any Website</h1>
          </div>
          <Link to="/workflows/builder" className="af-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs">
            <Sparkles className="h-3.5 w-3.5" /> New Workflow
          </Link>
        </div>

        <section className="af-panel space-y-4 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Webhook className="h-4 w-4 text-af-accent" />
              <h2 className="font-display text-base font-semibold text-af-text">1. Select Workflow</h2>
            </div>
            {workflows.length > 0 && (
              <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="af-input rounded-lg px-3 py-1.5 text-xs">
                {workflows.map((wf) => <option key={wf._id} value={wf._id}>{wf.name}</option>)}
              </select>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-af-border bg-af-bg p-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase text-af-dim">POST Endpoint</span>
                <CopyButton text={webhookUrl} />
              </div>
              <p className="break-all font-mono text-xs text-af-accent">{webhookUrl}</p>
            </div>
            <div className="rounded-lg border border-af-border bg-af-bg p-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1 font-mono text-[10px] uppercase text-af-dim">
                  <KeyRound className="h-3 w-3" /> Signing Secret
                </span>
                <div className="flex gap-1">
                  <button type="button" onClick={() => setShowSecret((s) => !s)} className="af-btn-secondary rounded px-2 py-1 font-mono text-[10px]">
                    {showSecret ? 'Hide' : 'Show'}
                  </button>
                  <CopyButton text={secretDisplay} />
                </div>
              </div>
              <p className="break-all font-mono text-xs text-af-text">
                {showSecret ? secretDisplay : `${secretDisplay.slice(0, 12)}••••••••••••••••`}
              </p>
            </div>
          </div>
        </section>

        <section className="af-panel space-y-4 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-af-accent" />
              <h2 className="font-display text-base font-semibold text-af-text">2. Server-Side Snippet</h2>
            </div>
            <div className="flex gap-1 rounded-lg border border-af-border bg-af-bg p-1">
              {[{ id: 'node', label: 'Node.js' }, { id: 'python', label: 'Python' }, { id: 'curl', label: 'cURL' }].map((t) => (
                <button key={t.id} onClick={() => setLang(t.id)} className={`rounded px-3 py-1 font-mono text-[10px] font-semibold ${lang === t.id ? 'bg-af-petroleum text-[#C8F169]' : 'text-af-dim hover:text-af-text'}`}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          {lang === 'node' && <CodeBlock title="autoflow.js" code={nodeSnippet} />}
          {lang === 'python' && <CodeBlock title="autoflow.py" code={pythonSnippet} />}
          {lang === 'curl' && <CodeBlock title="terminal" code={curlSnippet} />}
        </section>

        <section className="af-panel space-y-4 rounded-xl p-6">
          <div className="flex items-center gap-2">
            <Rocket className="h-4 w-4 text-af-copper" />
            <h2 className="font-display text-base font-semibold text-af-text">3. Free Cloud Deployment ($0/month)</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { step: '01', name: 'MongoDB Atlas M0', desc: 'MONGODB_URI (0.0.0.0/0)' },
              { step: '02', name: 'Upstash Redis', desc: 'REDIS_URL (rediss://)' },
              { step: '03', name: 'Render / Railway', desc: 'backend/ • npm start' },
              { step: '04', name: 'Vercel Hobby', desc: 'frontend/ • npm run build' },
            ].map((item) => (
              <div key={item.step} className="rounded-lg border border-af-border bg-af-bg p-3.5">
                <span className="font-mono text-[10px] text-af-copper">{item.step}</span>
                <p className="mt-1 flex items-center gap-1.5 font-display text-xs font-bold text-af-text">
                  <Cloud className="h-3.5 w-3.5 text-af-accent" /> {item.name}
                </p>
                <p className="mt-1 font-mono text-[10px] text-af-dim">{item.desc}</p>
              </div>
            ))}
          </div>
          <div className="flex items-start gap-2 rounded-lg border border-af-border bg-af-bg p-3 text-xs text-af-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-af-accent" />
            Keep <code className="font-mono text-af-text">ALLOW_PRIVATE_URLS=false</code> and generate a unique <code className="font-mono text-af-text">JWT_SECRET</code> in production.
          </div>
        </section>
      </div>
    </AppShell>
  );
}
