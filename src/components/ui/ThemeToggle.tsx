import { Moon, Sun } from 'lucide-react';
import { useDerma } from '../../state/DermaContext';

interface ThemeToggleProps {
  variant?: 'icon' | 'switch';
  className?: string;
}

export function ThemeToggle({ variant = 'icon', className = '' }: ThemeToggleProps) {
  const { state, setTheme } = useDerma();
  const isDark = state.preferences.theme === 'dark';
  const nextLabel = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  if (variant === 'switch') {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        className={`theme-switch-row ${className}`.trim()}
        onClick={() => setTheme(isDark ? 'light' : 'dark')}
      >
        <span className="theme-switch-label">
          {isDark ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
          Dark mode
        </span>
        <span className={`switch ${isDark ? 'is-on' : ''}`} aria-hidden="true">
          <span className="switch-knob" />
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`icon-btn ${className}`.trim()}
      aria-label={nextLabel}
      title={nextLabel}
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
    >
      {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}
