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

export function systemTheme(): Theme {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/*
  The first frame's theme, before anything renders. A stored choice wins. The
  Android shell has no system default to follow: its launch frame is dark, so a
  fresh app opens dark as well, and the frame and the page always agree. A
  plain browser still follows the system. index.html repeats these rules in the
  head, before the body paints; keep the two in step.
*/
export function bootTheme(): Theme {
  return storedTheme() ?? (window.MotionLabShell ? 'dark' : systemTheme())
}

/*
  The Android shell draws the strips around the WebView and colours the system
  bar icons. It exposes MotionLabShell.setTheme, and a plain browser has no
  shell. The shell holds the same two canvas colours as this page.
*/
declare global {
  interface Window {
    MotionLabShell?: {
      setTheme(theme: Theme): void;
      /* Exports go through MediaStore in the app; a browser has no bridge. */
      saveFile?(name: string, mime: string, base64: string): void;
    }
  }
}

function reportShellTheme(theme: Theme) {
  try {
    window.MotionLabShell?.setTheme(theme)
  } catch {
    /* the strip keeps its last colour */
  }
}

/* The one place that paints a theme on <html>: tokens and native widgets. */
function paint(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.documentElement.classList.toggle('dark', theme === 'dark')
  reportShellTheme(theme)
}

export function applyStoredTheme() {
  paint(bootTheme())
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
  paint(theme)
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
