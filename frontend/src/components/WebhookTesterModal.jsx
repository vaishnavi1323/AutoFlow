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
import { getWebhookUrl } from '../api/client';
import { computeHmacSha256Hex, generateIdempotencyKey } from '../utils/hmac';

const DEFAULT_PAYLOAD = JSON.stringify(
  {
    event: 'user.signup',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    plan: 'pro',
  },
  null,
  2
);

export function WebhookTesterModal({ workflow, isOpen, onClose, onSent }) {
  const [payload, setPayload] = useState(DEFAULT_PAYLOAD);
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
    let compactBody = payload;
    try {
      // Verify JSON syntax while sending exact string that we sign
      JSON.parse(payload);
    } catch {
      toast.error('Payload must be valid JSON');
      return;
    }

    setSending(true);
    try {
      const signature = sendInvalidSignature
        ? '0'.repeat(64)
        : await computeHmacSha256Hex(compactBody, workflow.webhookSecret);

      setComputedSig(signature);

      const headers = {
        'Content-Type': 'application/json',
        'X-Webhook-Signature': signature,
      };
      if (idempotencyKey.trim()) {
        headers['Idempotency-Key'] = idempotencyKey.trim();
      }

      const started = performance.now();
      const res = await axios.post(webhookUrl, compactBody, {
        headers,
        validateStatus: () => true,
        transformRequest: [(data) => data], // preserve exact signed bytes!
      });
      const elapsed = Math.round(performance.now() - started);

      setResponse({
        status: res.status,
        elapsed,
        data: res.data,
      });

      if (res.status === 202) {
        toast.success('Webhook accepted & queued');
        onSent?.(res.data);
      } else if (res.status === 200 && res.data?.duplicate) {
        toast('Duplicate ignored (Idempotency-Key)', { icon: 'ℹ️' });
      } else if (res.status === 401) {
        toast.error('Rejected with 401 — invalid HMAC signature');
      } else if (res.status === 403) {
        toast.error('Rejected with 403 — workflow is disabled');
      }
    } catch (err) {
      setResponse({
        status: 0,
        elapsed: 0,
        data: { error: err.message },
      });
      toast.error('Network error sending webhook');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Webhook Tester</h2>
            <p className="text-xs text-slate-500">
              Signs the exact payload in-browser with HMAC-SHA256 using SubtleCrypto.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-4 overflow-y-auto px-5 py-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              POST Endpoint
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={webhookUrl}
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700"
              />
              <button
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                Copy
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              JSON Payload (max 256kb)
            </label>
            <textarea
              value={payload}
              onChange={(e) => setPayload(e.target.value)}
              rows={7}
              spellCheck={false}
              className="w-full rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs text-slate-800 focus:border-slate-400 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-700">
                <KeyRound className="h-3.5 w-3.5 text-slate-400" />
                Idempotency-Key (optional)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={idempotencyKey}
                  onChange={(e) => setIdempotencyKey(e.target.value)}
                  placeholder="evt_unique_123"
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs text-slate-800 focus:border-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setIdempotencyKey(generateIdempotencyKey())}
                  title="Generate random Idempotency-Key"
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-col justify-end">
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={sendInvalidSignature}
                  onChange={(e) => setSendInvalidSignature(e.target.checked)}
                  className="rounded border-slate-300 text-red-600 focus:ring-red-500"
                />
                {sendInvalidSignature ? (
                  <ShieldAlert className="h-4 w-4 text-red-500" />
                ) : (
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                )}
                <span>Send invalid signature (test 401)</span>
              </label>
            </div>
          </div>

          {computedSig && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <p className="text-[11px] font-medium text-slate-500">X-Webhook-Signature sent:</p>
              <p className="mt-0.5 break-all font-mono text-[11px] text-slate-700">{computedSig}</p>
            </div>
          )}

          {response && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">Response</span>
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono font-medium ${
                      response.status >= 200 && response.status < 300
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    HTTP {response.status}
                  </span>
                  <span className="text-slate-500">{response.elapsed} ms</span>
                </div>
              </div>
              <pre className="max-h-40 overflow-auto rounded border border-slate-200 bg-white p-2.5 font-mono text-[11px] text-slate-800">
                {JSON.stringify(response.data, null, 2)}
              </pre>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
          <button
            onClick={handleSend}
            disabled={sending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            Send Webhook
          </button>
        </div>
      </div>
    </div>
  );
}
