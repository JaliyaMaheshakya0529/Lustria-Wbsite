import { useState } from 'react'
import '../styles/AdminTheme.css'

const themeKey = 'lustria-admin-theme'

function initialTheme() {
  try {
    const saved = window.localStorage.getItem(themeKey)
    if (saved === 'dark' || saved === 'light') return saved
  } catch { /* Use the device preference if storage is unavailable. */ }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export default function AdminTheme({ children }) {
  const [theme, setTheme] = useState(initialTheme)
  const dark = theme === 'dark'

  function toggleTheme() {
    const next = dark ? 'light' : 'dark'
    setTheme(next)
    try {
      window.localStorage.setItem(themeKey, next)
    } catch { /* The current page still uses the chosen theme. */ }
  }

  const control = (
    <button type="button" className="admin-theme-toggle" aria-pressed={dark} onClick={toggleTheme}>
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        {dark
          ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2" /></>
          : <path d="M20 15a8.5 8.5 0 0 1-11-11A8.5 8.5 0 1 0 20 15Z" />}
      </svg>
      <span>Dark mode</span>
    </button>
  )

  return <div className="admin-shell" data-theme={theme}>{children(control)}</div>
}
