/*
  The one stored theme choice: the lab's header toggle writes it, and the boot
  applies it before the app renders, so any page — a board reloaded directly —
  keeps the same mode. Without a stored choice the lab follows the system.
*/

export const THEME_KEY = 'lab:theme'

export type Theme = 'light' | 'dark'

export function storedTheme(): Theme | null {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    /* no stored choice */
  }
  return null
}

export function applyStoredTheme() {
  const theme = storedTheme()
  if (theme) document.documentElement.dataset.theme = theme
}

/*
  One switch for Studio and Explore. Everything reads <html data-theme>, and
  the change is broadcast so the studio's own state (boards, canvas, top bar)
  follows the site bar's toggle instead of keeping a private copy.
*/
const listeners = new Set<(theme: Theme) => void>()

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function subscribeTheme(fn: (theme: Theme) => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.documentElement.classList.toggle('dark', theme === 'dark')
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    /* the switch still works for this visit */
  }
  listeners.forEach((fn) => fn(theme))
}

export function toggleTheme() {
  setTheme(currentTheme() === 'dark' ? 'light' : 'dark')
}
