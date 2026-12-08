/*
  The site bar above Studio and Explore. One strip, the Lab's palette, the two
  places as tabs: the studio is where you make, explore is where you learn.
  The theme switch lives here and writes the lab's own store, so both places
  (and the studio's own chrome) follow it.
*/
import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { currentTheme, subscribeTheme, toggleTheme } from '../lib/theme'
import { navigate, usePath } from '../lib/router'

export function SiteChrome() {
  const path = usePath()
  const [theme, setTheme] = useState(currentTheme)
  useEffect(() => subscribeTheme(setTheme), [])
  const dark = theme === 'dark'
  /* The root IS the studio, so it counts as the Studio tab. */
  const studio = path === '/' || path.startsWith('/studio')
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-3 px-4 sm:px-6">
        {/* The wordmark goes home, and home is the studio. */}
        <button
          type="button"
          onClick={() => navigate('/studio')}
          className="flex min-h-10 items-center gap-2 rounded-[7px] px-1 text-[15px] font-medium tracking-[-0.01em] text-ink"
        >
          <span aria-hidden className="size-2.5 rounded-full bg-ink" />
          Motion Lab
        </button>
        <nav aria-label="Sections" className="flex items-center gap-1">
          {(
            [
              ['/studio', 'Studio'],
              ['/lab', 'Explore'],
            ] as const
          ).map(([to, label]) => {
            const on = to === '/studio' ? studio : !studio
            return (
              <button
                key={to}
                type="button"
                aria-current={on ? 'page' : undefined}
                onClick={() => navigate(to)}
                className={
                  on
                    ? 'flex min-h-10 items-center rounded-[7px] bg-surface-2 px-2.5 text-[13.5px] font-medium text-ink ring-1 ring-inset ring-line'
                    : 'flex min-h-10 items-center rounded-[7px] px-2.5 text-[13.5px] text-ink-muted transition-colors hover:text-ink'
                }
              >
                {label}
              </button>
            )
          })}
        </nav>
        <button
          type="button"
          aria-pressed={dark}
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          onClick={toggleTheme}
          className="ml-auto flex min-h-10 min-w-10 items-center justify-center rounded-[7px] text-ink-muted transition-colors hover:text-ink"
        >
          {dark ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
        </button>
      </div>
    </header>
  )
}
