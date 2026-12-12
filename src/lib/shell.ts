/*
  The Android shell injects MotionLabShell before the page runs. A browser has
  none. In the app the bundle is the whole world: no account and no network, so
  boards stay in localStorage.
*/
export function inApp(): boolean {
  return typeof window !== 'undefined' && 'MotionLabShell' in window;
}
