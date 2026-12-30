import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, BookOpen, LayoutDashboard, LogOut, Plus, Workflow } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from './ThemeToggle';

export function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinkClass = (active) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-150 ${
      active
        ? 'border border-[#2DD4BF]/40 bg-[#2DD4BF]/15 text-[#2DD4BF] shadow-[0_0_16px_rgba(45, 212, 191, 0.28)]'
        : 'border border-transparent text-zinc-400 hover:border-[#17333B] hover:bg-teal-500/10 hover:text-teal-100'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-[#17333B] surface-inset bg-[#061114]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link to="/" className="group flex items-center gap-2.5 font-semibold text-white">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#14B8A6] to-[#2DD4BF] text-white shadow-[0_0_18px_rgba(45, 212, 191, 0.45)] transition-transform duration-150 group-hover:scale-105">
              <Workflow className="h-4 w-4" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-sm font-bold tracking-tight">AutoFlow</span>
              <span className="hidden rounded border border-teal-500/30 bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-teal-300 sm:inline">
                v1.1
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 sm:flex">
            <Link to="/dashboard" className={navLinkClass(location.pathname === '/dashboard')}>
              <LayoutDashboard className="h-3.5 w-3.5" />
              Dashboard
            </Link>
            <Link to="/workflows/new" className={navLinkClass(location.pathname.startsWith('/workflows/new'))}>
              <Plus className="h-3.5 w-3.5" />
              New Workflow
            </Link>
            <Link to="/dlq" className={navLinkClass(location.pathname === '/dlq')}>
              <AlertTriangle className="h-3.5 w-3.5" />
              DLQ Console
            </Link>
            <Link to="/docs" className={navLinkClass(location.pathname === '/docs')}>
              <BookOpen className="h-3.5 w-3.5" />
              Docs
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />
          {user && (
            <div className="hidden items-center gap-2.5 rounded-full border border-[#17333B] bg-teal-950/30 py-1 pl-1 pr-3 sm:flex">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#14B8A6] to-[#2DD4BF] text-[10px] font-bold uppercase text-white">
                {user.name?.slice(0, 1) || 'U'}
              </div>
              <div className="leading-tight">
                <p className="text-[11px] font-semibold text-zinc-100">{user.name}</p>
                <p className="text-[10px] text-teal-300/60">{user.email}</p>
              </div>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#17333B] bg-teal-950/30 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-teal-400/60 hover:bg-teal-500/20 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
