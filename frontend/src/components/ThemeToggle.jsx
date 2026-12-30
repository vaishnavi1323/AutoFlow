import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-all duration-200 ${
        isDark
          ? 'border-[#17333B] bg-[#0C1C21] text-[#2DD4BF] hover:border-[#2DD4BF]/60 hover:bg-[#112830]'
          : 'border-[#CFE2E5] bg-white text-teal-700 shadow-sm hover:border-teal-500 hover:bg-teal-50'
      } ${className}`}
    >
      {isDark ? <Sun className="h-4 w-4 text-[#F59E0B]" /> : <Moon className="h-4 w-4 text-teal-700" />}
    </button>
  );
}
