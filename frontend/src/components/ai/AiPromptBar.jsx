import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, RefreshCw, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient, getApiErrorMessage } from '../../api/client';

const SUGGESTIONS = [
  'When a webhook arrives, wait 10 seconds, send a welcome email, and notify my team via HTTP POST',
  'Every day at 9am UTC, call my reporting API endpoint',
  'When a signup webhook arrives, send a welcome email immediately',
];

export function AiPromptBar({ onDraftGenerated }) {
  const [prompt, setPrompt] = useState('');
  const [lastPrompt, setLastPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);

  const runGenerate = async (text) => {
    const clean = text.trim();
    if (clean.length < 5) {
      toast.error('Describe your workflow in a short sentence first.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.post('/ai/generate-workflow', { prompt: clean });
      onDraftGenerated(res.data.draft);
      setLastPrompt(clean);
      setPrompt('');
      setFocused(false);
      toast.success('AI draft generated — review nodes before saving.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not generate workflow'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runGenerate(prompt);
        }}
        className="af-panel-glass flex items-center gap-2 rounded-xl p-1.5"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-af-border-strong bg-af-petroleum text-[#C8F169]">
          <Sparkles className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </div>
        <input
          type="text"
          value={prompt}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 180)}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder='Ask AI Copilot: "When a user registers, wait 10s, send welcome email..."'
          disabled={loading}
          className="flex-1 bg-transparent px-1.5 text-xs text-af-text placeholder:text-af-dim focus:outline-none sm:text-sm"
        />
        {lastPrompt && !loading && (
          <button
            type="button"
            onClick={() => runGenerate(lastPrompt)}
            title="Regenerate last prompt"
            className="af-btn-secondary hidden items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] sm:inline-flex"
          >
            <RefreshCw className="h-3 w-3" />
          </button>
        )}
        <button
          type="submit"
          disabled={loading}
          className="af-btn-primary inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          {loading ? 'Drafting...' : 'Generate'}
        </button>
      </form>

      <AnimatePresence>
        {focused && !loading && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className="af-panel mt-1.5 rounded-xl p-2"
          >
            <p className="px-2 pb-1 font-mono text-[9px] font-semibold uppercase tracking-widest text-af-dim">
              Suggested Prompts
            </p>
            <div className="space-y-1">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setPrompt(s);
                    runGenerate(s);
                  }}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left text-[11px] text-af-muted transition hover:bg-af-elevated hover:text-af-text"
                >
                  {s}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
