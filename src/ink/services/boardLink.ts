/** Board links: the board's own JSON, base64url-encoded in the URL hash. */
const b64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

export function encodeBoard(board: unknown): string {
  return b64(JSON.stringify(board));
}

export function decodeBoard(hash: string): Record<string, unknown> | null {
  const m = /(?:^#|&)board=([^&]+)/.exec(hash || '');
  if (!m) return null;
  try {
    const parsed = JSON.parse(unb64(decodeURIComponent(m[1])));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const board = parsed as Record<string, unknown>;
    /* A JSON object with no board data is not a board: boot normally. */
    return Array.isArray(board.nodes) || Array.isArray(board.artboards) ? board : null;
  } catch {
    return null;
  }
}
