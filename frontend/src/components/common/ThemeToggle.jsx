import { Moon, Sun } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTheme } from '../../context/ThemeContext';

export function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      onClick={toggleTheme}
      title={isDark ? 'Switch to Light Mode (Warm Porcelain)' : 'Switch to Dark Mode (Obsidian Graphite)'}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`inline-flex h-8 items-center gap-1.5 rounded-lg border border-af-border bg-af-elevated px-2.5 text-[11px] font-medium text-af-muted transition hover:border-af-border-strong hover:text-af-text ${className}`}
    >
      {isDark ? (
        <>
          <Sun className="h-3.5 w-3.5 text-af-accent" />
          <span className="hidden sm:inline">Light</span>
        </>
      ) : (
        <>
          <Moon className="h-3.5 w-3.5 text-af-petroleum" />
          <span className="hidden sm:inline">Dark</span>
        </>
      )}
    </motion.button>
  );
}
