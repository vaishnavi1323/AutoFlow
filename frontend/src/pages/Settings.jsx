import { useState } from 'react';
import { Bell, Moon, Palette, Shield, Sun, User } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { AppShell } from '../components/layout/AppShell';

export function Settings() {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const [notifyDlq, setNotifyDlq] = useState(true);
  const [notifyReplay, setNotifyReplay] = useState(false);

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-af-copper">
            Workspace Preferences
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-af-text">Settings</h1>
        </div>

        {/* Profile */}
        <section className="af-panel rounded-xl p-6">
          <div className="mb-4 flex items-center gap-2">
            <User className="h-4 w-4 text-af-accent" />
            <h2 className="font-display text-base font-semibold text-af-text">Profile</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-af-dim">Name</label>
              <input readOnly value={user?.name || ''} className="af-input w-full rounded-lg px-3 py-2 text-sm opacity-80" />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-af-dim">Email</label>
              <input readOnly value={user?.email || ''} className="af-input w-full rounded-lg px-3 py-2 text-sm opacity-80" />
            </div>
          </div>
        </section>

        {/* Appearance */}
        <section className="af-panel rounded-xl p-6">
          <div className="mb-4 flex items-center gap-2">
            <Palette className="h-4 w-4 text-af-accent" />
            <h2 className="font-display text-base font-semibold text-af-text">Appearance</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                theme === 'dark' ? 'border-af-accent bg-af-petroleum/50' : 'border-af-border bg-af-bg hover:border-af-border-strong'
              }`}
            >
              <Moon className="h-5 w-5 text-[#C8F169]" />
              <div>
                <p className="font-display text-sm font-semibold text-af-text">Obsidian Graphite</p>
                <p className="text-[11px] text-af-muted">Deep petroleum, copper &amp; chartreuse</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                theme === 'light' ? 'border-af-accent bg-af-elevated' : 'border-af-border bg-af-bg hover:border-af-border-strong'
              }`}
            >
              <Sun className="h-5 w-5 text-[#B76C50]" />
              <div>
                <p className="font-display text-sm font-semibold text-af-text">Warm Porcelain</p>
                <p className="text-[11px] text-af-muted">Mineral grey, deep forest &amp; acid lime</p>
              </div>
            </button>
          </div>
        </section>

        {/* Security */}
        <section className="af-panel rounded-xl p-6">
          <div className="mb-3 flex items-center gap-2">
            <Shield className="h-4 w-4 text-af-copper" />
            <h2 className="font-display text-base font-semibold text-af-text">Security Posture</h2>
          </div>
          <ul className="space-y-2 text-xs text-af-muted">
            <li>• Sessions use signed JWT tokens with tenant-isolated MongoDB queries.</li>
            <li>• Webhook signing secrets (<code className="font-mono text-af-accent">whsec_*</code>) can be rotated inside each workflow&apos;s builder toolbar.</li>
            <li>• Outbound HTTP actions block private IP ranges and cloud metadata endpoints by default.</li>
          </ul>
        </section>

        {/* Notifications */}
        <section className="af-panel rounded-xl p-6">
          <div className="mb-4 flex items-center gap-2">
            <Bell className="h-4 w-4 text-af-accent" />
            <h2 className="font-display text-base font-semibold text-af-text">Local UI Preferences</h2>
          </div>
          <div className="space-y-3 text-xs">
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-af-border bg-af-bg px-3.5 py-2.5">
              <span className="text-af-text">Highlight DLQ failures in command center</span>
              <input type="checkbox" checked={notifyDlq} onChange={(e) => { setNotifyDlq(e.target.checked); toast.success('Preference updated'); }} className="accent-[#C8F169]" />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-af-border bg-af-bg px-3.5 py-2.5">
              <span className="text-af-text">Show toast confirmations on replay queue</span>
              <input type="checkbox" checked={notifyReplay} onChange={(e) => { setNotifyReplay(e.target.checked); toast.success('Preference updated'); }} className="accent-[#C8F169]" />
            </label>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
