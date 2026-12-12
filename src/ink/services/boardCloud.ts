/**
 * Board persistence + cloud sync for Ink Studio.
 * Sanctioned deviation (approved by the user, Dec 2, 2026): Firebase board sync.
 * Sanctioned deviation (requested by the user, Dec 3, 2026): Google sign-in row
 * in the studio settings menu (TopBar), so boards follow the user across
 * browsers and devices.
 * Sanctioned deviation (requested by the user, Dec 3, 2026): v1.1 poster
 * auto-pin — after an export, the poster PNG uploads to the shared "posters"
 * collection when the user is signed in, so the school wall can pin it
 * automatically. Signed-out exports keep the download-only behavior.
 * Sanctioned deviation (approved by the user Dec 4, 2026, "chase it"): the
 * Firestore client SDK was replaced with thin REST calls carrying the Auth
 * SDK's ID token. The SDK's internal sync layer kept throwing "INTERNAL
 * ASSERTION FAILED: Unexpected state (ID: b815/ca9)" (firebase-js-sdk #10310,
 * #10558, #10614, #10662) even on the memory cache, wedging every later call
 * until reload. Every call here is a plain read/write, so the client SDK's
 * watch streams and caches bought nothing; REST cannot hit that bug class.
 * Same doc paths, same security rules, same local-first behavior.
 *
 * - Local cache: localStorage (instant paint, offline-first).
 * - Cloud: Firestore REST, doc keyed to a silent anonymous sign-in.
 * - On load, the newer of local vs cloud wins; offline edits are kept and
 *   written through on the next save.
 * - Sign-in: one-tap Google from the settings menu. Signing in carries the
 *   current board over to the Google account's cloud doc (newer savedAt wins).
 * - No other UI is added by this module.
 */
import { inApp } from '../../lib/shell';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut as fbSignOut,
  type Auth,
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: 'AIzaSyB_XKIDwvWyZA7UIEax6il87fiZSl481Cg',
  authDomain: 'ink-studio-boards-c7f2.firebaseapp.com',
  projectId: 'ink-studio-boards-c7f2',
  storageBucket: 'ink-studio-boards-c7f2.firebasestorage.app',
  messagingSenderId: '718328506329',
  appId: '1:718328506329:web:3b4893f5c1ffe8616f1bc8',
};

const FS_BASE =
  'https://firestore.googleapis.com/v1/projects/ink-studio-boards-c7f2/databases/(default)/documents';

/* The same resource path WITHOUT the host prefix: referenceValue fields in a
 * structuredQuery must be bare resource paths, never URLs. */
const FS_RES = 'projects/ink-studio-boards-c7f2/databases/(default)/documents';

const LS_KEY = 'ink-studio-board-v1';
const LS_INDEX_KEY = 'ink-studio-boards-index-v1';
const LS_LAST_KEY = 'ink-studio-last-board-v1';

/**
 * v1.2 multi-board: every board is its own snapshot under a stable id.
 * The original board keeps id 'default' (same localStorage key and the same
 * cloud doc as before), so existing users migrate with zero data movement.
 */
export interface BoardMeta {
  id: string;
  name: string;
  createdAt?: number;
  savedAt?: number;
  w?: number;
  h?: number;
  boards?: number;
  thumb?: string;
}

export interface BoardSnapshot {
  nodes?: unknown;
  artboard?: unknown;
  artboards?: unknown;
  tokens?: unknown;
  motion?: unknown;
  savedAt?: number;
}

export interface StudioUser {
  name: string;
  isGoogle: boolean;
}

let auth: Auth | null = null;
let uid: string | null = null;
let me: StudioUser | null = null;
let userCb: ((u: StudioUser | null) => void) | null = null;
let migratedUid: string | null = null;
let bootPromise: Promise<void> | null = null;

// ---- Firestore REST helpers -------------------------------------------------
// Plain JSON over HTTPS with the signed-in user's ID token. Values are
// converted to/from Firestore's typed field JSON; board payloads are plain
// JSON (they round-trip through localStorage already), so only the standard
// value types can appear.

/** Convert a plain object into Firestore's fields map (a document body, or
 *  the `fields` half of a mapValue). */
function toFsMap(obj: Record<string, unknown>): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(obj)) {
    if (x === undefined) continue;
    fields[k] = toFs(x);
  }
  return fields;
}

function toFs(v: unknown): Record<string, unknown> {
  if (v === null || v === undefined) return { nullValue: null };
  switch (typeof v) {
    case 'string':
      return { stringValue: v };
    case 'boolean':
      return { booleanValue: v };
    case 'number':
      // Firestore's wire form for non-finite doubles is the string 'NaN' /
      // 'Infinity' / '-Infinity'; JSON.stringify(NaN) would emit null and the
      // request would be rejected.
      if (!Number.isFinite(v)) {
        return { doubleValue: Number.isNaN(v) ? 'NaN' : v > 0 ? 'Infinity' : '-Infinity' };
      }
      return { doubleValue: v };
    case 'object': {
      if (Array.isArray(v)) {
        return { arrayValue: { values: v.map(toFs) } };
      }
      return { mapValue: { fields: toFsMap(v as Record<string, unknown>) } };
    }
    default:
      return { nullValue: null };
  }
}

function fromFs(f: unknown): unknown {
  if (!f || typeof f !== 'object') return null;
  const v = f as Record<string, unknown>;
  if ('stringValue' in v) return v.stringValue ?? '';
  if ('booleanValue' in v) return v.booleanValue ?? false;
  if ('integerValue' in v) return Number(v.integerValue ?? 0);
  if ('doubleValue' in v) return Number(v.doubleValue ?? 0);
  if ('nullValue' in v) return null;
  if ('mapValue' in v) {
    const out: Record<string, unknown> = {};
    const fields = ((v.mapValue as { fields?: Record<string, unknown> }) ?? {}).fields ?? {};
    for (const [k, x] of Object.entries(fields)) out[k] = fromFs(x);
    return out;
  }
  if ('arrayValue' in v) {
    const vals = ((v.arrayValue as { values?: unknown[] }) ?? {}).values ?? [];
    return vals.map(fromFs);
  }
  if ('timestampValue' in v) return v.timestampValue;
  return null;
}

function fieldsFrom(value: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const fields = ((value as { fields?: Record<string, unknown> }) ?? {}).fields ?? {};
  for (const [k, x] of Object.entries(fields)) out[k] = fromFs(x);
  return out;
}

/**
 * Every cloud call derives BOTH the token and the uid from the same
 * currentUser read, so the request can never pair a stale uid with a fresh
 * token (that pairing is exactly what security rules reject with 403).
 */
interface CloudUser {
  uid: string;
  token: string;
}

async function cloudUser(): Promise<CloudUser> {
  const user = auth?.currentUser;
  if (!user) throw new Error('signed-out');
  return { uid: user.uid, token: await user.getIdToken() };
}

function restHeaders(u: CloudUser, json: boolean): Record<string, string> {
  const headers: Record<string, string> = { Authorization: `Bearer ${u.token}` };
  if (json) headers['Content-Type'] = 'application/json';
  return headers;
}

/**
 * GET a document the quiet way. A runQuery against the same path returns an
 * empty result over HTTP 200 when the document does not exist, while a direct
 * document GET answers HTTP 404 and the browser logs that as a console error
 * on every fresh guest load. Queries never 404, so first visits stay clean.
 */
async function fsQueryDoc(u: CloudUser, path: string): Promise<Record<string, unknown> | null> {
  const segs = path.split('/');
  const res = await fetch(`${FS_BASE}/users/${u.uid}:runQuery`, {
    method: 'POST',
    headers: restHeaders(u, true),
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: segs[segs.length - 2], allDescendants: false }],
        where: {
          fieldFilter: {
            field: { fieldPath: '__name__' },
            op: 'EQUAL',
            value: { referenceValue: `${FS_RES}/${path}` },
          },
        },
        limit: 1,
      },
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`fs-query-${res.status}: ${body.slice(0, 300)}`);
  }
  const rows = (await res.json()) as Array<{ document?: Record<string, unknown> }>;
  const doc = rows && rows[0] && rows[0].document;
  return doc ? fieldsFrom(doc) : null;
}

/** setDoc semantics: create or fully overwrite the document. */
async function fsSet(u: CloudUser, path: string, payload: Record<string, unknown>): Promise<void> {
  const res = await fetch(`${FS_BASE}/${path}`, {
    method: 'PATCH',
    headers: restHeaders(u, true),
    body: JSON.stringify({ fields: toFsMap(payload) }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`fs-set-${res.status}: ${body.slice(0, 400)}`);
  }
}

async function fsDelete(u: CloudUser, path: string): Promise<void> {
  const res = await fetch(`${FS_BASE}/${path}`, {
    method: 'DELETE',
    headers: restHeaders(u, false),
  });
  if (!res.ok && res.status !== 404) {
    const body = await res.text().catch(() => '');
    throw new Error(`fs-delete-${res.status}: ${body.slice(0, 300)}`);
  }
}

/**
 * addDoc equivalent for the shared posters collection, with a real server
 * timestamp for createdAt (setToServerValue REQUEST_TIME), matching what the
 * client SDK's serverTimestamp() produced. Firestore generates document IDs
 * client-side, so a random 20-char ID here is exactly what the SDK did.
 */
async function fsAddPoster(u: CloudUser, payload: Record<string, unknown>): Promise<void> {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  const rand = typeof crypto !== 'undefined' && 'getRandomValues' in crypto
    ? crypto.getRandomValues(new Uint8Array(20))
    : null;
  for (let i = 0; i < 20; i++) {
    id += chars[(rand ? rand[i] : Math.floor(Math.random() * 256)) % chars.length];
  }
  const name = `projects/ink-studio-boards-c7f2/databases/(default)/documents/posters/${id}`;
  const res = await fetch(`${FS_BASE}:commit`, {
    method: 'POST',
    headers: restHeaders(u, true),
    body: JSON.stringify({
      writes: [
        { update: { name, fields: toFsMap(payload) } },
        {
          transform: {
            document: name,
            fieldTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
          },
        },
      ],
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`fs-poster-${res.status}: ${body.slice(0, 400)}`);
  }
}

function boot(): Promise<void> {
  if (bootPromise) return bootPromise;
  /* The Android shell is local-only. Skip Firebase entirely: no anonymous
     sign-in, no auth listener, no network. */
  if (inApp()) {
    bootPromise = Promise.resolve();
    return bootPromise;
  }
  bootPromise = (async () => {
    try {
      initializeApp(firebaseConfig);
      auth = getAuth();
      // Complete a redirect-based Google sign-in when the page returns.
      const hadRedirect = (() => {
        try {
          const v = sessionStorage.getItem(REDIRECT_FLAG) === '1';
          sessionStorage.removeItem(REDIRECT_FLAG);
          return v;
        } catch {
          return false;
        }
      })();
      let redirectSettled = false;
      getRedirectResult(auth)
        .then((res) => {
          redirectSettled = true;
          // The handler can bounce back silently (clean URL, no user); the
          // flag tells us a redirect WAS expected, so a null user is a failure.
          if (hadRedirect && !res?.user) emitAuthError('auth/redirect-failed');
        })
        .catch((e) => {
          redirectSettled = true;
          const code = (e as { code?: string })?.code || 'auth/unknown';
          emitAuthError(code);
        });
      if (hadRedirect) {
        // Some setups never settle getRedirectResult (the auth handler can
        // reject the round trip outright). Fail loudly after a grace period
        // instead of staying silent.
        setTimeout(() => {
          if (!redirectSettled) emitAuthError('auth/redirect-failed');
        }, 8000);
      }
      onAuthStateChanged(auth, async (user) => {
        const isGoogle = !!user && user.providerData.some((p) => p?.providerId === 'google.com');
        if (user) {
          uid = user.uid;
          me = { name: user.displayName || 'You', isGoogle };
        } else {
          me = null;
        }
        if (userCb) userCb(me);
        if (user && isGoogle && migratedUid !== user.uid) {
          migratedUid = user.uid;
          await migrateLocal(user.uid);
        }
        if (!user) {
          // Back to the silent anonymous identity so sync keeps working.
          signInAnonymously(auth as Auth).catch(() => {});
        }
      });
      /* Capture the instance: `auth` is a module-level binding, so TypeScript
         cannot keep it narrowed inside the async work below. */
      const authRef = auth;
      if (!authRef) throw new Error('auth-init');
      signInAnonymously(authRef).catch(() => {});
      // Boot resolves as soon as we have an identity (or offline).
      await new Promise<void>((resolve) => {
        const off = onAuthStateChanged(authRef, (user) => {
          if (user) {
            off();
            resolve();
          }
        });
        window.setTimeout(() => {
          off();
          resolve();
        }, 10000);
      });
    } catch {
      // Offline or blocked: local-only mode.
      auth = null;
      uid = null;
    }
  })();
  return bootPromise;
}

async function migrateLocal(newUid: string): Promise<void> {
  try {
    const local = readLocal();
    if (!local) return;
    const u = await cloudUser();
    if (u.uid !== newUid) return;
    const cloud = await fsQueryDoc(u, `users/${u.uid}/boards/default`);
    if (!cloud || ((cloud.savedAt as number) ?? 0) < (local.savedAt ?? 0)) {
      await fsSet(u, `users/${u.uid}/boards/default`, local as unknown as Record<string, unknown>);
    }
  } catch {
    /* keep local; the next save writes through */
  }
}

function localKey(id: string): string {
  return id === 'default' ? LS_KEY : `ink-studio-board-${id}`;
}

function readLocal(id: string = 'default'): BoardSnapshot | null {
  try {
    const raw = localStorage.getItem(localKey(id));
    return raw ? (JSON.parse(raw) as BoardSnapshot) : null;
  } catch {
    return null;
  }
}

export function localSnapshot(id: string = 'default'): BoardSnapshot | null {
  return readLocal(id);
}

function writeLocal(payload: BoardSnapshot, id: string = 'default'): void {
  try {
    localStorage.setItem(localKey(id), JSON.stringify(payload));
  } catch {
    /* ignore */
  }
}

export async function load(id: string = 'default'): Promise<BoardSnapshot | null> {
  const local = readLocal(id);
  if (inApp()) return local;
  try {
    await boot();
    const u = await cloudUser();
    const cloud = (await fsQueryDoc(u, `users/${u.uid}/boards/${id}`)) as BoardSnapshot | null;
    if (cloud && ((cloud.savedAt as number) ?? 0) > (local?.savedAt ?? 0)) {
      writeLocal(cloud, id);
      return cloud;
    }
  } catch (e) {
    console.warn('[ink-studio] cloud load failed:', (e as Error)?.message || String(e));
    /* offline: fall back to local */
  }
  return local;
}

let saveTimer: number | null = null;
let pending: { id: string; payload: BoardSnapshot } | null = null;

export function save(id: string, board: BoardSnapshot): void {
  const payload: BoardSnapshot = { ...board, savedAt: Date.now() };
  writeLocal(payload, id);
  pending = { id, payload };
  if (inApp()) {
    pending = null;
    return;
  }
  if (saveTimer !== null) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(flush, 1200);
}

async function flush(): Promise<void> {
  saveTimer = null;
  const job = pending;
  if (!job) return;
  if (inApp()) {
    pending = null;
    return;
  }
  try {
    await boot();
    const u = await cloudUser();
    await fsSet(u, `users/${u.uid}/boards/${job.id}`, job.payload as unknown as Record<string, unknown>);
    if (pending === job) pending = null;
  } catch (e) {
    console.warn('[ink-studio] cloud save failed:', (e as Error)?.message || String(e));
    /* keep pending; the next save retries */
  }
}

// ---- Boards index (phone boards list) -------------------------------------

function readIndex(): BoardMeta[] {
  try {
    const raw = localStorage.getItem(LS_INDEX_KEY);
    return raw ? (JSON.parse(raw) as BoardMeta[]) : [];
  } catch {
    return [];
  }
}

function writeIndex(list: BoardMeta[]): void {
  try {
    localStorage.setItem(LS_INDEX_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}

export function listBoards(): BoardMeta[] {
  return readIndex();
}

export function upsertBoard(meta: BoardMeta): void {
  const list = readIndex();
  const i = list.findIndex((b) => b.id === meta.id);
  if (i >= 0) list[i] = { ...list[i], ...meta };
  else list.push(meta);
  writeIndex(list);
}

/** Renames a board in the index and in its local snapshot's artboard name,
 * without touching savedAt (a rename is not an edit to the board contents).
 * The cloud doc picks the new name up on the board's next natural save. */
export function renameBoard(id: string, name: string): void {
  const list = readIndex();
  const i = list.findIndex((b) => b.id === id);
  if (i >= 0) list[i] = { ...list[i], name };
  writeIndex(list);
  try {
    const snap = readLocal(id);
    if (snap && snap.artboard) {
      const ab = snap.artboard as { name?: unknown };
      const abs = Array.isArray(snap.artboards) ? (snap.artboards as Array<{ name?: unknown }>) : null;
      if (typeof ab.name === 'string') ab.name = name;
      if (abs && abs[0] && typeof abs[0].name === 'string') abs[0].name = name;
      writeLocal(snap, id);
    }
  } catch {
    /* ignore */
  }
}

/** Seeds the index from the pre-multi-board default board on first run. */
export function ensureIndex(): BoardMeta[] {
  let list = readIndex();
  if (list.length === 0) {
    // Seed the boards list on first run. A returning browser has the legacy
    // local snapshot (its real name and size are used); a totally fresh one
    // still gets the demo board row so the app never opens empty.
    const local = readLocal('default');
    const ab = (local?.artboard ?? {}) as { width?: number; height?: number; name?: string };
    list = [
      {
        id: 'default',
        name: ab.name || 'My first board',
        createdAt: local?.savedAt ?? Date.now(),
        savedAt: local?.savedAt ?? Date.now(),
        w: ab.width ?? 390,
        h: ab.height ?? 700,
      },
    ];
    writeIndex(list);
  }
  return list;
}

export function lastOpenId(): string {
  try {
    return localStorage.getItem(LS_LAST_KEY) || 'default';
  } catch {
    return 'default';
  }
}

export function setLastOpenId(id: string): void {
  try {
    localStorage.setItem(LS_LAST_KEY, id);
  } catch {
    /* ignore */
  }
}

/** Removes a board's local snapshot and index entry immediately. The cloud
 * doc cleanup is fire-and-forget: the boards list must update the moment the
 * local delete lands, never waiting on a network round trip (an offline or
 * slow connection used to leave the row sitting there until the request
 * settled, which read as "delete doesn't delete"). */
export function deleteBoard(id: string): void {
  try {
    localStorage.removeItem(localKey(id));
  } catch {
    /* ignore */
  }
  writeIndex(readIndex().filter((b) => b.id !== id));
  if (inApp()) return;
  boot()
    .then(() => cloudUser())
    .then((u) => fsDelete(u, `users/${u.uid}/boards/${id}`))
    .catch(() => {
      /* best effort; the doc may not exist */
    });
}

const isTouchDevice =
  typeof window !== 'undefined' &&
  ('ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0);

const REDIRECT_FLAG = 'ink-studio-auth-redirect';

/**
 * Ask Identity Toolkit whether the Google provider is actually configured
 * BEFORE burning a full redirect round-trip. Returns an error code to emit,
 * or null when Google is reachable (or the preflight itself was blocked, in
 * which case the normal flow proceeds).
 */
async function preflightGoogle(): Promise<string | null> {
  try {
    const res = await fetch(
      `https://www.googleapis.com/identitytoolkit/v3/relyingparty/createAuthUri?key=${firebaseConfig.apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          continueUri: window.location.origin + window.location.pathname,
        }),
      },
    );
    if (res.ok) return null;
    const j = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    const msg = (j?.error?.message || '').toUpperCase();
    if (msg.includes('OPERATION_NOT_ALLOWED') || msg.includes('OPERATION_NOT_FOUND')) {
      return 'auth/operation-not-allowed';
    }
    if (msg.includes('CONFIGURATION_NOT_FOUND')) {
      return 'auth/configuration-not-found';
    }
    // Any other 400 (e.g. MISSING_IDENTIFIER from an authorized-domain origin)
    // is inconclusive: fall through and let the real flow run.
    return null;
  } catch {
    return null; // offline or CORS-blocked: fall through to the normal flow
  }
}

export async function signIn(): Promise<boolean> {
  /* No account in the app; the settings row is hidden. */
  if (inApp()) return false;
  try {
    await boot();
    if (!auth) {
      emitAuthError('auth/offline');
      return false;
    }
    if (isTouchDevice) {
      // Phones and installed PWAs block OAuth popups; the redirect route is
      // the reliable one. getRedirectResult() completes it when we come back.
      const pre = await preflightGoogle();
      if (pre) {
        emitAuthError(pre);
        return false;
      }
      try {
        sessionStorage.setItem(REDIRECT_FLAG, '1');
      } catch {
        /* private mode: the flag is best effort */
      }
      await signInWithRedirect(auth, new GoogleAuthProvider());
      return true;
    }
    await signInWithPopup(auth, new GoogleAuthProvider());
    return true;
  } catch (e) {
    const code = (e as { code?: string })?.code || 'unknown';
    console.warn('[ink-studio] Google sign-in failed:', code);
    emitAuthError(code);
    return false;
  }
}

/**
 * Sign-in failures used to be swallowed (getRedirectResult caught-and-dropped,
 * signIn warned to console only), leaving the user a misleading "try again"
 * toast. Subscribers get the raw firebase code so the UI can say WHY.
 */
let authErrorCb: ((code: string) => void) | null = null;
// The redirect round-trip error can fire before React mounts its subscriber;
// keep it and hand it over on subscribe.
let pendingAuthError: string | null = null;

export function onAuthError(cb: (code: string) => void): () => void {
  authErrorCb = cb;
  if (pendingAuthError) {
    const code = pendingAuthError;
    pendingAuthError = null;
    cb(code);
  }
  return () => {
    if (authErrorCb === cb) authErrorCb = null;
  };
}

function emitAuthError(code: string): void {
  pendingAuthError = code;
  authErrorCb?.(code);
}

export async function signOut(): Promise<void> {
  try {
    if (!auth) return;
    await fbSignOut(auth);
  } catch {
    /* ignore */
  }
}

export function onUser(cb: (u: StudioUser | null) => void): () => void {
  userCb = cb;
  if (me) cb(me);
  return () => {
    if (userCb === cb) userCb = null;
  };
}

/**
 * v1.1 auto-pin: best-effort upload of an exported poster to the shared
 * "posters" collection (readable by the school wall under a public-read
 * rule). Returns false when signed out or on any failure; never throws.
 */
export async function uploadPoster(
  boardName: string,
  dataUrl: string,
  w: number,
  h: number,
): Promise<boolean> {
  if (inApp()) return false;
  try {
    await boot();
    const u = await cloudUser();
    await fsAddPoster(u, {
      owner: uid,
      board: boardName || 'Poster',
      data: dataUrl,
      w,
      h,
    });
    return true;
  } catch (e) {
    console.warn(
      '[ink-studio] poster auto-pin failed:',
      (e as { code?: string })?.code || 'unknown',
    );
    return false;
  }
}

/** Save pressed: flush any pending cloud write immediately. */
export function saveNow(): void {
  if (saveTimer !== null) {
    window.clearTimeout(saveTimer);
    saveTimer = null;
  }
  void flush();
}

export const boardCloud = {
  load,
  save,
  saveNow,
  localSnapshot,
  listBoards,
  upsertBoard,
  renameBoard,
  ensureIndex,
  lastOpenId,
  setLastOpenId,
  deleteBoard,
  signIn,
  signOut,
  onUser,
  onAuthError,
  uploadPoster,
};
