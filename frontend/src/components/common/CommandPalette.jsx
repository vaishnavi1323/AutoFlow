import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  BookOpen,
  History,
  LayoutDashboard,
  Moon,
  Plug,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  Workflow,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const COMMANDS = [
  { id: 'overview', label: 'Overview Dashboard', hint: 'G D', path: '/dashboard', icon: LayoutDashboard, group: 'Navigate' },
  { id: 'workflows', label: 'My Workflows', hint: 'List', path: '/workflows', icon: Workflow, group: 'Navigate' },
  { id: 'builder', label: 'New AI Workflow Builder', hint: 'Create', path: '/workflows/builder', icon: Plus, group: 'Create' },
  { id: 'executions', label: 'Execution History', hint: 'Logs', path: '/executions', icon: History, group: 'Monitor' },
  { id: 'dlq', label: 'AI Failure Doctor (DLQ)', hint: 'Debug', path: '/dead-letter-queue', icon: ShieldAlert, group: 'Monitor' },
  { id: 'analytics', label: 'Analytics & Insights', hint: 'Metrics', path: '/analytics', icon: BarChart3, group: 'Monitor' },
  { id: 'integrations', label: 'Integrations & Connections', hint: 'Config', path: '/integrations', icon: Plug, group: 'System' },
  { id: 'settings', label: 'Settings & Security', hint: 'Prefs', path: '/settings', icon: Settings, group: 'System' },
  { id: 'docs', label: 'Website Connect Docs', hint: 'Guide', path: '/docs', icon: BookOpen, group: 'System' },
  { id: 'health', label: 'View Live System Status', hint: 'Status', path: '/integrations', icon: Activity, group: 'System' },
];

export function CommandPalette({ isOpen, onClose }) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const { isDark, toggleTheme } = useTheme();

  const items = useMemo(() => {
    const themeCmd = {
      id: 'theme',
      label: isDark ? 'Switch to Light Mode (Porcelain)' : 'Switch to Dark Mode (Obsidian)',
      hint: 'Theme',
      icon: isDark ? Sun : Moon,
      group: 'Preferences',
      action: toggleTheme,
    };
    const all = [...COMMANDS, themeCmd];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q)
    );
  }, [query, isDark, toggleTheme]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (i + 1) % Math.max(items.length, 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => (i - 1 + Math.max(items.length, 1)) % Math.max(items.length, 1));
      } else if (e.key === 'Enter' && items[activeIdx]) {
        e.preventDefault();
        const picked = items[activeIdx];
        if (picked.action) picked.action();
        else if (picked.path) navigate(picked.path);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, items, activeIdx, navigate, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[12vh] backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="af-panel-glass w-full max-w-lg overflow-hidden rounded-xl"
          >
            <div className="flex items-center gap-2.5 border-b border-af-border px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-af-dim" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIdx(0);
                }}
                placeholder="Jump to workflow, DLQ Doctor, analytics, or toggle theme..."
                className="flex-1 bg-transparent text-sm text-af-text placeholder:text-af-dim focus:outline-none"
              />
              <kbd className="rounded border border-af-border bg-af-elevated px-1.5 py-0.5 font-mono text-[10px] text-af-dim">
                ESC
              </kbd>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {items.length === 0 ? (
                <p className="py-10 text-center text-xs text-af-dim">No matching commands.</p>
              ) : (
                items.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === activeIdx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => {
                        if (item.action) item.action();
                        else if (item.path) navigate(item.path);
                        onClose();
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs transition ${
                        active
                          ? 'bg-af-petroleum text-af-accent'
                          : 'text-af-muted hover:bg-af-elevated'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className={active ? 'font-semibold text-[#EAE8DE]' : 'font-medium text-af-text'}>
                          {item.label}
                        </span>
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-wider opacity-70">
                        {item.hint}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
