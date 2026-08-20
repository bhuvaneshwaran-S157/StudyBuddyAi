import { useTheme } from '../context/ThemeContext'
import { MoonIcon, SunIcon } from './Icons'

// A two-state switch over a three-state setting: the app starts on "system",
// but the moment someone reaches for this control they want a specific side,
// so clicking always commits to an explicit light or dark.
export default function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme()

  return (
    <button
      type="button"
      onClick={toggleTheme}
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`focus-ring relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border border-line bg-surface-2 px-1 transition-colors hover:border-line-strong ${className}`}
    >
      <span
        className={`flex h-6 w-6 items-center justify-center rounded-full bg-surface text-fg shadow-sm transition-transform duration-300 ease-out ${
          isDark ? 'translate-x-6' : 'translate-x-0'
        }`}
      >
        {isDark ? <MoonIcon className="h-3.5 w-3.5" /> : <SunIcon className="h-3.5 w-3.5" />}
      </span>
    </button>
  )
}
