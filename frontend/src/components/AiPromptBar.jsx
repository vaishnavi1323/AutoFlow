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
      className="glass-card mx-auto flex w-full max-w-2xl items-center gap-2 rounded-2xl p-1.5 transition-all focus-within:border-teal-400/70 focus-within:shadow-[0_0_32px_rgba(45, 212, 191, 0.3)]"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#14B8A6] to-[#2DD4BF] text-white shadow-[0_0_16px_rgba(45, 212, 191, 0.45)]">
        <Sparkles className="h-4 w-4" />
      </div>
      <input
        type="text"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder='Try: "When a webhook arrives, wait 3 seconds, then send a welcome email"'
        disabled={loading}
        className="flex-1 bg-transparent px-1.5 text-xs text-white placeholder:text-teal-300/45 focus:outline-none sm:text-sm"
      />
      <button
        type="submit"
        disabled={loading}
        className="btn-glow inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
      >
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
        {loading ? 'Building...' : 'Generate'}
      </button>
    </form>
  );
}
