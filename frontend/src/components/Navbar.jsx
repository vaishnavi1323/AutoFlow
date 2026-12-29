import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, BookOpen, LayoutDashboard, LogOut, Plus, Workflow } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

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
        ? 'bg-zinc-950 text-white shadow-sm'
        : 'text-zinc-600 hover:bg-zinc-950 hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link to="/dashboard" className="group flex items-center gap-2.5 font-semibold text-zinc-950">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950 text-white shadow-sm transition-transform duration-150 group-hover:scale-105">
              <Workflow className="h-4 w-4" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-sm font-bold tracking-tight">AutoFlow</span>
              <span className="hidden rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-500 sm:inline">
                v1.1
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1.5 sm:flex">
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

        <div className="flex items-center gap-3">
          {user && (
            <div className="hidden items-center gap-2.5 rounded-full border border-zinc-200 bg-zinc-50/80 py-1 pl-1 pr-3 sm:flex">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-950 text-[10px] font-semibold uppercase text-white">
                {user.name?.slice(0, 1) || 'U'}
              </div>
              <div className="leading-tight">
                <p className="text-[11px] font-semibold text-zinc-900">{user.name}</p>
                <p className="text-[10px] text-zinc-500">{user.email}</p>
              </div>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-all duration-150 hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
