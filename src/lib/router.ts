import { useSyncExternalStore } from 'react'

/*
  A tiny history router: enough for the lab. Links call navigate(); the back
  button fires popstate.
*/

const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

if (typeof window !== 'undefined') window.addEventListener('popstate', emit)

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  if (to === location.pathname + location.search) return
  if (opts.replace) history.replaceState(null, '', to)
  else history.pushState(null, '', to)
  emit()
}

export function usePath(): string {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => location.pathname,
    () => '/',
  )
}

export type Route = { name: 'studio' } | { name: 'explore' } | { name: 'selftest' } | { name: 'notfound' }

/*
  The studio is the site: the root opens it. Explore is the lab — the intake,
  the plan, the workshops and the catalogue — kept whole as the place you learn
  from, while the studio is the place you make in.
*/
export function matchRoute(path: string): Route {
  const p = path.replace(/\/+$/, '') || '/'
  if (p === '/' || p === '/studio') return { name: 'studio' }
  if (p === '/lab' || p === '/explore') return { name: 'explore' }
  if (p === '/selftest') return { name: 'selftest' }
  return { name: 'notfound' }
}
