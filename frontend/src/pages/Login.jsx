import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../api/client';
import { AutoFlowLogo } from '../components/common/AutoFlowLogo';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { AuthVisual3D } from '../components/common/AuthVisual3D';

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      toast.success('Welcome back to AutoFlow.');
      navigate('/dashboard');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Invalid credentials'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-af-bg text-af-text lg:grid-cols-2">
      {/* Left 3D Visual Panel */}
      <div className="af-canvas-bg relative hidden flex-col justify-between border-r border-af-border p-10 lg:flex">
        <Link to="/"><AutoFlowLogo size="md" showBadge /></Link>
        <div className="relative my-auto h-[380px] w-full">
          <AuthVisual3D />
        </div>
        <div>
          <p className="font-display text-2xl font-bold leading-snug text-af-text">
            Reliable orchestration for teams that ship fast.
          </p>
          <p className="mt-2 font-mono text-xs text-af-dim">
            HMAC-SHA256 • Atomic Redis Locks • BullMQ Retries • AI Failure Doctor
          </p>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="relative flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="absolute right-6 top-6 flex items-center gap-3">
          <ThemeToggle />
        </div>

        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Link to="/"><AutoFlowLogo showBadge /></Link>
          </div>

          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-af-copper">
            Command Center Access
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-af-text">Sign in</h1>
          <p className="mt-1.5 text-sm text-af-muted">
            Continue to your workflows and real-time execution logs.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-af-muted">Email address</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="af-input w-full rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-af-muted">Password</label>
                <Link to="/forgot-password" className="text-[11px] font-medium text-af-copper hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="af-input w-full rounded-lg px-3.5 py-2.5 pr-10 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-af-dim hover:text-af-text"
                  aria-label="Toggle password visibility"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="af-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Sign in
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-af-muted">
            New to AutoFlow?{' '}
            <Link to="/register" className="font-semibold text-af-accent underline underline-offset-4">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
