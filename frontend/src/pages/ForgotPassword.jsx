import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import { AutoFlowLogo } from '../components/common/AutoFlowLogo';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { AuthVisual3D } from '../components/common/AuthVisual3D';

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
    toast('Password reset emails require an SMTP/Resend reset endpoint on the server.');
  };

  return (
    <div className="grid min-h-screen bg-af-bg text-af-text lg:grid-cols-2">
      <div className="af-canvas-bg relative hidden flex-col justify-between border-r border-af-border p-10 lg:flex">
        <Link to="/"><AutoFlowLogo size="md" showBadge /></Link>
        <div className="relative my-auto h-[380px] w-full">
          <AuthVisual3D />
        </div>
        <p className="font-mono text-xs text-af-dim">Zero-trust credential recovery guidance.</p>
      </div>

      <div className="relative flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="absolute right-6 top-6">
          <ThemeToggle />
        </div>

        <div className="mx-auto w-full max-w-sm">
          <Link to="/login" className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-af-muted hover:text-af-text">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
          </Link>

          <h1 className="font-display text-3xl font-bold text-af-text">Reset password</h1>
          <p className="mt-1.5 text-sm text-af-muted">
            Enter your account email for recovery instructions.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="af-input w-full rounded-lg px-3.5 py-2.5 text-sm"
            />
            <button type="submit" className="af-btn-primary w-full rounded-lg px-4 py-2.5 text-sm">
              Request instructions
            </button>
          </form>

          {submitted && (
            <div className="mt-5 flex gap-2.5 rounded-xl border border-af-copper/40 bg-af-surface p-4 text-xs text-af-muted">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-af-copper" />
              <div>
                <p className="font-semibold text-af-text">Backend reset route not enabled</p>
                <p className="mt-1 leading-relaxed">
                  For security, AutoFlow doesn&apos;t fake email delivery when no server-side reset
                  endpoint exists. Self-host admins can update <code className="font-mono text-af-accent">users.passwordHash</code> directly in MongoDB.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
