/*
  The app-router navigation hooks some blocks.so blocks import. They are
  read-only shims: the installed block keeps its imports, and clicking a link
  in a preview cannot leave the lab.
*/
const router = {
  push: () => {},
  replace: () => {},
  back: () => {},
  forward: () => {},
  refresh: () => {},
  prefetch: () => {},
}

export function useRouter() {
  return router
}

export function usePathname() {
  return '/'
}

export function useSearchParams() {
  return new URLSearchParams()
}

export function useParams() {
  return {}
}
