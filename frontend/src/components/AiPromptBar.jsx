import { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { apiClient, getApiErrorMessage } from '../api/client';

export function AiPromptBar({ onDraftGenerated }) {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (prompt.trim().length < 5) {
      toast.error('Describe your workflow in a short sentence first.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.post('/ai/generate-workflow', { prompt: prompt.trim() });
      onDraftGenerated(res.data.draft);
      toast.success('AI draft generated on the canvas — review before saving!');
      setPrompt('');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not generate workflow'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto flex w-full max-w-2xl items-center gap-2 rounded-2xl border border-zinc-200 bg-white/95 p-1.5 shadow-[0_8px_30px_rgba(9,9,11,0.08)] backdrop-blur-md transition-all focus-within:border-zinc-950 focus-within:shadow-[0_12px_36px_rgba(9,9,11,0.12)]"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-950 text-white">
        <Sparkles className="h-4 w-4" />
      </div>
      <input
        type="text"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder='Try: "When a webhook arrives, wait 3 seconds, then send a welcome email"'
        disabled={loading}
        className="flex-1 bg-transparent px-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none sm:text-sm"
      />
      <button
        type="submit"
        disabled={loading}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-white transition-all hover:bg-zinc-800 disabled:opacity-60"
      >
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
        {loading ? 'Building...' : 'Generate'}
      </button>
    </form>
  );
}
