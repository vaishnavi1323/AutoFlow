import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Bell,
  BookOpen,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  Workflow,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AutoFlowLogo } from '../common/AutoFlowLogo';
import { ThemeToggle } from '../common/ThemeToggle';
import { CommandPalette } from '../common/CommandPalette';
import { useHotkey } from '../../hooks/useHotkeys';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { label: 'Overview', to: '/dashboard', icon: LayoutDashboard },
      { label: 'My Workflows', to: '/workflows', icon: Workflow },
      { label: 'Workflow Builder', to: '/workflows/builder', icon: Plus },
    ],
  },
  {
    label: 'Monitoring',
    items: [
      { label: 'Execution History', to: '/executions', icon: History },
      { label: 'Dead Letter Queue', to: '/dead-letter-queue', icon: ShieldAlert },
      { label: 'Analytics', to: '/analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'System',
    items: [
      { label: 'Integrations', to: '/integrations', icon: Plug },
      { label: 'Settings', to: '/settings', icon: Settings },
    ],
  },
];

export function AppShell({ children, fullBleed = false }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  useHotkey({ mod: true, key: 'k' }, () => setPaletteOpen((o) => !o), []);

  const isActive = (to) => {
    if (to === '/dashboard') return location.pathname === '/dashboard';
    if (to === '/workflows') return location.pathname === '/workflows';
    if (to === '/workflows/builder') {
      return (
        location.pathname === '/workflows/builder' ||
        location.pathname === '/workflows/new' ||
        (location.pathname.startsWith('/workflows/') && !location.pathname.endsWith('/executions'))
      );
    }
    if (to === '/executions') {
      return location.pathname === '/executions' || location.pathname.endsWith('/executions');
    }
    if (to === '/dead-letter-queue') {
      return location.pathname === '/dead-letter-queue' || location.pathname === '/dlq';
    }
    return location.pathname.startsWith(to);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between bg-af-panel">
      <div>
        <div className="flex h-14 items-center justify-between border-b border-af-border px-3.5">
          <Link to="/" className="min-w-0">
            {collapsed && !isMobile ? (
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-af-border-strong bg-af-petroleum font-display text-sm font-bold text-af-accent">
                A
              </span>
            ) : (
              <AutoFlowLogo size="sm" />
            )}
          </Link>
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-1.5 text-af-dim hover:bg-af-elevated hover:text-af-text"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="rounded-lg p-1.5 text-af-dim transition hover:bg-af-elevated hover:text-af-text"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label="Toggle sidebar"
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
          )}
        </div>

        <nav className="space-y-4 p-2.5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {(!collapsed || isMobile) && (
                <p className="mb-1.5 px-2.5 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-af-dim">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map(({ label, to, icon: Icon }) => {
                  const active = isActive(to);
                  return (
                    <Link
                      key={to}
                      to={to}
                      onClick={() => isMobile && setMobileOpen(false)}
                      title={collapsed && !isMobile ? label : undefined}
                      className={`group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                        active
                          ? 'border border-af-border-strong bg-af-elevated text-af-text'
                          : 'border border-transparent text-af-muted hover:bg-af-elevated/60 hover:text-af-text'
                      }`}
                    >
                      <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-af-accent' : 'text-af-dim group-hover:text-af-text'}`} />
                      {(!collapsed || isMobile) && <span className="truncate">{label}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-af-border p-2.5">
        {(!collapsed || isMobile) && (
          <Link
            to="/docs"
            onClick={() => isMobile && setMobileOpen(false)}
            className="mb-2 flex items-center gap-2 rounded-lg border border-af-border bg-af-surface px-3 py-2 text-xs text-af-muted transition hover:border-af-border-strong hover:text-af-text"
          >
            <BookOpen className="h-3.5 w-3.5 text-af-copper" />
            <span>Connect Guide</span>
          </Link>
        )}
        <button
          type="button"
          onClick={handleLogout}
          title="Sign out"
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-af-muted transition hover:bg-red-500/10 hover:text-red-400"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-af-bg text-af-text">
      {/* Desktop Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 64 : 232 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="hidden shrink-0 border-r border-af-border lg:block"
      >
        {renderSidebarContent(false)}
      </motion.aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden"
          >
            <motion.aside
              initial={{ x: -250 }}
              animate={{ x: 0 }}
              exit={{ x: -250 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="h-full w-64 border-r border-af-border"
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Right Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-af-border bg-af-surface/90 px-4 backdrop-blur-md">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-af-border bg-af-elevated p-1.5 text-af-text lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex w-full max-w-sm items-center justify-between gap-2 rounded-lg border border-af-border bg-af-bg px-3 py-1.5 text-xs text-af-dim transition hover:border-af-border-strong"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Search workflows, runs, commands...</span>
              </span>
              <kbd className="hidden rounded border border-af-border bg-af-elevated px-1.5 py-0.5 font-mono text-[9px] text-af-muted sm:inline">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />

            <Link
              to="/docs"
              title="Help & Docs"
              className="hidden h-8 w-8 items-center justify-center rounded-lg border border-af-border bg-af-elevated text-af-muted transition hover:border-af-border-strong hover:text-af-text sm:inline-flex"
            >
              <BookOpen className="h-3.5 w-3.5" />
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                title="Notifications"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-af-border bg-af-elevated text-af-muted transition hover:border-af-border-strong hover:text-af-text"
              >
                <Bell className="h-3.5 w-3.5" />
              </button>
              {notifOpen && (
                <div className="af-panel absolute right-0 top-10 z-40 w-72 rounded-xl p-3 text-xs">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-semibold text-af-text">System Notices</span>
                    <button onClick={() => setNotifOpen(false)} className="text-af-dim hover:text-af-text">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="rounded-lg border border-af-border bg-af-bg p-2.5 text-af-muted">
                    Failed jobs automatically route to the{' '}
                    <Link
                      to="/dead-letter-queue"
                      onClick={() => setNotifOpen(false)}
                      className="font-medium text-af-accent underline"
                    >
                      Dead Letter Queue
                    </Link>{' '}
                    for AI root-cause diagnosis.
                  </p>
                </div>
              )}
            </div>

            {user && (
              <Link
                to="/settings"
                className="flex items-center gap-2 rounded-lg border border-af-border bg-af-elevated py-1 pl-1 pr-2.5 transition hover:border-af-border-strong"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-af-petroleum font-mono text-[10px] font-bold uppercase text-[#C8F169]">
                  {user.name?.slice(0, 1) || 'U'}
                </span>
                <span className="hidden max-w-[100px] truncate text-xs font-medium text-af-text sm:inline">
                  {user.name}
                </span>
              </Link>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main className={fullBleed ? 'min-h-0 flex-1 overflow-hidden' : 'min-h-0 flex-1 overflow-y-auto'}>
          {children}
        </main>
      </div>

      <CommandPalette isOpen={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
