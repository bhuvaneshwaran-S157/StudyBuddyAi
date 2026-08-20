import { createContext, useContext, useEffect, useState } from 'react'

const ThemeContext = createContext(null)
const STORAGE_KEY = 'theme'

// Three choices, not two: "system" is the default so the app matches the rest
// of the student's machine until they deliberately pick a side.
const VALID_THEMES = ['light', 'dark', 'system']

function readStoredTheme() {
  const stored = localStorage.getItem(STORAGE_KEY)
  return VALID_THEMES.includes(stored) ? stored : 'system'
}

function prefersDark() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function ThemeProvider({ children }) {
  const [theme, setStoredTheme] = useState(readStoredTheme)
  const [systemDark, setSystemDark] = useState(prefersDark)

  // Kept in state rather than read during render so that flipping the OS
  // theme while the tab is open re-renders the app instead of going stale.
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    function handleChange(event) {
      setSystemDark(event.matches)
    }
    query.addEventListener('change', handleChange)
    return () => query.removeEventListener('change', handleChange)
  }, [])

  const isDark = theme === 'dark' || (theme === 'system' && systemDark)

  // The single line that repaints the entire UI - every colour token in
  // index.css has a `.dark` value waiting behind this class.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
  }, [isDark])

  function setTheme(next) {
    localStorage.setItem(STORAGE_KEY, next)
    setStoredTheme(next)
  }

  function toggleTheme() {
    setTheme(isDark ? 'light' : 'dark')
  }

  return (
    <ThemeContext.Provider value={{ theme, isDark, setTheme, toggleTheme }}>{children}</ThemeContext.Provider>
  )
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}
