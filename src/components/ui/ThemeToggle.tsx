import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface ThemeToggleProps {
  className?: string;
  showLabel?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = '', showLabel = false }) => {
  const { theme, isDark, toggleTheme } = useTheme();

  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      {showLabel && (
        <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] select-none">
          {isDark ? 'Dark' : 'Light'}
        </span>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
        onClick={toggleTheme}
        className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-300 ease-in-out focus:outline-hidden focus:ring-2 focus:ring-[#2563EB]/50 focus:ring-offset-2 dark:focus:ring-offset-[#0F172A] ${
          isDark
            ? 'bg-[#1E293B] border border-[#334155]'
            : 'bg-[#E2E8F0] border border-[#CBD5E1]'
        }`}
        title={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}
      >
        {/* Subtle background track icons */}
        <span className="pointer-events-none absolute inset-0 flex items-center justify-between px-1.5 text-[10px]">
          <Sun className={`w-3.5 h-3.5 transition-opacity duration-200 ${isDark ? 'opacity-30 text-[#94A3B8]' : 'opacity-0'}`} />
          <Moon className={`w-3 h-3 transition-opacity duration-200 ${isDark ? 'opacity-0' : 'opacity-30 text-[#64748B]'}`} />
        </span>

        {/* Sliding thumb */}
        <span
          className={`pointer-events-none flex h-6 w-6 items-center justify-center rounded-full shadow-sm ring-0 transition-transform duration-300 ease-in-out ${
            isDark
              ? 'translate-x-6 bg-[#0F172A] text-blue-400 border border-blue-500/30'
              : 'translate-x-0 bg-white text-amber-500 border border-amber-200/60 shadow-amber-500/10'
          }`}
        >
          {isDark ? (
            <Moon className="w-3.5 h-3.5 fill-blue-400/20 text-blue-400 animate-in fade-in duration-200" />
          ) : (
            <Sun className="w-3.5 h-3.5 fill-amber-500/20 text-amber-500 animate-in fade-in duration-200" />
          )}
        </span>
      </button>
    </div>
  );
};
