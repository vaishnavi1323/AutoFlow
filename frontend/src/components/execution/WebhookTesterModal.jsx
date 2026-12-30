import { useEffect, useState } from 'react';
import axios from 'axios';
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getWebhookUrl } from '../../api/client';
import { computeHmacSha256Hex, generateIdempotencyKey } from '../../utils/hmac';

const DEFAULT_PAYLOAD = JSON.stringify(
  { event: 'user.signup', name: 'Ada Lovelace', email: 'ada@example.com', plan: 'pro' },
  null,
  2
);

export function WebhookTesterModal({ workflow, isOpen, onClose, onSent }) {
  const [payload, setPayload] = useState(DEFAULT_PAYLOAD);
  const [customHeadersText, setCustomHeadersText] = useState('{}');
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [sendInvalidSignature, setSendInvalidSignature] = useState(false);
  const [sending, setSending] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [response, setResponse] = useState(null);
  const [computedSig, setComputedSig] = useState('');

  useEffect(() => {
    if (isOpen) {
      setResponse(null);
      setComputedSig('');
    }
  }, [isOpen, workflow?._id]);

  if (!isOpen || !workflow) return null;

  const webhookUrl = getWebhookUrl(workflow._id);

  const handleCopyUrl = async () => {
    await navigator.clipboard.writeText(webhookUrl);
    setCopiedUrl(true);
    toast.success('Webhook URL copied');
    setTimeout(() => setCopiedUrl(false), 1500);
  };

  const handleSend = async () => {
    setResponse(null);
    let extraHeaders = {};
    try {
      JSON.parse(payload);
    } catch {
      toast.error('Payload must be valid JSON');
      return;
    }
    try {
      const parsed = JSON.parse(customHeadersText || '{}');
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        extraHeaders = parsed;
      }
    } catch {
      toast.error('Custom headers must be a valid JSON object');
      return;
    }

    setSending(true);
    try {
      const signature = sendInvalidSignature
        ? '0'.repeat(64)
        : await computeHmacSha256Hex(payload, workflow.webhookSecret);
      setComputedSig(signature);

      const headers = {
        ...extraHeaders,
        'Content-Type': 'application/json',
        'X-Webhook-Signature': signature,
      };
      if (idempotencyKey.trim()) headers['Idempotency-Key'] = idempotencyKey.trim();

      const started = performance.now();
      const res = await axios.post(webhookUrl, payload, {
        headers,
        validateStatus: () => true,
        transformRequest: [(data) => data],
      });
      const elapsed = Math.round(performance.now() - started);

      setResponse({ status: res.status, elapsed, data: res.data });
      if (res.status === 202) {
        toast.success('Webhook accepted & queued (202)');
        onSent?.(res.data);
      } else if (res.status === 200 && res.data?.duplicate) {
        toast('Duplicate ignored via Idempotency-Key (200)', { icon: 'ℹ️' });
      } else if (res.status === 401) {
        toast.error('Rejected (401) — invalid HMAC signature');
      } else if (res.status === 403) {
        toast.error('Rejected (403) — workflow is disabled');
      }
    } catch (err) {
      setResponse({ status: 0, elapsed: 0, data: { error: err.message } });
      toast.error('Network error sending webhook');
    } finally {
      setSending(false);
    }
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div onClick={(e) => e.stopPropagation()} className="af-panel w-full max-w-2xl overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-af-border bg-af-elevated px-5 py-4">
          <div>
            <h2 className="font-display text-base font-bold text-af-text">Webhook Tester</h2>
            <p className="text-xs text-af-muted">
              Signs exact raw bytes in-browser with SubtleCrypto HMAC-SHA256.
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-af-dim hover:bg-af-bg hover:text-af-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-4 overflow-y-auto p-5">
          <div>
            <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-af-dim">POST Endpoint</label>
            <div className="flex items-center gap-2">
              <input readOnly value={webhookUrl} className="af-input flex-1 rounded-lg px-3 py-2 font-mono text-xs" />
              <button onClick={handleCopyUrl} className="af-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs">
                {copiedUrl ? <Check className="h-3.5 w-3.5 text-af-accent" /> : <Copy className="h-3.5 w-3.5" />}
                Copy
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-af-dim">JSON Payload (max 256kb)</label>
              <textarea
                value={payload}
                onChange={(e) => setPayload(e.target.value)}
                rows={7}
                spellCheck={false}
                className="af-input w-full rounded-lg p-3 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-af-dim">Custom Headers (JSON)</label>
              <textarea
                value={customHeadersText}
                onChange={(e) => setCustomHeadersText(e.target.value)}
                rows={7}
                spellCheck={false}
                className="af-input w-full rounded-lg p-3 font-mono text-xs"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-af-dim">
                <KeyRound className="h-3 w-3" /> Idempotency-Key
              </label>
              <div className="flex gap-2">
                <input
                  value={idempotencyKey}
                  onChange={(e) => setIdempotencyKey(e.target.value)}
                  placeholder="evt_unique_123"
                  className="af-input flex-1 rounded-lg px-3 py-2 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setIdempotencyKey(generateIdempotencyKey())}
                  title="Generate key"
                  className="af-btn-secondary rounded-lg p-2"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-end">
              <label className="flex w-full cursor-pointer items-center gap-2 rounded-lg border border-af-border bg-af-bg px-3 py-2 text-xs text-af-muted hover:border-af-border-strong">
                <input
                  type="checkbox"
                  checked={sendInvalidSignature}
                  onChange={(e) => setSendInvalidSignature(e.target.checked)}
                  className="rounded border-af-border accent-[#B87352]"
                />
                {sendInvalidSignature ? <ShieldAlert className="h-4 w-4 text-red-500" /> : <ShieldCheck className="h-4 w-4 text-af-accent" />}
                <span>Send invalid signature (test 401)</span>
              </label>
            </div>
          </div>

          {computedSig && (
            <div className="rounded-lg border border-af-border bg-af-bg px-3 py-2">
              <p className="font-mono text-[10px] text-af-dim">X-Webhook-Signature</p>
              <p className="mt-0.5 break-all font-mono text-[11px] text-af-accent">{computedSig}</p>
            </div>
          )}

          {response && (
            <div className="rounded-xl border border-af-border bg-af-bg p-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-af-text">Response</span>
                <span className="flex items-center gap-2">
                  <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${response.status >= 200 && response.status < 300 ? 'bg-emerald-500/15 text-emerald-500' : 'bg-red-500/15 text-red-500'}`}>
                    HTTP {response.status}
                  </span>
                  <span className="font-mono text-[11px] text-af-dim">{response.elapsed} ms</span>
                </span>
              </div>
              <pre className="max-h-40 overflow-auto rounded-lg border border-af-border bg-af-surface p-2.5 font-mono text-[11px] text-af-text">
                {JSON.stringify(response.data, null, 2)}
              </pre>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-af-border bg-af-elevated px-5 py-3">
          <button onClick={onClose} className="af-btn-secondary rounded-lg px-4 py-2 text-xs font-medium">
            Close
          </button>
          <button onClick={handleSend} disabled={sending} className="af-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs disabled:opacity-60">
            {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            Send Test Webhook
          </button>
        </div>
      </div>
    </div>
  );
}
