/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { reflowNodes } from './services/constraints';
import { decodeBoard } from './services/boardLink';
import { setTheme as applyTheme, storedTheme, subscribeTheme } from '../lib/theme';
import { inApp } from '../lib/shell';
import { saveBlob } from '../lib/saveBlob';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  FileCode,
  Image as ImageIcon,
  LayoutGrid,
  MousePointer,
  MousePointer2,
  Pencil,
  PenTool,
  Pipette,
  Redo2,
  Shapes,
  Trash2,
  Type,
  Undo2,
  Sticker,
} from 'lucide-react';
import {
  Artboard,
  BooleanOp,
  CanvasViewport,
  DesignTokens,
  EditorSnapshot,
  GridMode,
  MotionState,
  SceneNode,
  SheetTab,
  ToolId,
} from './types';
import {
  applyTokensToScene,
  ARTBOARD_PRESETS,
  COLOR_SYSTEMS,
  createInitialScene,
  STARTER_TOKENS,
} from './services/kitsData';

import { BENCHO_BLOCKS, buildBenchoNodes, buildBlockssoNodes, buildBeuiNodes } from './services/benchoKit';
import { itemOf } from '../studio';
import { PREVIEW_WIDTH, styleFor, type BlockStyle } from '../lib/studio';
import { KIT_CATALOG } from './services/kitsData';
import { deviceFrameFor, fitDeviceViewport } from './services/deviceFrames';
import { clamp, performBooleanOp, uid, anchorsToPathD } from './services/vectorMath';
import type { BlockAtom } from './services/blockAtoms';
import { VectorCanvas } from './components/VectorCanvas';
import { TesterOverlay } from './components/TesterOverlay';
import { SwapIconSheet, type SwapTarget } from './components/SwapIconSheet';
import { ensureCatalog, getCatalog, type IconGeom } from './services/blockIcons';
import { GooeyToolWheel, WheelItem } from './components/GooeyToolWheel';
import { MobileThumbBar, MobileSelectionRow } from './components/MobileThumbBar';
import { CanvasQuickMenu, type CanvasQuickMenuKind } from './components/CanvasQuickMenu';
import { MobileGuide } from './components/MobileGuide';
import { WheelSettingsSheet } from './components/WheelSettingsSheet';
import { exportPoster, exportPosterBlob, exportSvg } from './services/posterExport';
import { blockCardElement, blockCssText, downloadBlockCss, downloadBlockHtml, downloadBlockPng, downloadBlockZip } from './services/htmlExport';
import { TopBar } from './components/TopBar';
import { downloadBoardFile, parseBoardEnvelope } from './services/boardFile';
import { StudioSheet } from './components/StudioSheet';
import { SourcePanel } from './components/SourcePanel';
import { DsPanel, type DsEntry } from './components/DsPanel';
import { TimelinePocket } from './components/TimelinePocket';
import { loadWheelSettings, subscribeWheelSettings, WHEEL_ACCENTS } from './services/wheelSettings';
import { ArtboardPanel } from './components/ArtboardPanel';
import { BoardsScreen } from './components/BoardsScreen';
import { renderBoardThumb } from './services/boardThumb';
import { boardCloud, type BoardMeta } from './services/boardCloud';

const MAX_HISTORY = 100;

function normalizeRotation(deg: number): number {
  return ((deg + 180) % 360 + 360) % 360 - 180;
}

function vibrateLight(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(8);
  }
}

function sanitizeArtboards(raw: unknown, base: Artboard): Artboard[] {
  if (Array.isArray(raw)) {
    const list = (raw as Record<string, unknown>[])
      .filter((a) => a && typeof a === 'object' && typeof a.width === 'number' && typeof a.height === 'number')
      .map((a, i) => {
        const device = typeof a.device === 'string' ? a.device : undefined;
        const frame = deviceFrameFor(device);
        return {
          id: typeof a.id === 'string' && a.id ? a.id : `ab-${i}`,
          name: typeof a.name === 'string' ? a.name : `Artboard ${i + 1}`,
          x: typeof a.x === 'number' ? a.x : 0,
          y: typeof a.y === 'number' ? a.y : 0,
          width: frame ? frame.screenWidth : (a.width as number),
          height: frame ? frame.screenHeight : (a.height as number),
          background: typeof a.background === 'string' ? a.background : 'transparent',
          radius: typeof a.radius === 'number' ? a.radius : 16,
          device,
          deviceFinish: typeof a.deviceFinish === 'string' ? a.deviceFinish : undefined,
        };
      }) as Artboard[];
    if (list.length > 0) return list;
  }
  const baseRadius = typeof base.radius === 'number' ? base.radius : 16;
  return [{ ...base, radius: baseRadius }];
}

// Local-first paint: the last saved board renders on the very first frame,
// so the demo scene never flashes while cloud sync resolves (bug fix, Dec 3, 2026).
const MOBILE_GUIDE_KEY = 'ink-mobile-guide-v1';

const INITIAL_BOARD_ID = boardCloud.lastOpenId() || 'default';
const LOCAL_BOOT = (() => {
  const shared = typeof location !== 'undefined' ? decodeBoard(location.hash) : null;
  return (shared ?? boardCloud.localSnapshot(INITIAL_BOARD_ID)) as ReturnType<typeof boardCloud.localSnapshot>;
})();

export const App: React.FC = () => {
  /*
    One theme for the whole site. The lab stores the switch as data-theme on
    <html> and a localStorage key; the studio reads and writes those instead
    of a private 'ink-studio-theme', so moving between Studio and Explore, or
    reloading, never changes the colour under you.
  */
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const current = document.documentElement.dataset.theme
      if (current === 'dark' || current === 'light') return current
      const stored = storedTheme()
      if (stored) return stored
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    } catch { return 'dark'; }
  });
  const [tokens, setTokens] = useState<DesignTokens>(() => {
    const t = LOCAL_BOOT?.tokens as Partial<DesignTokens> | undefined;
    return t ? { ...COLOR_SYSTEMS[0], ...t } : COLOR_SYSTEMS[0];
  });
  const [artboards, setArtboards] = useState<Artboard[]>(() =>
    sanitizeArtboards(
      (LOCAL_BOOT as { artboards?: unknown } | undefined)?.artboards,
      ((): Artboard => {
        const a = LOCAL_BOOT?.artboard as Partial<Artboard> | undefined;
        return a ? ({ ...ARTBOARD_PRESETS[0], ...a } as Artboard) : { ...ARTBOARD_PRESETS[0] };
      })()
    )
  );
  const [activeArtboardId, setActiveArtboardId] = useState<string>(() => artboards[0]?.id ?? ARTBOARD_PRESETS[0].id);
  const [recentDeviceIds, setRecentDeviceIds] = useState<string[]>([]);
  const rememberDevice = useCallback((deviceId: string) => {
    if (!deviceId) return;
    setRecentDeviceIds((prev) => [deviceId, ...prev.filter((id) => id !== deviceId)].slice(0, 4));
  }, []);
  const artboardsRef = useRef<Artboard[]>(artboards);
  artboardsRef.current = artboards;
  const artboard = useMemo<Artboard>(
    () => artboards.find((a) => a.id === activeArtboardId) ?? artboards[0],
    [artboards, activeArtboardId]
  );
  const activeArtboardIdRef = useRef(activeArtboardId);
  activeArtboardIdRef.current = activeArtboardId;
  const setArtboard = useCallback((updater: Artboard | ((prev: Artboard) => Artboard)) => {
    const id = activeArtboardIdRef.current;
    setArtboards((prev) =>
      prev.map((a) => (a.id === id ? (typeof updater === 'function' ? (updater as (p: Artboard) => Artboard)(a) : updater) : a))
    );
  }, []);
  const [artboardPanelId, setArtboardPanelId] = useState<string | null>(null);
  const [nodes, setNodes] = useState<SceneNode[]>(() => {
    const n = LOCAL_BOOT?.nodes;
    return Array.isArray(n) ? (n as unknown as SceneNode[]) : createInitialScene(STARTER_TOKENS);
  });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [activeTool, setActiveTool] = useState<ToolId>('select');
  const [activeAsset, setActiveAsset] = useState<'shapes' | 'kits' | 'images' | 'icons' | 'figma'>('shapes');
  const [activeSheet, setActiveSheet] = useState<SheetTab>(null);
  const [frameNameFocus, setFrameNameFocus] = useState(false);
  const [wheelsOpen, setWheelsOpen] = useState<'left' | 'right' | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [canvasBusy, setCanvasBusy] = useState(false);
  const [textEditing, setTextEditing] = useState(false);
  const [quickMenu, setQuickMenu] = useState<{ kind: CanvasQuickMenuKind; x: number; y: number } | null>(null);
  const rotateBaselineRef = useRef<SceneNode[] | null>(null);
  const rotateLiveRef = useRef<SceneNode[] | null>(null);
  const rotateStepRef = useRef<number | null>(null);
  const [sourceFor, setSourceFor] = useState<string | null>(null);
  const [wheelSettingsOpen, setWheelSettingsOpen] = useState(false);
  const [wheelPalette, setWheelPalette] = useState<'goo' | 'heat'>(() => loadWheelSettings().palette);
  useEffect(() => subscribeWheelSettings(() => setWheelPalette(loadWheelSettings().palette)), []);
  const [activeColor, setActiveColor] = useState<string>(COLOR_SYSTEMS[0].primary);

  const openStudioSheet = useCallback((tab: SheetTab) => {
    if (tab === 'shapes' || tab === 'kits' || tab === 'images' || tab === 'figma') {
      setActiveAsset(tab);
    }
    setActiveSheet(tab);
  }, []);

  const openFrameSheet = useCallback((options?: { focusName?: boolean }) => {
    setArtboardPanelId(null);
    setFrameNameFocus(!!options?.focusName);
    openStudioSheet('frame');
  }, [openStudioSheet]);

  useEffect(() => {
    if (activeSheet !== 'frame') setFrameNameFocus(false);
  }, [activeSheet]);

  const toggleStudioSheet = useCallback((tab: Exclude<SheetTab, null>) => {
    if (tab === 'shapes' || tab === 'kits' || tab === 'images' || tab === 'figma') {
      setActiveAsset(tab);
    }
    setActiveSheet((curr) => (curr === tab ? null : tab));
  }, []);

  const [gridMode, setGridMode] = useState<GridMode>('dots');
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [snapToPixel, setSnapToPixel] = useState(true);
  const [smartGuides, setSmartGuides] = useState(true);

  const [viewport, setViewport] = useState<CanvasViewport>({
    panX: 0,
    panY: 16,
    zoom: 1,
    rotation: 0,
  });

  const [motion, setMotion] = useState<MotionState>(() => {
    const m = (LOCAL_BOOT?.motion ?? {}) as object;
    return {
      durationMs: 2400,
      bpm: 120,
      beatSnap: false,
      cutOnMotion: false,
      loop: true,
      ...m,
      isPlaying: false,
      currentTimeMs: 0,
    };
  });

  /* The site owns the switch (src/lib/theme.ts): apply it, and follow it when
     the site bar's toggle changes it while the studio is open. */
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(
    () => subscribeTheme((next) => setTheme((prev) => (prev === next ? prev : next))),
    []
  );

  // Accessibility: prefers-reduced-motion gating
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Live aria-live announcement
  const [announcement, setAnnouncement] = useState<{ message: string; undo: boolean } | null>(null);
  const [atomPick, setAtomPick] = useState<{ nodeId: string; atomId: string; atom: BlockAtom } | null>(null);
  /* Pieces of the catalogue blocks, reported by LabLayer after each collect. */
  const [labAtoms, setLabAtoms] = useState<Record<string, BlockAtom[]>>({});
  const handleLabAtoms = useCallback((nodeId: string, atoms: BlockAtom[]) => {
    setLabAtoms((prev) => ({ ...prev, [nodeId]: atoms }));
  }, []);
  const [iconPaths, setIconPaths] = useState<Record<string, string>>({});
  useEffect(() => {
    let dead = false;
    Promise.all([import('./services/iconCatalog'), Promise.resolve({ anchorsToPathD })]).then(([ic, vm]) => {
      if (dead) return;
      const map: Record<string, string> = {};
      for (const e of ic.ICON_CATALOG) {
        try { map[e.name] = vm.anchorsToPathD(e.anchors, true); } catch { /* ignore */ }
      }
      setIconPaths(map);
    }).catch(() => undefined);
    return () => { dead = true; };
  }, []);
  const [selScreenBox, setSelScreenBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const announceTimerRef = useRef<number | null>(null);
  const undoRef = useRef<() => void>(() => {});

  // ---- Phone (mobile-first) shell: boards list / canvas.
  // Desktop keeps the existing single-tree layout untouched.
  const [isPhone, setIsPhone] = useState<boolean>(() => window.matchMedia('(max-width: 699px)').matches);
  // Update reloads land back where the user was: the freshness check below saves
  // the phone screen before window.location.reload(), and boot restores it (Dec 6, 2026).
  const [phoneNav, setPhoneNav] = useState<'boards' | 'canvas'>(() => {
    let nav: 'boards' | 'canvas' = 'boards';
    try {
      if (sessionStorage.getItem('ink-studio-restore-nav') === 'canvas') nav = 'canvas';
      sessionStorage.removeItem('ink-studio-restore-nav');
    } catch { /* storage off: boards */ }
    return nav;
  });
  const phoneNavRef = useRef<'boards' | 'canvas'>(phoneNav);
  phoneNavRef.current = phoneNav;
  const [guideOpen, setGuideOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia('(max-width: 699px)').matches) return false;
    try {
      return localStorage.getItem(MOBILE_GUIDE_KEY) !== 'done';
    } catch {
      return true;
    }
  });
  const [boards, setBoards] = useState<BoardMeta[]>(() => boardCloud.ensureIndex());
  const [activeBoardId, setActiveBoardId] = useState<string>(INITIAL_BOARD_ID);
  const activeBoardIdRef = useRef(INITIAL_BOARD_ID);
  const latestRef = useRef({ nodes, artboard, tokens, motion, artboards });
  latestRef.current = { nodes, artboard, tokens, motion, artboards };
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 699px)');
    const onChange = (): void => setIsPhone(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const announce = useCallback((msg: string, options?: { undo?: boolean; durationMs?: number }) => {
    const undo = !!options?.undo;
    setAnnouncement({ message: msg, undo });
    if (announceTimerRef.current) window.clearTimeout(announceTimerRef.current);
    announceTimerRef.current = window.setTimeout(() => {
      announceTimerRef.current = null;
      setAnnouncement(null);
    }, options?.durationMs ?? (undo ? 5000 : 2400));
  }, []);

  useEffect(() => () => {
    if (announceTimerRef.current) window.clearTimeout(announceTimerRef.current);
  }, []);

  /* Focus mode and the phone corner tools. Opening a sheet, leaving Select,
     editing text, or entering Focus mode closes the expanded wheel. A canvas
     drag only pauses it, so the open wheel returns on pointer release. */
  useEffect(() => {
    if (activeSheet !== null) setFocusMode(false);
  }, [activeSheet]);

  useEffect(() => {
    if (activeSheet !== null || activeTool !== 'select' || textEditing || focusMode) {
      setWheelsOpen(null);
    }
  }, [activeSheet, activeTool, textEditing, focusMode]);

  /* The long-press quick menu closes when its context changes. */
  useEffect(() => {
    if (quickMenu) setQuickMenu(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTool, activeSheet, selectedIds, focusMode, phoneNav]);

  useEffect(() => {
    rotateBaselineRef.current = null;
    rotateLiveRef.current = null;
    rotateStepRef.current = null;
  }, [selectedIds, activeTool, activeSheet, quickMenu]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (focusMode) setFocusMode(false);
      else if (wheelsOpen !== null) setWheelsOpen(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusMode, wheelsOpen]);

  useEffect(() => {
    let lastWidth = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      setFocusMode(false);
      setWheelsOpen(null);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  /* Deploy freshness: when the tab regains visibility, fetch the deployed shell
     network-first and compare its bundle name with the running one; a newer
     deploy reloads once so updates always reach the phone. */
  const lastUpdateCheckRef = useRef(0);
  const updatePendingRef = useRef<{ hash: string; at: number } | null>(null);
  useEffect(() => {
    let dead = false;
    const check = async () => {
      if (dead || document.visibilityState !== 'visible') return;
      try { if (sessionStorage.getItem('ink-studio-updated-once')) return; } catch { /* storage off */ }
      const now = Date.now();
      if (now - lastUpdateCheckRef.current < 15000) return;
      lastUpdateCheckRef.current = now;
      try {
        const res = await fetch(import.meta.env.BASE_URL, { cache: 'reload' });
        if (!res.ok) return;
        const html = await res.text();
        const m = html.match(/assets\/(main-[A-Za-z0-9_-]+\.js)/);
        const running = Array.from(document.querySelectorAll('script[src]'))
          .map((el) => (el as HTMLScriptElement).src)
          .join(' ');
        // Reload only when a newer deploy is confirmed twice, 20s apart, and never
        // more than once per session: a stale CDN/SW shell otherwise loops the app
        // into endless catch-up reloads (Dec 6, 2026).
        if (m && running.indexOf(m[1]) === -1) {
          const pending = updatePendingRef.current;
          if (pending && pending.hash === m[1] && now - pending.at > 20000) {
            try { sessionStorage.setItem('ink-studio-updated-once', '1'); } catch { /* storage off */ }
            try { sessionStorage.setItem('ink-studio-restore-nav', phoneNavRef.current); } catch { /* storage off */ }
            announce('New version available: updating');
            window.location.reload();
          } else if (!pending || pending.hash !== m[1]) {
            updatePendingRef.current = { hash: m[1], at: now };
          }
        } else if (m) {
          updatePendingRef.current = null;
        }
      } catch {
        /* offline: skip */
      }
    };
    document.addEventListener('visibilitychange', check);
    const t = window.setTimeout(check, 5000);
    return () => {
      dead = true;
      document.removeEventListener('visibilitychange', check);
      window.clearTimeout(t);
    };
  }, [announce]);

  const handleExportPoster = useCallback(async () => {
    try {
      await exportPoster({ artboard });
      announce('Poster exported');
    } catch (e) {
      console.error('[poster-export]', e);
      announce(`Export failed: ${e instanceof Error ? e.message : 'unknown'}`);
    }
  }, [artboard, announce]);

  // 100-deep Undo / Redo History
  const undoStackRef = useRef<EditorSnapshot[]>([]);
  const redoStackRef = useRef<EditorSnapshot[]>([]);
  const [historyTick, setHistoryTick] = useState(0);
  /* A slider fires many commits for one gesture. Puck groups them: the same
     piece edited again inside the window keeps one history entry. */
  const lastCommitKeyRef = useRef('');
  const lastCommitAtRef = useRef(0);

  const snapshotCurrent = useCallback((): EditorSnapshot => ({
    nodes: JSON.parse(JSON.stringify(nodes)),
    selectedIds: [...selectedIds],
    artboard: { ...artboard },
    artboards: JSON.parse(JSON.stringify(artboards)),
    activeArtboardId,
    tokens: { ...tokens },
  }), [nodes, selectedIds, artboard, artboards, activeArtboardId, tokens]);

  const commitNodes = useCallback(
    (nextNodes: SceneNode[], label?: string, baselineNodes?: SceneNode[], coalesceKey?: string) => {
      const snap = snapshotCurrent();
      /* Gesture commits (drag/resize/rotate) arrive AFTER live updates already
         changed `nodes`, so snapshotCurrent() alone would snapshot the moved
         state and undo would restore it unchanged. A baseline passed by the
         gesture site is the true pre-gesture state to undo into. */
      if (baselineNodes) {
        snap.nodes = JSON.parse(JSON.stringify(baselineNodes));
      }
      const now = Date.now();
      const merge = !!coalesceKey
        && lastCommitKeyRef.current === coalesceKey
        && now - lastCommitAtRef.current < 1200
        && undoStackRef.current.length > 0;
      lastCommitKeyRef.current = coalesceKey || '';
      lastCommitAtRef.current = now;
      if (!merge) {
        undoStackRef.current.push(snap);
        if (undoStackRef.current.length > MAX_HISTORY) {
          undoStackRef.current.shift();
        }
        redoStackRef.current = [];
      }
      setNodes(nextNodes);
      setHistoryTick((t) => t + 1);
      if (label) announce(label, { undo: true });
    },
    [snapshotCurrent, announce]
  );

  const finishGuide = useCallback(() => {
    try {
      localStorage.setItem(MOBILE_GUIDE_KEY, 'done');
    } catch {
      /* storage off: still close for this visit */
    }
    setGuideOpen(false);
    requestAnimationFrame(() => {
      const canvas = document.querySelector<HTMLElement>('[role="application"]');
      if (!canvas) return;
      if (!canvas.hasAttribute('tabindex')) canvas.setAttribute('tabindex', '-1');
      canvas.focus({ preventScroll: true });
    });
  }, []);

  const handleUndo = useCallback(() => {
    const prev = undoStackRef.current.pop();
    if (!prev) return;
    lastCommitKeyRef.current = '';
    redoStackRef.current.push(snapshotCurrent());
    setNodes(prev.nodes);
    setSelectedIds(prev.selectedIds);
    if (prev.artboards) {
      setArtboards(JSON.parse(JSON.stringify(prev.artboards)));
      if (prev.activeArtboardId && prev.artboards.some((a) => a.id === prev.activeArtboardId)) {
        setActiveArtboardId(prev.activeArtboardId);
      }
    } else {
      setArtboard(prev.artboard);
    }
    setTokens(prev.tokens);
    setHistoryTick((t) => t + 1);
    setAnnouncement((cur) => (cur ? { ...cur, undo: false } : cur));
    announce('Undid last action');
  }, [snapshotCurrent, announce]);
  useEffect(() => {
    undoRef.current = handleUndo;
  }, [handleUndo]);

  const handleRedo = useCallback(() => {
    const next = redoStackRef.current.pop();
    if (!next) return;
    lastCommitKeyRef.current = '';
    undoStackRef.current.push(snapshotCurrent());
    setNodes(next.nodes);
    setSelectedIds(next.selectedIds);
    if (next.artboards) {
      setArtboards(JSON.parse(JSON.stringify(next.artboards)));
      if (next.activeArtboardId && next.artboards.some((a) => a.id === next.activeArtboardId)) {
        setActiveArtboardId(next.activeArtboardId);
      }
    } else {
      setArtboard(next.artboard);
    }
    setTokens(next.tokens);
    setHistoryTick((t) => t + 1);
    announce('Redid action');
  }, [snapshotCurrent, announce]);

  const handleDuplicate = useCallback(() => {
    if (selectedIds.length === 0) return;
    const clones: SceneNode[] = [];
    const newIds: string[] = [];
    const cloneGid = nodes.some((n) => selectedIds.includes(n.id) && n.groupId)
      ? 'grp_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
      : null;
    nodes.forEach((n) => {
      if (selectedIds.includes(n.id)) {
        const cloneId = uid(n.type);
        clones.push({
          ...JSON.parse(JSON.stringify(n)),
          id: cloneId,
          name: `${n.name} Copy`,
          x: n.x + 16,
          y: n.y + 16,
          ...(n.groupId && cloneGid ? { groupId: cloneGid } : {}),
        });
        newIds.push(cloneId);
      }
    });
    commitNodes([...nodes, ...clones], `Duplicated ${clones.length} object(s)`);
    setSelectedIds(newIds);
  }, [selectedIds, nodes, commitNodes]);

  /* Variants: a linked copy of one block type. Every member keeps its own
     icon, count and transform; the chip cycles the selected member's icon in
     place through the group's icon set (per-variant iconOverrides). */
  const [, bumpIconCatalogV] = useState(0);
  useEffect(() => {
    let on = true;
    ensureCatalog().then(() => { if (on) bumpIconCatalogV((t) => t + 1); });
    return () => { on = false; };
  }, []);


  const handleCycleVariant = useCallback((dir: 1 | -1) => {
    if (selectedIds.length !== 1) return;
    const sel = nodes.find((n) => n.id === selectedIds[0]);
    if (!sel || !sel.variantGroupId) return;
    const group = nodes.filter((n) => n.variantGroupId === sel.variantGroupId);
    const sig = (n: SceneNode) => JSON.stringify(n.iconOverrides || {});
    const configs: { sig: string; overrides: NonNullable<SceneNode['iconOverrides']> }[] = [];
    for (const m of group) {
      const sg = sig(m);
      if (!configs.some((c) => c.sig === sg)) configs.push({ sig: sg, overrides: m.iconOverrides || {} });
    }
    if (configs.length < 2) return;
    const cur = sig(sel);
    const at = Math.max(0, configs.findIndex((c) => c.sig === cur));
    const pick = configs[(at + dir + configs.length) % configs.length];
    const nameOf = (ov: Record<string, unknown>) => {
      const vals = Object.values(ov);
      const g = vals.length ? getCatalog()?.get(String(vals[0])) : null;
      return g ? g.name : 'Original';
    };
    const label = nameOf(pick.overrides);
    commitNodes(
      nodes.map((n) => (n.id === sel.id ? { ...n, iconOverrides: { ...pick.overrides } } : n)),
      `Switched variant to ${label}`
    );
  }, [selectedIds, nodes, commitNodes]);

  const variantChip = useMemo(() => {
    if (selectedIds.length !== 1) return null;
    const sel = nodes.find((n) => n.id === selectedIds[0]);
    if (!sel || !sel.variantGroupId) return null;
    const group = nodes.filter((n) => n.variantGroupId === sel.variantGroupId);
    const sig = (n: SceneNode) => JSON.stringify(n.iconOverrides || {});
    const configs: { sig: string; overrides: NonNullable<SceneNode['iconOverrides']> }[] = [];
    for (const m of group) {
      const sg = sig(m);
      if (!configs.some((c) => c.sig === sg)) configs.push({ sig: sg, overrides: m.iconOverrides || {} });
    }
    if (configs.length < 2) return null;
    const cur = sig(sel);
    const idx = Math.max(0, configs.findIndex((c) => c.sig === cur));
    const nameOf = (ov: Record<string, unknown>) => {
      const vals = Object.values(ov);
      const g = vals.length ? getCatalog()?.get(String(vals[0])) : null;
      return g ? g.name : 'Original';
    };
    return { idx, count: configs.length, label: nameOf(configs[idx].overrides) };
  }, [selectedIds, nodes, bumpIconCatalogV]);

  const [swapTarget, setSwapTarget] = useState<SwapTarget | null>(null);
  const handleSwapIconPick = useCallback((entry: IconGeom & { brand?: import('./services/iconify').BrandIconData }) => {
    if (!swapTarget) return;
    if (swapTarget.kind === 'path') {
      commitNodes(
        nodes.map((n) => (n.id === swapTarget.nodeId ? { ...n, anchors: entry.anchors, name: entry.name, iconId: entry.id } : n)),
        `Swapped icon to ${entry.name}`
      );
    } else if (swapTarget.kind === 'atom') {
      const n0 = nodes.find((x) => x.id === swapTarget.nodeId);
      if (!n0) { setSwapTarget(null); return; }
      const value = entry.brand ? entry.brand.ic : entry.id;
      if ((n0 as { srcSource?: string }).srcSource) {
        commitNodes(
          nodes.map((n) => (n.id === n0.id ? { ...n, iconOverrides: { ...(n.iconOverrides || {}), [swapTarget.iconName]: entry.brand || entry.id } } : n)),
          `Swapped icon to ${entry.name}`
        );
      } else {
        const cur = ((n0 as { atomEdits?: Record<string, unknown> }).atomEdits || {}) as Record<string, unknown>;
        commitNodes(
          nodes.map((n) => (n.id === n0.id ? {
            ...n,
            iconOverrides: entry.brand ? { ...(n.iconOverrides || {}), [value]: entry.brand } : n.iconOverrides,
            atomEdits: { ...cur, [swapTarget.atomId]: { ...(cur[swapTarget.atomId] || {}), icon: value } },
          } : n)),
          `Swapped icon to ${entry.name}`
        );
      }
    } else {
      const value = entry.brand ? entry.brand : entry.id;
      commitNodes(
        nodes.map((n) => (n.id === swapTarget.nodeId ? { ...n, iconOverrides: { ...(n.iconOverrides || {}), [swapTarget.iconName]: value } } : n)),
        `Swapped block icon to ${entry.name}`
      );
    }
    setSwapTarget(null);
  }, [swapTarget, nodes, commitNodes]);

  const handleDelete = useCallback(() => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    const next = nodes.filter((n) => !selectedIds.includes(n.id));
    setSelectedIds([]);
    commitNodes(next, `Deleted ${count} object(s)`);
  }, [selectedIds, nodes, commitNodes]);

  const handleUpdateNode = useCallback(
    (id: string, patch: Partial<SceneNode>, commit = false) => {
      const next = nodes.map((n) => (n.id === id ? { ...n, ...patch } : n));
      if (commit) {
        commitNodes(next);
      } else {
        setNodes(next);
      }
    },
    [nodes, commitNodes]
  );

  const handleOpenSource = useCallback((id: string) => {
    setActiveSheet(null);
    setSourceFor(id);
  }, []);

  const handleApplySource = useCallback((id: string, text: string) => {
    handleUpdateNode(id, { srcSource: text }, true);
    setSourceFor(null);
    announce('Applied: the block re-rendered from its own source');
  }, [handleUpdateNode, announce]);

  const handleResetSource = useCallback((id: string) => {
    handleUpdateNode(id, { srcSource: undefined }, true);
    setSourceFor(null);
    announce("Source reset to the block's original");
  }, [handleUpdateNode, announce]);

  const handleBooleanOp = useCallback(
    (op: BooleanOp) => {
      if (selectedIds.length < 2) {
        announce('Select at least 2 overlapping shapes for Pathfinder');
        return;
      }
      const selectedList = nodes.filter((n) => selectedIds.includes(n.id));
      let acc = selectedList[0];
      for (let i = 1; i < selectedList.length; i++) {
        const merged = performBooleanOp(acc, selectedList[i], op);
        if (!merged) {
          announce(`Pathfinder ${op} produced an empty path`);
          return;
        }
        acc = merged;
      }
      const remaining = nodes.filter((n) => !selectedIds.includes(n.id));
      const next = [...remaining, acc];
      setSelectedIds([acc.id]);
      commitNodes(next, `Pathfinder ${op} applied`);
    },
    [selectedIds, nodes, commitNodes, announce]
  );

  const handleApplyTokens = useCallback(
    (nextTokens: DesignTokens) => {
      setTokens(nextTokens);
      setActiveColor(nextTokens.primary);
      const rethemed = applyTokensToScene(nodes, nextTokens);
      commitNodes(rethemed, `Applied ${nextTokens.name} tokens`);
    },
    [nodes, commitNodes]
  );

  /* Kit drops land where the user is looking: the center of the VISIBLE
     board area (phone chrome excluded), not the artboard's geometric
     center, which at phone widths maps off-screen. Reads the live camera
     transform off the canvas so the drop point matches what is actually
     rendered; falls back to the viewport-state math if it cannot. */
  const dropZone = useCallback(() => {
    const svg = typeof document !== 'undefined' ? document.getElementById('board-svg') : null;
    const cam = typeof document !== 'undefined' ? document.getElementById('camera-g') : null;
    const r = svg ? svg.getBoundingClientRect() : null;
    const nums = cam && r ? (cam.getAttribute('transform')?.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number) : [];
    const useCam = !!(r && r.width > 0 && nums.length >= 5 && nums[2] > 0.01);
    const cw = r && r.width > 0 ? r.width : window.innerWidth;
    const ch = r && r.height > 0 ? r.height : window.innerHeight;
    const T = (r ? r.left : 0) + (useCam ? nums[0] : cw / 2 + viewport.panX);
    const Ty = (r ? r.top : 0) + (useCam ? nums[1] : ch / 2 + viewport.panY);
    const z = useCam ? nums[2] : viewport.zoom;
    /* The camera's second translate is the NEGATED artboard center. */
    const cx = useCam ? -nums[3] : artboard.x + artboard.width / 2;
    const cy = useCam ? -nums[4] : artboard.y + artboard.height / 2;
    const toBoard = (sx: number, sy: number) => ({ x: (sx - T) / z + cx, y: (sy - Ty) / z + cy });
    const margin = 34;
    const yTop = Math.min(128, ch * 0.2);
    const yBottom = Math.max(ch - 206, ch * 0.6);
    const tl = toBoard((r ? r.left : 0) + margin, (r ? r.top : 0) + yTop);
    const br = toBoard((r ? r.left : 0) + cw - margin, (r ? r.top : 0) + yBottom);
    const center = toBoard((r ? r.left : 0) + cw / 2, (r ? r.top : 0) + (yTop + yBottom) / 2);
    return { center, keepVisible: { x1: tl.x, y1: tl.y, x2: br.x, y2: br.y } };
  }, [viewport.panX, viewport.panY, viewport.zoom, artboard.x, artboard.y, artboard.width, artboard.height]);

  const handleDropBencho = useCallback(
    (blockId: string) => {
      const block = BENCHO_BLOCKS.find((b) => b.id === blockId);
      if (!block) return;
      const { center, keepVisible } = dropZone();
      if (block.kind === 'bs') {
        const createdBs = placeClearOf(nodes, buildBlockssoNodes(tokens, center, block), keepVisible);
        commitNodes([...nodes, ...createdBs], `Added ${block.name} to board`);
        setSelectedIds(createdBs.map((c) => c.id));
        if (window.innerWidth < 768) setActiveSheet(null);
        return;
      }
      if (block.kind === 'be') {
        const createdBu = placeClearOf(nodes, buildBeuiNodes(tokens, center, block), keepVisible);
        commitNodes([...nodes, ...createdBu], `Added ${block.name} to board`);
        setSelectedIds(createdBu.map((c) => c.id));
        if (window.innerWidth < 768) setActiveSheet(null);
        return;
      }
      const created = placeClearOf(nodes, buildBenchoNodes(tokens, center, block), keepVisible);
      commitNodes([...nodes, ...created], `Added ${block.name} to board`);
      setSelectedIds(created.map((c) => c.id));
      if (window.innerWidth < 768) {
        setActiveSheet(null);
      }
    },
    [artboard, tokens, nodes, commitNodes, dropZone]
  );

  /* Motion Lab catalogue items land as one component node. The node keeps the
     block's declared width and LabLayer renders the installed component through
     the bench at exactly that width — never scaled to the artboard. */
  const handleDropLab = useCallback(
    (itemId: string) => {
      const item = itemOf(itemId);
      if (!item) return;
      const { center } = dropZone();
      const w = item.frame ?? PREVIEW_WIDTH[item.brand];
      const h = 420;
      const node = {
        id: uid('ml'),
        name: item.name,
        type: 'component',
        labItem: item.id,
        labStyle: styleFor(item),
        x: Math.round(center.x - w / 2),
        y: Math.round(center.y - h / 2),
        width: w,
        height: h,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        fill: 'transparent',
        stroke: 'transparent',
        strokeWidth: 0,
        opacity: 1,
        blendMode: 'normal',
        visible: true,
        locked: false,
        effects: [],
        keyframes: {},
        staggerMs: 0,
      } as unknown as SceneNode;
      commitNodes([...nodes, node], `Added ${item.name} to board`);
      setSelectedIds([node.id]);
      if (window.innerWidth < 768) setActiveSheet(null);
    },
    [nodes, commitNodes, dropZone]
  );


  const handleDropDs = useCallback(
    (e: DsEntry) => {
      const { center, keepVisible } = dropZone();
      const natW = e.w || 600;
      const natH = e.h || 600;
      const ratio = natW / Math.max(1, natH);
      let w = Math.min(300, artboard.width - 40);
      let h = Math.round(w / Math.max(0.25, ratio));
      if (h < 64) { h = 64; w = Math.round(h * ratio); }
      const node = {
        id: uid('ds'),
        name: (e.name || 'Asset').slice(0, 42),
        type: 'image',
        x: Math.round(center.x - w / 2),
        y: Math.round(center.y - h / 2),
        width: w,
        height: h,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        fill: '#18181B',
        stroke: 'transparent',
        strokeWidth: 0,
        opacity: 1,
        blendMode: 'normal',
        visible: true,
        locked: false,
        cornerRadius: 8,
        imageUrl: e.url,
        effects: [],
      } as unknown as SceneNode;
      const created = placeClearOf(nodes, [node], keepVisible);
      commitNodes([...nodes, ...created], `Dropped ${e.name}`);
      setSelectedIds(created.map((c) => c.id));
      if (window.innerWidth < 768) setDsOpen(false);
    },
    [artboard, nodes, commitNodes, dropZone]
  );

  const placeClearOf = useCallback(
    (existing: SceneNode[], created: SceneNode[], keepVisible?: { x1: number; y1: number; x2: number; y2: number }): SceneNode[] => {
      if (!created.length) return created;
      const box = (ns: SceneNode[]) => {
        const x1 = Math.min(...ns.map((n) => n.x));
        const y1 = Math.min(...ns.map((n) => n.y));
        const x2 = Math.max(...ns.map((n) => n.x + n.width));
        const y2 = Math.max(...ns.map((n) => n.y + n.height));
        return { x1, y1, x2, y2 };
      };
      const hit = (b: { x1: number; y1: number; x2: number; y2: number }) =>
        existing.some((n) => n.x < b.x2 - 8 && n.x + n.width > b.x1 + 8 && n.y < b.y2 - 8 && n.y + n.height > b.y1 + 8);
      const step = 64;
      const fits = (b: { x1: number; y1: number; x2: number; y2: number }) =>
        !keepVisible ||
        (b.x1 >= keepVisible.x1 + 2 && b.y1 >= keepVisible.y1 + 2 && b.x2 <= keepVisible.x2 - 2 && b.y2 <= keepVisible.y2 - 2);
      const offs: Array<{ dx: number; dy: number }> = [];
      for (let c = -12; c <= 12; c++) {
        for (let rw = -16; rw <= 16; rw++) offs.push({ dx: c * step, dy: rw * step });
      }
      offs.sort(
        (a, b) =>
          Math.max(Math.abs(a.dx), Math.abs(a.dy)) - Math.max(Math.abs(b.dx), Math.abs(b.dy)) ||
          a.dx * a.dx + a.dy * a.dy - (b.dx * b.dx + b.dy * b.dy) ||
          a.dy - b.dy ||
          a.dx - b.dx
      );
      let fallback: SceneNode[] | null = null;
      for (const o of offs) {
        const moved = created.map((n) => ({ ...n, x: n.x + o.dx, y: n.y + o.dy }));
        const b = box(moved);
        if (hit(b)) continue;
        if (fits(b)) return moved;
        if (!fallback) fallback = moved;
      }
      /* Nothing fits the visible band cleanly (a block larger than the band,
         or every fitting spot is taken): fall back to the clearest spot, then
         clamp it into the band so the block stays as visible as possible. */
      const clampInto = (ns: SceneNode[]) => {
        if (!keepVisible) return ns;
        const b = box(ns);
        const bw = keepVisible.x2 - keepVisible.x1;
        const bh = keepVisible.y2 - keepVisible.y1;
        /* A block wider or taller than the band can't be pushed inside; center
           its overflow on the band instead of pinning one edge off-screen. */
        const sx = b.x2 - b.x1 > bw
          ? (keepVisible.x1 + keepVisible.x2) / 2 - (b.x1 + b.x2) / 2
          : b.x1 < keepVisible.x1 ? keepVisible.x1 - b.x1 : b.x2 > keepVisible.x2 ? keepVisible.x2 - b.x2 : 0;
        const sy = b.y2 - b.y1 > bh
          ? (keepVisible.y1 + keepVisible.y2) / 2 - (b.y1 + b.y2) / 2
          : b.y1 < keepVisible.y1 ? keepVisible.y1 - b.y1 : b.y2 > keepVisible.y2 ? keepVisible.y2 - b.y2 : 0;
        return sx || sy ? ns.map((n) => ({ ...n, x: n.x + sx, y: n.y + sy })) : ns;
      };
      return clampInto(fallback ?? created);
    },
    []
  );

  /* Live mirror of the nodes array: the mounted LandingKit page reports its
     atoms asynchronously, so handlers below must always read fresh state. */
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;

  const handleAtomPick = useCallback((nodeId: string, atomId: string | null, atom: BlockAtom | null) => {
    if (nodeId && atomId && atom) {
      setAtomPick({ nodeId, atomId, atom });
      setActiveSheet('inspector');
    } else setAtomPick(null);
  }, []);

  /* Inspector edits for a Motion Lab block: text updates live, colours commit
     once each, so undo history gets one entry per meaningful change. */
  const handleLabLive = useCallback((nodeId: string, patch: Partial<BlockStyle>) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, labStyle: { ...(n.labStyle || {}), ...patch } } : n))
    );
  }, []);

  const handleLabCommit = useCallback(
    (nodeId: string, patch: Partial<BlockStyle>) => {
      setNodes((prev) => {
        const next = prev.map((n) =>
          n.id === nodeId ? { ...n, labStyle: { ...(n.labStyle || {}), ...patch } } : n
        );
        const moved = next.find((n) => n.id === nodeId);
        if (moved) queueMicrotask(() => commitNodes(next, `Edited ${moved.name}`, prev));
        return next;
      });
    },
    [commitNodes]
  );

  /* The block's own fill and border: one change per commit. */
  const handleLabFrame = useCallback(
    (nodeId: string, patch: { background?: string; borderWidth?: number; borderColor?: string }) => {
      setNodes((prev) => {
        const next = prev.map((n) =>
          n.id === nodeId ? { ...n, labFrame: { ...(n.labFrame || {}), ...patch } } : n
        );
        const moved = next.find((n) => n.id === nodeId);
        if (moved) queueMicrotask(() => commitNodes(next, `Framed ${moved.name}`, prev));
        return next;
      });
    },
    [commitNodes]
  );

  /* Writes the block's real files from the card on screen plus its record. */
  const handleExportBlockHtml = useCallback(
    (nodeId: string) => {
      const node = nodesRef.current.find((n) => n.id === nodeId);
      const card = blockCardElement(nodeId);
      if (!node || !card) {
        announce('Open the block on the canvas, then export');
        return;
      }
      try {
        announce(`Exported ${downloadBlockHtml(node, card, labAtoms[nodeId])}`);
      } catch (e) {
        announce(`Export failed: ${e instanceof Error ? e.message : 'unknown'}`);
      }
    },
    [announce, labAtoms]
  );

  const handleExportBlockCss = useCallback(
    (nodeId: string) => {
      const node = nodesRef.current.find((n) => n.id === nodeId);
      if (!node) return;
      try {
        announce(`Exported ${downloadBlockCss(node, labAtoms[nodeId])}`);
      } catch (e) {
        announce(`Export failed: ${e instanceof Error ? e.message : 'unknown'}`);
      }
    },
    [announce, labAtoms]
  );

  /* Folder export: index.html, block.css, frame.html, manifest, assets. */
  const handleExportBlockZip = useCallback(
    async (nodeId: string) => {
      const node = nodesRef.current.find((n) => n.id === nodeId);
      const card = blockCardElement(nodeId);
      if (!node || !card) {
        announce('Open the block on the canvas, then export');
        return;
      }
      try {
        announce(`Exported ${await downloadBlockZip(node, card, labAtoms[nodeId])}`);
      } catch (e) {
        announce(`Export failed: ${e instanceof Error ? e.message : 'unknown'}`);
      }
    },
    [announce, labAtoms]
  );

  /* PNG still of the block, drawn from the same markup and CSS. */
  const handleExportBlockPng = useCallback(
    async (nodeId: string) => {
      const node = nodesRef.current.find((n) => n.id === nodeId);
      const card = blockCardElement(nodeId);
      if (!node || !card) {
        announce('Open the block on the canvas, then export');
        return;
      }
      try {
        announce(`Exported ${await downloadBlockPng(node, card, labAtoms[nodeId])}`);
      } catch (e) {
        announce(`PNG export failed: ${e instanceof Error ? e.message : 'unknown'}`);
      }
    },
    [announce, labAtoms]
  );

  const handleCopyBlockCss = useCallback(
    (nodeId: string) => {
      const node = nodesRef.current.find((n) => n.id === nodeId);
      if (!node) return;
      const text = blockCssText(node, labAtoms[nodeId]);
      void navigator.clipboard
        .writeText(text)
        .then(() => announce('Block CSS copied'))
        .catch(() => announce('Copy failed; export the CSS file instead'));
    },
    [announce, labAtoms]
  );

  const handleNaturalSize = useCallback((nodeId: string, natH: number) => {
    setNodes((prev) => {
      const n = prev.find((q) => q.id === nodeId);
      if (!n || (n as { pieceClip?: unknown }).pieceClip || !((n as { bsId?: string }).bsId || (n as { buId?: string }).buId)) return prev;
      const h = Math.round(natH * (n.width / 520));
      if (Math.abs(h - n.height) <= 4) return prev;
      const next = prev.map((q) => (q.id === nodeId ? { ...q, height: h } : q));
      queueMicrotask(() => commitNodes(next, 'Fit block to content', prev));
      return next;
    });
  }, [commitNodes]);

  // Source-rail lands: the harness posts the rewritten source back after each
  // edit; persist it on the node (the edit IS the source now) and clear the
  // transient edit transport. An empty src means the source failed to mount.
  const handleSourceEdit = useCallback((nodeId: string, src: string) => {
    commitNodes(
      nodesRef.current.map((n) => {
        if (n.id !== nodeId) return n;
        if (!src) return { ...n, srcSource: undefined };
        return { ...n, srcSource: src, atomEdits: {} };
      }),
      src ? 'Block edit written into source' : 'Source render failed, reverted'
    );
  }, [commitNodes]);

  const handleAtomEdit = useCallback((nodeId: string, atomId: string, patch: { css?: Record<string, string>; text?: string; icon?: string; src?: string; motion?: import('./services/htmlExport').PieceMotion; fp?: { tag: string; text: string; kind?: string } }) => {
    const src = nodesRef.current.find((n) => n.id === nodeId);
    if (!src) return;
    // Source-rail nodes: icon swaps ride the node's iconOverrides (the harness
    // re-applies them after every mount), not the source itself.
    if ((src as { srcSource?: string }).srcSource && patch.icon !== undefined) {
      const iconName = atomPick && atomPick.nodeId === nodeId && atomPick.atomId === atomId
        ? (atomPick.atom as { iconName?: string }).iconName
        : undefined;
      if (iconName) {
        const prev = ((src as { iconOverrides?: Record<string, string> }).iconOverrides || {}) as Record<string, string>;
        const nextOv = { ...prev };
        if (patch.icon) nextOv[iconName] = patch.icon; else delete nextOv[iconName];
        commitNodes(
          nodesRef.current.map((n) => (n.id === nodeId ? { ...n, iconOverrides: nextOv } : n)),
          patch.icon ? 'Swapped block icon' : 'Restored block icon'
        );
        if (atomPick && atomPick.nodeId === nodeId) setAtomPick({ ...atomPick, atom: { ...atomPick.atom } });
        return;
      }
    }
    const cur = ((src as { atomEdits?: Record<string, unknown> }).atomEdits || {}) as Record<string, unknown>;
    const prevEdit = (cur[atomId] || {}) as { css?: Record<string, string>; text?: string; icon?: string; src?: string; fp?: { tag: string; text: string; kind?: string } };
    // The fingerprint pins the edit to the element it was FIRST made on; a
    // later edit of the same piece (collected text already edited) keeps it.
    const merged: Record<string, unknown> = { ...prevEdit, ...patch };
    if (prevEdit.fp) merged.fp = prevEdit.fp;
    const next: Record<string, unknown> = { ...cur, [atomId]: merged };
    commitNodes(
      nodesRef.current.map((n) => (n.id === nodeId ? { ...n, atomEdits: next } : n)),
      'Edited block piece',
      undefined,
      `atom:${nodeId}:${atomId}`
    );
    if (atomPick && atomPick.nodeId === nodeId) setAtomPick({ ...atomPick, atom: { ...atomPick.atom } });
  }, [commitNodes, atomPick]);

  const handleGroupSel = useCallback(() => {
    if (selectedIds.length < 2) return;
    const gid = 'grp_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    commitNodes(nodesRef.current.map((n) => (selectedIds.includes(n.id) ? { ...n, groupId: gid } : n)), 'Grouped selection');
  }, [selectedIds, commitNodes]);

  const [ungroupTick, setUngroupTick] = useState(0);
  const handleUngroupSel = useCallback(() => {
    if (!selectedIds.length) return;
    const has = nodesRef.current.some((n) => selectedIds.includes(n.id) && n.groupId);
    if (has) {
      commitNodes(nodesRef.current.map((n) => (selectedIds.includes(n.id) ? { ...n, groupId: undefined } : n)), 'Ungrouped selection');
      return;
    }
    if (selectedIds.length === 1) {
      const n = nodesRef.current.find((x) => x.id === selectedIds[0]) as (SceneNode & { bsId?: string; buId?: string; lkSlug?: string }) | undefined;
      if (n && (n.bsId || n.buId || n.lkSlug)) {
        setUngroupTick((t) => t + 1);
        announce('Ungrouping block into pieces');
      }
    }
  }, [selectedIds, commitNodes, announce]);

  const handleDropKit = useCallback(
    (kitId: string) => {
      const kit = KIT_CATALOG.find((k) => k.id === kitId);
      if (!kit) return;
      const { center, keepVisible } = dropZone();
      const created = placeClearOf(nodes, kit.buildNodes(tokens, center), keepVisible);
      commitNodes([...nodes, ...created], `Added ${kit.name} to board`);
      setSelectedIds(created.map((c) => c.id));
      // blocks.so / beUI blocks drop straight onto the source rail so every
      // block lands editable: fetch its public source and render from that.
      created.forEach((n) => {
        const buId = (n as { buId?: string }).buId;
        const bsId = (n as { bsId?: string }).bsId;
        if (!buId && !bsId) return;
        const url = `${import.meta.env.BASE_URL}${buId ? `beui-src/${buId}` : `blocksso/src/${bsId}`}.txt`;
        void (async () => {
          try {
            const r = await fetch(url);
            if (!r.ok) return;
            const txt = await r.text();
            commitNodes(nodesRef.current.map((m) => (m.id === n.id && !(m as { srcSource?: string }).srcSource ? { ...m, srcSource: txt } : m)), 'Block renders from its source');
          } catch { /* keep built render */ }
        })();
      });
      if (window.innerWidth < 768) {
        setActiveSheet(null);
      }
    },
    [artboard, tokens, nodes, commitNodes, dropZone]
  );

  const handleZoomToFit = useCallback(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight - 120;
    // Fit the whole device (bezel, buttons, laptop deck), not just the screen.
    const fit = fitDeviceViewport(artboard, vw, vh, isPhone);
    setViewport({ panX: fit.panX, panY: fit.panY, zoom: fit.zoom, rotation: 0 });
    announce('Zoomed to fit board');
  }, [artboard.width, artboard.height, artboard.device, isPhone, announce]);

  const handleZoomToSelection = useCallback(() => {
    const sel = nodes.filter((n) => selectedIds.includes(n.id));
    if (sel.length === 0) {
      handleZoomToFit();
      return;
    }
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const n of sel) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.width);
      maxY = Math.max(maxY, n.y + n.height);
    }
    const bw = Math.max(40, maxX - minX);
    const bh = Math.max(40, maxY - minY);
    const cx = (minX + maxX) / 2 - (artboard.x + artboard.width / 2);
    const cy = (minY + maxY) / 2 - (artboard.y + artboard.height / 2);
    const targetZoom = clamp(Math.min((window.innerWidth * 0.65) / bw, (window.innerHeight * 0.55) / bh), 0.5, 3);
    setViewport({
      panX: -cx * targetZoom,
      panY: -cy * targetZoom,
      zoom: targetZoom,
      rotation: 0,
    });
    announce('Zoomed to selection');
  }, [nodes, selectedIds, artboard.width, artboard.height, handleZoomToFit, announce]);

  // ---- Multi-board handlers (phone mobile-first shell) ---------------------

  /** Loads a board snapshot into studio state and makes it active. Never
   * saves the outgoing board: switchBoard saves first, so deleting the
   * active board can't resurrect its snapshot through a re-save. */
  const hydrateBoard = useCallback((id: string) => {
    const snap = boardCloud.localSnapshot(id);
    if (snap) {
      if (snap.nodes) setNodes(snap.nodes as unknown as SceneNode[]);
      const mergedBase: Artboard = snap.artboard
        ? ({ ...ARTBOARD_PRESETS[0], ...(snap.artboard as object) } as Artboard)
        : { ...ARTBOARD_PRESETS[0] };
      const list = sanitizeArtboards((snap as { artboards?: unknown }).artboards, mergedBase);
      setArtboards(list);
      setActiveArtboardId(list[0].id);
      if (snap.tokens) setTokens((prev) => ({ ...prev, ...(snap.tokens as object) }));
      if (snap.motion) setMotion((prev) => ({ ...prev, ...(snap.motion as object), isPlaying: false }));
    } else {
      setNodes([]);
      const fresh: Artboard = { ...ARTBOARD_PRESETS[0] };
      setArtboards([fresh]);
      setActiveArtboardId(fresh.id);
    }
    setSelectedIds([]);
    undoStackRef.current = [];
    redoStackRef.current = [];
    activeBoardIdRef.current = id;
    setActiveBoardId(id);
    boardCloud.setLastOpenId(id);
    // Cloud upgrade-if-newer, same rule as boot hydration. preSaved guards
    // against clobbering edits made while the cloud round trip was in air.
    const preSaved = boardCloud.localSnapshot(id)?.savedAt ?? 0;
    boardCloud.load(id).then((cloud) => {
      if (!cloud || activeBoardIdRef.current !== id) return;
      if ((cloud.savedAt ?? 0) <= preSaved) return;
      if (cloud.nodes) setNodes(cloud.nodes as unknown as SceneNode[]);
      const cloudAbs = (cloud as { artboards?: unknown }).artboards;
      if (cloud.artboard || Array.isArray(cloudAbs)) {
        const mergedBase: Artboard = cloud.artboard
          ? ({ ...ARTBOARD_PRESETS[0], ...(cloud.artboard as object) } as Artboard)
          : { ...ARTBOARD_PRESETS[0] };
        const list = sanitizeArtboards(cloudAbs, mergedBase);
        setArtboards(list);
        setActiveArtboardId((curId) => (list.some((a) => a.id === curId) ? curId : list[0].id));
      }
      if (cloud.tokens) setTokens((prev) => ({ ...prev, ...(cloud.tokens as object) }));
      if (cloud.motion) setMotion((prev) => ({ ...prev, ...(cloud.motion as object), isPlaying: false }));
    }).catch(() => {});
  }, []);

  const switchBoard = useCallback((id: string, nav: 'boards' | 'canvas') => {
    const from = activeBoardIdRef.current;
    if (id !== from) {
      const cur = latestRef.current;
      boardCloud.save(from, {
        nodes: JSON.parse(JSON.stringify(cur.nodes)),
        artboard: { ...cur.artboard },
        artboards: JSON.parse(JSON.stringify(cur.artboards)),
        tokens: { ...cur.tokens },
        motion: { durationMs: cur.motion.durationMs, loop: cur.motion.loop, cutOnMotion: cur.motion.cutOnMotion },
      });
      hydrateBoard(id);
    }
    setPhoneNav(nav);
  }, [hydrateBoard]);

  const handleSaveNow = useCallback(() => {
    const cur = latestRef.current;
    const id = activeBoardIdRef.current;
    boardCloud.save(id, {
      nodes: JSON.parse(JSON.stringify(cur.nodes)),
      artboard: { ...cur.artboard },
      artboards: JSON.parse(JSON.stringify(cur.artboards)),
      tokens: { ...cur.tokens },
      motion: { durationMs: cur.motion.durationMs, loop: cur.motion.loop, cutOnMotion: cur.motion.cutOnMotion },
    });
    boardCloud.saveNow();
    announce('Board saved');
  }, [announce]);

  const handleSaveAs = useCallback((name: string) => {
    const cur = latestRef.current;
    const id = `b${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
    // The copy carries the new name on its own artboard too, so the auto-save
    // index upsert (which reads artboards[0].name) keeps the typed name.
    const copyArts: Artboard[] = JSON.parse(JSON.stringify(cur.artboards));
    if (copyArts.length) copyArts[0] = { ...copyArts[0], name };
    boardCloud.save(id, {
      nodes: JSON.parse(JSON.stringify(cur.nodes)),
      artboard: { ...cur.artboard, name },
      artboards: copyArts,
      tokens: { ...cur.tokens },
      motion: { durationMs: cur.motion.durationMs, loop: cur.motion.loop, cutOnMotion: cur.motion.cutOnMotion },
    });
    boardCloud.upsertBoard({ id, name, createdAt: Date.now(), savedAt: Date.now(), w: cur.artboard.width, h: cur.artboard.height, boards: cur.artboards.length });
    setBoards(boardCloud.listBoards());
    hydrateBoard(id);
    announce(`Saved a copy as ${name}`);
  }, [announce, hydrateBoard]);

  const handleCreateBoard = useCallback(() => {
    const id = `b${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
    const taken = new Set(boardCloud.listBoards().map((b) => b.name));
    let name = 'Untitled board';
    let n = 2;
    while (taken.has(name)) { name = `Untitled board ${n++}`; }
    const ab = { id: 'ab-poster', name, x: 0, y: 0, width: 1080, height: 1080, background: 'transparent', radius: 16 } as Artboard;
    const cur = latestRef.current;
    boardCloud.save(id, {
      nodes: [],
      artboard: { ...ab },
      artboards: [{ ...ab }],
      tokens: { ...cur.tokens },
      motion: { durationMs: cur.motion.durationMs, loop: cur.motion.loop, cutOnMotion: cur.motion.cutOnMotion },
    });
    boardCloud.upsertBoard({ id, name, createdAt: Date.now(), savedAt: Date.now(), w: 1080, h: 1080, boards: 1 });
    setBoards(boardCloud.listBoards());
    setNodes([]);
    const freshList: Artboard[] = [{ ...ab }];
    artboardsRef.current = freshList;
    setArtboards(freshList);
    setActiveArtboardId(ab.id);
    setSelectedIds([]);
    undoStackRef.current = [];
    redoStackRef.current = [];
    activeBoardIdRef.current = id;
    setActiveBoardId(id);
    boardCloud.setLastOpenId(id);
    setPhoneNav('canvas');
    announce('New board started');
  }, [announce]);

  const handleRenameBoard = useCallback((id: string, name: string) => {
    const trimmed = name.trim().slice(0, 60);
    if (!trimmed) return;
    boardCloud.renameBoard(id, trimmed);
    setBoards(boardCloud.listBoards());
    announce('Board renamed');
  }, [announce]);

  const handleShareBoard = useCallback(async (id: string) => {
    const meta = boardCloud.listBoards().find((b) => b.id === id);
    const name = (meta?.name || 'Ink Studio board').trim();
    const safeName = name.replace(/[^\w\- ]+/g, '').trim() || 'board';
    const thumb = meta?.thumb;
    const nav = navigator as Navigator & { canShare?: (data?: ShareData) => boolean };
    try {
      if (thumb) {
        const blob = await (await fetch(thumb)).blob();
        const file = new File([blob], `${safeName}.png`, { type: 'image/png' });
        if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
          await nav.share({ files: [file], title: name });
          announce('Board preview shared');
          return;
        }
        saveBlob(blob, `${safeName}.png`);
        announce('Board preview saved');
        return;
      }
      announce('Open the board once to build a preview');
    } catch {
      announce('Share closed');
    }
  }, [announce]);

  const handleDeleteBoard = useCallback(async (id: string) => {
    const meta = boardCloud.listBoards().find((b) => b.id === id);
    boardCloud.deleteBoard(id);
    const remaining = boardCloud.listBoards();
    setBoards(remaining);
    if (activeBoardIdRef.current === id) {
      if (remaining.length > 0) {
        hydrateBoard(remaining[0].id);
      } else {
        // Last board deleted: recreate one blank board so the list never
        // opens empty, and make it active without leaving the boards screen.
        const nid = `b${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
        const ab = { id: 'ab-poster', name: 'My first board', x: 0, y: 0, width: 1080, height: 1080, background: 'transparent', radius: 16 } as Artboard;
        const cur = latestRef.current;
        boardCloud.save(nid, {
          nodes: [],
          artboard: { ...ab },
          artboards: [{ ...ab }],
          tokens: { ...cur.tokens },
          motion: { durationMs: cur.motion.durationMs, loop: cur.motion.loop, cutOnMotion: cur.motion.cutOnMotion },
        });
        boardCloud.upsertBoard({ id: nid, name: 'My first board', createdAt: Date.now(), savedAt: Date.now(), w: 1080, h: 1080, boards: 1 });
        setBoards(boardCloud.listBoards());
        hydrateBoard(nid);
      }
    }
    announce(meta ? `Deleted ${meta.name}` : 'Board deleted');
  }, [announce, hydrateBoard]);

  const handleAddArtboard = useCallback(() => {
    const prev = artboardsRef.current;
    if (prev.length >= 12) {
      announce('Artboard limit reached');
      return;
    }
    const act = prev.find((a) => a.id === activeArtboardIdRef.current) ?? prev[0];
    const rightmost = prev.reduce((m, a) => Math.max(m, a.x + a.width), act.x + act.width);
    const ab: Artboard = {
      id: `ab-${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`,
      name: `My ${prev.length + 1}`,
      x: rightmost + 24,
      y: act.y,
      width: act.width,
      height: act.height,
      background: 'transparent',
      radius: act.radius ?? 16,
    };
    const next = [...prev, ab];
    artboardsRef.current = next;
    setArtboards(next);
    setActiveArtboardId(ab.id);
    setViewport((vp) => ({ ...vp, panX: 0, panY: 16 }));
    setArtboardPanelId(ab.id);
    announce(`Added ${ab.name}`);
  }, [announce]);

  const handleDeleteArtboard = useCallback((id: string) => {
    const prev = artboardsRef.current;
    if (prev.length <= 1) {
      announce('A board needs at least one artboard');
      return;
    }
    const idx = prev.findIndex((a) => a.id === id);
    if (idx < 0) return;
    const next = prev.filter((a) => a.id !== id);
    artboardsRef.current = next;
    setArtboards(next);
    if (id === activeArtboardIdRef.current) {
      const neighbor = next[Math.max(0, idx - 1)];
      setActiveArtboardId(neighbor.id);
      setViewport((vp) => ({ ...vp, panX: 0, panY: 16 }));
    }
    setArtboardPanelId(null);
    announce('Deleted artboard');
  }, [announce]);

  /* Frame and preset picks push one history snapshot before they change the
     board, so one Undo restores the old frame and any reflow with it. */
  const pushBoardHistory = useCallback(() => {
    undoStackRef.current.push(snapshotCurrent());
    if (undoStackRef.current.length > MAX_HISTORY) undoStackRef.current.shift();
    redoStackRef.current = [];
    lastCommitKeyRef.current = '';
    setHistoryTick((t) => t + 1);
  }, [snapshotCurrent]);

  const handleUpdateArtboard = useCallback((id: string, patchArtboard: Partial<Artboard>) => {
    const prevBoard = artboardsRef.current.find((a) => a.id === id);
    if (!prevBoard) return;
    const nextBoard = { ...prevBoard, ...patchArtboard };
    const frame = deviceFrameFor(nextBoard.device);
    // A device artboard always keeps the model's real logical screen size.
    if (frame) {
      nextBoard.width = frame.screenWidth;
      nextBoard.height = frame.screenHeight;
      // Picking a different model renames the board; its tag chip follows the name.
      if ((prevBoard.device ?? '') !== frame.id) nextBoard.name = frame.name;
    } else {
      nextBoard.deviceFinish = undefined;
    }
    const nextRecord = nextBoard as unknown as Record<string, unknown>;
    const prevRecord = prevBoard as unknown as Record<string, unknown>;
    if (!Object.keys(nextRecord).some((key) => nextRecord[key] !== prevRecord[key])) return;
    if (frame && patchArtboard.device) rememberDevice(frame.id);
    pushBoardHistory();
    setArtboards((prev) => prev.map((a) => (a.id === id ? nextBoard : a)));
    // Picking or clearing a device frame changes the screen size; refit the board.
    if ((prevBoard.device ?? '') !== (nextBoard.device ?? '')) {
      const fit = fitDeviceViewport(nextBoard, window.innerWidth, window.innerHeight - 120, isPhone);
      setViewport({ panX: fit.panX, panY: fit.panY, zoom: fit.zoom, rotation: 0 });
    }
    announce(
      patchArtboard.device !== undefined && nextBoard.device
        ? `Frame set to ${nextBoard.name}`
        : `Artboard set to ${nextBoard.name}`,
      { undo: true }
    );
  }, [isPhone, rememberDevice, pushBoardHistory, announce]);

  const handleRenameArtboard = useCallback((rawName: string) => {
    const id = activeArtboardIdRef.current;
    const prevBoard = artboardsRef.current.find((a) => a.id === id);
    const name = rawName.trim().slice(0, 60);
    if (!prevBoard || !name || prevBoard.name === name) return;
    pushBoardHistory();
    setArtboard((prev) => ({ ...prev, name }));
    setActiveSheet(null);
    setFrameNameFocus(false);
    announce(`Renamed board to ${name}`, { undo: true });
  }, [pushBoardHistory, announce]);

  const handlePickDevice = useCallback((deviceId: string) => {
    handleUpdateArtboard(activeArtboardIdRef.current, { device: deviceId || undefined });
    setActiveSheet(null);
  }, [handleUpdateArtboard]);

  const handleOpenBoardOptions = useCallback(() => {
    setActiveSheet(null);
    setArtboardPanelId(activeArtboardIdRef.current);
  }, []);

  const handleOpenArtboardOptions = useCallback((id: string) => {
    if (id !== activeArtboardIdRef.current) {
      setActiveArtboardId(id);
      setViewport((vp) => ({ ...vp, panX: 0, panY: 16 }));
    }
    openFrameSheet();
  }, [openFrameSheet]);

  const handleSharePoster = useCallback(async () => {
    try {
      const png = await exportPosterBlob(artboard);
      const file = new File([png], `${artboard.name || 'board'}-poster.png`, { type: 'image/png' });
      const navAny = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (navAny.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: artboard.name });
        announce('Poster shared');
      } else {
        await exportPoster({ artboard });
        announce('Sharing unavailable; poster downloaded');
      }
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return;
      announce(`Share failed: ${e instanceof Error ? e.message : 'unknown'}`);
    }
  }, [artboard, announce]);

  const handleZoomOut = useCallback(() => {
    setViewport((v) => ({ ...v, zoom: clamp(v.zoom * 0.8, 0.1, 8) }));
  }, []);

  const handleZoomIn = useCallback(() => {
    setViewport((v) => ({ ...v, zoom: clamp(v.zoom * 1.25, 0.1, 8) }));
  }, []);

  // Fit artboard nicely on initial mount
  useEffect(() => {
    handleZoomToFit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Google sign-in state (studio settings menu row)
  const [authUser, setAuthUser] = useState<{ name: string; isGoogle: boolean } | null>(null);
  useEffect(() => boardCloud.onUser(setAuthUser), []);
  useEffect(
    () =>
      boardCloud.onAuthError((code) => {
        const msg =
          code === 'auth/operation-not-allowed'
            ? "Google sign-in isn't enabled in the Firebase project yet (Console > Authentication > Sign-in method)."
            : code === 'auth/unauthorized-domain'
              ? 'This site needs to be added to the Firebase authorized domains list.'
              : code === 'auth/popup-blocked'
                ? 'The sign-in window was blocked. Allow popups and try again.'
                : code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request'
                  ? 'Sign-in was cancelled.'
                  : code === 'auth/network-request-failed'
                    ? 'Network hiccup during sign-in. Try again.'
                    : code === 'auth/redirect-failed'
                      ? "Google sign-in didn't complete. The project's Google provider may not be enabled yet."
                      : code === 'auth/offline'
                        ? 'Sign-in needs a connection.'
                        : `Google sign-in failed (${code}).`;
        announce(msg);
      }),
    [announce],
  );
  const handleStudioSignIn = useCallback(() => {
    // Failures announce themselves through onAuthError with the real reason.
    void boardCloud.signIn();
  }, []);
  const handleStudioSignOut = useCallback(() => { boardCloud.signOut(); }, []);

  // Board persistence + cloud sync (sanctioned Firebase deviation)
  const hydratedRef = useRef(false);
  const editedRef = useRef(false);
  const firstRunRef = useRef(true);
  useEffect(() => {
    let cancelled = false;
    boardCloud.load(INITIAL_BOARD_ID).then((saved) => {
      if (cancelled) return;
      if (saved && !editedRef.current) {
        if (saved.nodes) setNodes(saved.nodes as unknown as SceneNode[]);
        if (saved.artboard) setArtboard((prev) => ({ ...prev, ...(saved.artboard as object) }));
        const savedAbs = (saved as { artboards?: unknown }).artboards;
        if (Array.isArray(savedAbs)) {
          const list = sanitizeArtboards(savedAbs, { ...ARTBOARD_PRESETS[0], ...(saved.artboard as object) } as Artboard);
          setArtboards(list);
          setActiveArtboardId((curId) => (list.some((a) => a.id === curId) ? curId : list[0].id));
        }
        if (saved.tokens) setTokens((prev) => ({ ...prev, ...(saved.tokens as object) }));
        if (saved.motion) setMotion((prev) => ({ ...prev, ...(saved.motion as object), isPlaying: false }));
      }
      hydratedRef.current = true;
    }).catch(() => {
      hydratedRef.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const motionSettingsKey = `${motion.durationMs}|${motion.loop}|${motion.cutOnMotion}`;
  useEffect(() => {
    if (firstRunRef.current) {
      firstRunRef.current = false;
      return;
    }
    editedRef.current = true;
    if (!hydratedRef.current) return;
    const t = window.setTimeout(() => {
      const id = activeBoardIdRef.current;
      boardCloud.save(id, {
        nodes: JSON.parse(JSON.stringify(nodes)),
        artboard: { ...artboard },
        artboards: JSON.parse(JSON.stringify(artboards)),
        tokens: { ...tokens },
        motion: { durationMs: motion.durationMs, loop: motion.loop, cutOnMotion: motion.cutOnMotion },
      });
      boardCloud.upsertBoard({
        id,
        name: artboards[0].name,
        savedAt: Date.now(),
        w: artboard.width,
        h: artboard.height,
        boards: artboards.length,
        thumb: renderBoardThumb(nodes, artboard, { size: 120, bg: '#1B1B22' }),
      });
      setBoards(boardCloud.listBoards());
    }, 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, artboards, artboard, tokens, motionSettingsKey]);

  // 60fps Motion Engine Playback Loop
  useEffect(() => {
    if (!motion.isPlaying) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      setMotion((prev) => {
        if (!prev.isPlaying) return prev;
        let nextTime = prev.currentTimeMs + (reducedMotion ? dt * 0.25 : dt);
        if (prev.cutOnMotion) {
          const step = 1000 / 12;
          nextTime = Math.floor(nextTime / step) * step + (dt > step ? 0 : dt);
        }
        if (nextTime >= prev.durationMs) {
          nextTime = prev.loop ? nextTime % prev.durationMs : prev.durationMs;
        }
        return { ...prev, currentTimeMs: nextTime };
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [motion.isPlaying, reducedMotion]);

  // Secondary Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicate();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        handleDelete();
      } else if (e.key.toLowerCase() === 'v') {
        setActiveTool('select');
      } else if (e.key.toLowerCase() === 'a') {
        setActiveTool('direct_select');
      } else if (e.key.toLowerCase() === 'p') {
        setActiveTool('pen');
      } else if (e.key.toLowerCase() === 'r') {
        setActiveTool('rect');
      } else if (e.key.toLowerCase() === 'o') {
        setActiveTool('ellipse');
      } else if (e.key.toLowerCase() === 'l') {
        setActiveTool('line');
      } else if (e.key.toLowerCase() === 't') {
        setActiveTool('text');
      } else if (e.key.toLowerCase() === 'i') {
        setActiveTool('eyedropper');
      } else if (e.key.toLowerCase() === 'h') {
        setActiveTool('hand');
      } else if (e.key === ' ') {
        e.preventDefault();
        setMotion((m) => ({ ...m, isPlaying: !m.isPlaying }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleDuplicate, handleDelete]);

  // LEFT Corner Thermal Wheel: ASSETS (Shapes, Kits, Images, Plug-ins)
  const isDrawingShape = ['rect', 'ellipse', 'polygon', 'star', 'line', 'blob', 'card'].includes(activeTool);
  const effectiveAsset =
    activeSheet === 'shapes' || activeSheet === 'kits' || activeSheet === 'images' || activeSheet === 'icons' || activeSheet === 'figma'
      ? activeSheet
      : isDrawingShape
      ? 'shapes'
      : activeAsset;

  const leftWheelItems: WheelItem[] = useMemo(
    () => [
      { id: 'shapes', label: 'Shapes', icon: Shapes, active: effectiveAsset === 'shapes' },
      { id: 'kits', label: 'Kits', icon: LayoutGrid, active: effectiveAsset === 'kits' },
      { id: 'images', label: 'Images', icon: ImageIcon, active: effectiveAsset === 'images' },
      { id: 'icons', label: 'Icons', icon: Sticker, active: effectiveAsset === 'icons' },
      { id: 'figma', label: 'Plug-ins', icon: FileCode, active: effectiveAsset === 'figma' },
    ],
    [effectiveAsset]
  );

  // RIGHT Corner Thermal Wheel: TOOLS (Select <-> Direct Select on double-tap, Pen, Text, Color Picker)
  const isSelectOrDirect = activeTool === 'select' || activeTool === 'direct_select';
  const rightWheelItems: WheelItem[] = useMemo(
    () => [
      {
        id: 'select_mode',
        label:
          activeTool === 'direct_select'
            ? 'Direct Select (double-tap for Select)'
            : 'Select (double-tap for Direct Select)',
        icon: activeTool === 'direct_select' ? MousePointer2 : MousePointer,
        active: isSelectOrDirect,
      },
      {
        id: 'pen',
        label: 'Pen Tool',
        icon: PenTool,
        active: activeTool === 'pen' || activeTool === 'curvature_pen',
        accent: true,
      },
      { id: 'text', label: 'Text', icon: Type, active: activeTool === 'text' },
      { id: 'eyedropper', label: 'Color Picker', icon: Pipette, active: activeTool === 'eyedropper' },
    ],
    [activeTool, isSelectOrDirect]
  );



  // Header import: the export/import side tab flips the header arrow, and in
  // import mode the arrow picks a local image and drops it centered on the
  // board (same insertion the assets sheet uses).
  const [dsOpen, setDsOpen] = useState(false);

  const importImageRef = useRef<HTMLInputElement>(null);

  /* Board file: the whole board as one JSON on disk. This is the backup path
     while cloud sync is off, and the way to carry a board between devices. */
  const boardFileRef = useRef<HTMLInputElement>(null);
  const handleSaveBoardFile = useCallback(() => {
    const cur = latestRef.current;
    try {
      const name = downloadBoardFile(
        {
          nodes: JSON.parse(JSON.stringify(cur.nodes)),
          artboard: { ...cur.artboard },
          artboards: JSON.parse(JSON.stringify(cur.artboards)),
          tokens: { ...cur.tokens },
          motion: { durationMs: cur.motion.durationMs, loop: cur.motion.loop, cutOnMotion: cur.motion.cutOnMotion },
        },
        cur.artboard.name || 'Board',
      );
      announce(`Saved ${name}`);
    } catch (e) {
      announce((e as Error)?.message || 'Could not save the board file');
    }
  }, [announce]);

  /* Opens a board file as a NEW board, so a file can never overwrite the
     board that is open. The file is checked before anything is written. */
  const handleOpenBoardFile = useCallback(async (file: File) => {
    try {
      const parsed = parseBoardEnvelope(await file.text());
      const id = `b${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
      const base = (parsed.board.artboard ?? {}) as Partial<Artboard>;
      const wanted = (typeof base.name === 'string' && base.name.trim() ? base.name.trim() : parsed.name).slice(0, 60);
      /* Never land two boards with one name: a copy gets a number. */
      const taken = new Set(boardCloud.listBoards().map((b) => b.name));
      let name = wanted;
      for (let n = 2; taken.has(name) && n < 100; n += 1) name = `${wanted} ${n}`;
      const list = parsed.board.artboards;
      /* Rename the copy's own artboard too: the auto-save upserts the index
         row from artboards[0].name, so a numbered name must live there or it
         is overwritten on the next tick. */
      const snapshot = {
        ...parsed.board,
        artboard: { ...(base as object), name },
        ...(Array.isArray(list)
          ? { artboards: list.map((a, i) => (i === 0 && a && typeof a === 'object' ? { ...(a as object), name } : a)) }
          : {}),
      };
      boardCloud.save(id, snapshot);
      boardCloud.upsertBoard({
        id,
        name,
        createdAt: Date.now(),
        savedAt: Date.now(),
        w: typeof base.width === 'number' ? base.width : 1080,
        h: typeof base.height === 'number' ? base.height : 1080,
        boards: Array.isArray(list) ? list.length : 1,
      });
      setBoards(boardCloud.listBoards());
      hydrateBoard(id);
      setPhoneNav('canvas');
      announce(`Opened ${name}`);
    } catch (e) {
      announce((e as Error)?.message || 'Could not open that file');
    }
  }, [announce, hydrateBoard]);
  const handleImportImagePick = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const ratio = img.width / Math.max(1, img.height);
        const w = Math.min(260, artboard.width - 48);
        const h = Math.max(64, Math.round(w / Math.max(0.25, ratio)));
        const imgNode = {
          id: uid('img'),
          name: file.name.replace(/\.[^.]+$/, '') || 'Image',
          type: 'image',
          x: Math.round(artboard.x + artboard.width / 2 - w / 2),
          y: Math.round(artboard.y + artboard.height / 2 - h / 2),
          width: w,
          height: h,
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          fill: '#18181B',
          stroke: 'transparent',
          strokeWidth: 0,
          opacity: 1,
          blendMode: 'normal',
          visible: true,
          locked: false,
          cornerRadius: 12,
          imageUrl: dataUrl,
          effects: [],
        } as unknown as SceneNode;
        commitNodes([...nodes, imgNode], `Imported ${imgNode.name}`);
        setSelectedIds([imgNode.id]);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }, [artboard, nodes, commitNodes]);

  const canUndo = undoStackRef.current.length > 0 || historyTick < 0;
  const canRedo = redoStackRef.current.length > 0;
  const wheelBasePaused = activeSheet !== null || activeTool !== 'select' || textEditing || canvasBusy;
  const hasPhoneSelection = isPhone && !focusMode && activeSheet === null && wheelsOpen === null && selectedIds.length > 0 && !textEditing;
  const toastBottom = isPhone
    ? `calc(env(safe-area-inset-bottom, 0px) + ${136 + (variantChip ? 50 : 0)}px)`
    : selectedIds.length > 0 ? '212px' : '208px';

  if (isPhone && phoneNav === 'boards') {
    return (
      <div className="relative w-full h-full overflow-hidden bg-canvas">
        <BoardsScreen
          theme={theme}
          boards={boards}
          activeId={activeBoardId}
          onOpenBoard={(id) => switchBoard(id, 'canvas')}
          onNewBoard={handleCreateBoard}
          onRenameBoard={handleRenameBoard}
          onShareBoard={handleShareBoard}
          onDeleteBoard={handleDeleteBoard}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        />
        {announcement && (
          <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-8 left-1/2 -translate-x-1/2 z-50 px-3 w-full max-w-[380px]">
            <div className="px-3 py-1 rounded-full bg-surface/90  text-[10px] font-medium tracking-wider uppercase text-ink backdrop-blur-md text-center shadow-sm">
              {announcement.message}
            </div>
          </div>
        )}
      </div>
    );
  }


  return (
    <div className={`relative w-full h-full overflow-hidden bg-canvas text-ink ${focusMode ? 'focus-mode' : ''} ${hasPhoneSelection ? 'phone-selection-row' : ''}`}>
      {/* Floating Top Utility Bar */}
      {!focusMode && (<TopBar
        artboard={artboard}
        user={authUser}
        onSignIn={inApp() ? undefined : handleStudioSignIn}
        onSignOut={handleStudioSignOut}
        theme={theme}
        hasSelection={selectedIds.length > 0}
        zoom={viewport.zoom}
        gridMode={gridMode}
        onSelectArtboard={(ab) => {
          /* Keep the artboard's own id: replacing it with the preset id
             desyncs activeArtboardId and every later pick/update no-ops. */
          pushBoardHistory();
          const frame = deviceFrameFor(ab.device);
          const next = frame ? { ...ab, width: frame.screenWidth, height: frame.screenHeight } : ab;
          setArtboard((prev) => ({ ...prev, name: next.name, width: next.width, height: next.height, device: next.device, deviceFinish: next.deviceFinish }));
          // Refit around the new screen size and device frame.
          const fit = fitDeviceViewport(next, window.innerWidth, window.innerHeight - 120, isPhone);
          setViewport({ panX: fit.panX, panY: fit.panY, zoom: fit.zoom, rotation: 0 });
          announce(`Switched board to ${ab.name}`, { undo: true });
        }}
        onToggleTheme={() => {
          setTheme((prev) => {
            const next = prev === 'dark' ? 'light' : 'dark';
            announce(`Switched to ${next} mode`);
            return next;
          });
        }}
        onOpenSheet={(tab) => {
          if (!tab) setActiveSheet(null);
          else if (tab === 'frame') {
            openFrameSheet();
          } else toggleStudioSheet(tab);
        }}
        onOpenFrame={openFrameSheet}
        onZoomFit={handleZoomToFit}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onDuplicate={handleDuplicate}
        onDelete={handleDelete}
        onCycleGrid={() => {
          const order: GridMode[] = ['dots', 'lines', 'isometric', 'none'];
          const next = order[(order.indexOf(gridMode) + 1) % order.length];
          setGridMode(next);
          announce(`Grid: ${next}`);
        }}
        onOpenWheelSettings={() => setWheelSettingsOpen(true)}
        onExportPoster={handleExportPoster}
        onExportSvg={() => { void exportSvg(artboard); }}
        onSave={handleSaveNow}
        onSaveAs={handleSaveAs}
        onSaveFile={handleSaveBoardFile}
        onOpenFile={() => boardFileRef.current?.click()}
        variant={isPhone ? 'phone' : 'desktop'}
        onBack={() => { setAnnouncement(null); setPhoneNav('boards'); }}
        boardTheme={theme}
        onImportImage={() => importImageRef.current?.click()}
        onShare={handleSharePoster}
        focusMode={focusMode}
        onToggleFocusMode={() => setFocusMode((v) => !v)}
      />)}

      {focusMode && (
        <button
          type="button"
          data-testid="focus-exit-button"
          aria-label="Exit Focus mode"
          onClick={() => setFocusMode(false)}
          className="fixed right-3 z-[70] min-w-[44px] min-h-[44px] px-3 rounded-full flex items-center gap-2 border border-line bg-surface/90 backdrop-blur-md text-ink shadow-lg text-xs font-semibold focus-ring"
          style={{ top: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
        >
          <Eye size={15} strokeWidth={1.9} aria-hidden="true" />
          <span>Exit Focus</span>
        </button>
      )}

      <input
        ref={importImageRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImportImagePick(f);
          e.target.value = '';
        }}
      />

      <input
        ref={boardFileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleOpenBoardFile(f);
          e.target.value = '';
        }}
      />

      {/* Top Timeline Strip directly under TopBar */}
      {!isPhone && !focusMode && (<TimelinePocket
        nodes={nodes}
        selectedIds={selectedIds}
        motion={motion}
        sheetOpen={activeSheet !== null}
        onMotionChange={(patch) => setMotion((prev) => ({ ...prev, ...patch }))}
        onSelectIds={setSelectedIds}
        onUpdateNode={handleUpdateNode}
        onOpenMotionSheet={() => setActiveSheet('motion')}
        onAnnounce={announce}
      />)}

      {/* Full-Viewport Infinite Dotted SVG Canvas */}
      <main className="w-full h-full">
        <VectorCanvas
          nodes={nodes}
          selectedIds={selectedIds}
          artboard={artboard}
          artboards={artboards}
          activeArtboardId={activeArtboardId}
          onOpenArtboardOptions={handleOpenArtboardOptions}
          onAddArtboard={handleAddArtboard}
          viewport={viewport}
          onSelectionScreenBox={setSelScreenBox}
          onSwapIcon={(nodeId) => setSwapTarget({ kind: 'path', nodeId })}
          onSwapBlockIcon={(nodeId, iconName) => setSwapTarget({ kind: 'block', nodeId, iconName })}
        activeTool={activeTool}
          gridMode={gridMode}
          snapToGrid={snapToGrid}
          snapToPixel={snapToPixel}
          smartGuidesEnabled={smartGuides}
          currentTimeMs={motion.currentTimeMs}
          isPlaying={motion.isPlaying}
          activeColor={activeColor}
          reducedMotion={reducedMotion}
          theme={theme}
          palette={wheelPalette}
          onViewportChange={setViewport}
          onSelectIds={setSelectedIds}
          onCommitNodes={commitNodes}
          onLiveUpdateNodes={setNodes}
          onAtomPick={handleAtomPick}
          onLabAtoms={handleLabAtoms}
          onSourceEdit={handleSourceEdit}
          ungroupTick={ungroupTick}
          onNaturalSize={handleNaturalSize}
          iconPaths={iconPaths}
          onToolReturnSelect={() => setActiveTool('select')}
          onSampleColor={(hex) => {
            setActiveColor(hex);
            if (selectedIds.length > 0) {
              commitNodes(
                nodes.map((n) => (selectedIds.includes(n.id) ? { ...n, fill: hex } : n)),
                `Applied color ${hex}`
              );
            }
          }}
          onAnnounce={announce}
          onZoomToSelection={handleZoomToSelection}
          onZoomToFit={handleZoomToFit}
          touchPanOnEmpty={isPhone}
          onLongPressEmpty={(x, y) => {
            setWheelsOpen(null);
            setQuickMenu({ kind: 'empty', x, y });
          }}
          onLongPressSelection={(x, y) => {
            setWheelsOpen(null);
            setQuickMenu({ kind: 'selection', x, y });
          }}
          onOpenEditSheet={() => setActiveSheet('inspector')}
          onInteractionChange={setCanvasBusy}
          onTextEditChange={setTextEditing}
        />

        {/* Accessibility tester: bencho block ecosystem only */}
        <TesterOverlay nodes={nodes} selectedIds={selectedIds} underSheet={activeSheet !== null} />
        {!dsOpen && !focusMode && (
          <button
            onClick={() => setDsOpen(true)}
            aria-label="Open asset yard"
            className="absolute right-0 top-[38%] z-40 flex h-9 w-8 items-center justify-center rounded-l-xl border border-r-0 border-line bg-surface/90 text-ink backdrop-blur-md active:bg-[rgba(227,180,245,0.25)]"
          >
            <ImageIcon size={15} strokeWidth={1.75} />
          </button>
        )}
        <DsPanel open={dsOpen && !focusMode} onClose={() => setDsOpen(false)} onDrop={handleDropDs} />
      </main>

      {(() => {
        const panelAb = artboardPanelId ? artboards.find((a) => a.id === artboardPanelId) ?? null : null;
        if (!panelAb || focusMode) return null;
        const aCx = artboard.x + artboard.width / 2;
        const aCy = artboard.y + artboard.height / 2;
        const tagSx = window.innerWidth / 2 + viewport.panX + (panelAb.x - aCx) * viewport.zoom;
        const tagSy = window.innerHeight / 2 + viewport.panY + (panelAb.y - aCy) * viewport.zoom;
        return (
          <ArtboardPanel
            artboard={panelAb}
            accent={WHEEL_ACCENTS[wheelPalette].dot}
            canDelete={artboards.length > 1}
            x={tagSx - 4}
            y={tagSy + 30}
            onChange={(patchArtboard) => handleUpdateArtboard(panelAb.id, patchArtboard)}
            onDelete={() => handleDeleteArtboard(panelAb.id)}
            onClose={() => setArtboardPanelId(null)}
          />
        );
      })()}

{/* Live Status Cue when present */}
      {announcement && activeSheet === null && !focusMode && !(isPhone && wheelsOpen !== null) && (
        <div
          role="status"
          aria-live="polite"
          data-testid="status-toast"
          className="pointer-events-none fixed left-1/2 -translate-x-1/2 z-30 px-3 max-w-[calc(100vw-24px)]"
          style={{ bottom: toastBottom }}
        >
          <div className="flex min-h-[44px] items-center gap-2 rounded-full border border-line bg-surface/95 pl-3.5 pr-1.5 py-1 text-ink shadow-lg backdrop-blur-md">
            <span data-testid="status-toast-message" className="min-w-0 truncate text-xs font-medium">
              {announcement.message}
            </span>
            {announcement.undo && canUndo && (
              <button
                type="button"
                data-testid="toast-undo"
                aria-label="Undo"
                onClick={() => undoRef.current()}
                className="pointer-events-auto shrink-0 min-w-[44px] min-h-[44px] px-3 rounded-full bg-[var(--wheel-accent)] text-[#18181B] text-xs font-bold flex items-center justify-center gap-1 focus-ring"
              >
                <Undo2 size={13} strokeWidth={2.4} aria-hidden="true" /> Undo
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bottom Center Thumb Pocket: Undo / Redo nestled cleanly between Left & Right Wheels (user's placement) */}
      {!isPhone && !focusMode && (<div className="fixed bottom-3.5 left-1/2 -translate-x-1/2 pb-safe z-30 flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleUndo}
          disabled={!canUndo}
          aria-label="Undo"
          title="Undo"
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface/90  backdrop-blur-md text-ink flex items-center justify-center disabled:opacity-35 shadow-lg focus-ring"
        >
          <Undo2 size={16} />
        </button>
        <button
          type="button"
          onClick={handleRedo}
          disabled={!canRedo}
          aria-label="Redo"
          title="Redo"
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface/90  text-ink flex items-center justify-center disabled:opacity-35 shadow-lg focus-ring"
        >
          <Redo2 size={16} />
        </button>
      </div>)}

      {/* Selection Action Row: edit / duplicate / delete with a selection.
          Sits above the corner wheels so the wheels never eat its taps (approved fix). */}
      {(() => {
        const firstSel = nodes.find((n) => n.id === selectedIds[0]);
        const editLabel =
          selectedIds.length > 1
            ? `Edit ${selectedIds.length} Items`
            : firstSel
            ? `Edit ${firstSel.type.charAt(0).toUpperCase() + firstSel.type.slice(1)}`
            : 'Edit Item';
        const hasSel = selectedIds.length > 0 && activeSheet === null;
        if (!hasSel || isPhone || focusMode) return null;
        const bh = 44 + (variantChip ? 50 : 0), bw = variantChip ? 420 : 380;
        const vw = window.innerWidth, vh = window.innerHeight;
        let bubbleTop = vh - 150 - bh, bubbleLeft = vw / 2;
        if (selScreenBox) {
          bubbleLeft = Math.min(Math.max(selScreenBox.x + selScreenBox.w / 2, bw / 2 + 12), vw - bw / 2 - 12);
          /* below the frame: the rotate stem lives above it, so a bubble up there buried the handle */
          bubbleTop = Math.max(Math.min(selScreenBox.y + selScreenBox.h + 10, vh - bh - 158), 122);
        }
        return (
          <div
            className="fixed z-50"
            style={{ left: bubbleLeft, top: bubbleTop, transform: 'translateX(-50%)' }}
          >
            <div className="sel-bubble-pop flex flex-col items-center gap-1.5">
              {variantChip && (
                <div className="flex items-center gap-0.5 rounded-full bg-surface/90 shadow-lg" style={{ padding: '0 2px' }}>
                  <button type="button" onClick={() => handleCycleVariant(-1)} aria-label="Previous variant" className="min-w-[40px] min-h-[40px] rounded-full text-ink flex items-center justify-center focus-ring"><ChevronLeft size={14} /></button>
                  <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-ink-muted" style={{ minWidth: 74, textAlign: 'center' }}>{variantChip.label}</span>
                  <span className="text-[9px] font-mono-tabular font-bold text-[#18181B] bg-[var(--wheel-accent)] rounded-full px-1.5 py-0.5">{variantChip.idx + 1}/{variantChip.count}</span>
                  <button type="button" onClick={() => handleCycleVariant(1)} aria-label="Next variant" className="min-w-[40px] min-h-[40px] rounded-full text-ink flex items-center justify-center focus-ring"><ChevronRight size={14} /></button>
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveSheet('inspector')}
                  className="min-h-[40px] px-4 rounded-full bg-[var(--wheel-accent)] text-ink text-xs font-bold flex items-center gap-1.5 active:scale-[0.97] transition-transform whitespace-nowrap shadow-lg focus-ring"
                >
                  <Pencil size={13} strokeWidth={2.4} />
                  <span>{editLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDuplicate}
                  aria-label="Duplicate selection"
                  title="Duplicate"
                  className="min-w-[40px] min-h-[40px] rounded-full bg-surface/90 text-ink flex items-center justify-center shadow-lg focus-ring"
                >
                  <Copy size={14} />
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  aria-label="Delete selection"
                  title="Delete"
                  className="min-w-[40px] min-h-[40px] rounded-full bg-surface/90 text-rose-500 flex items-center justify-center shadow-lg focus-ring"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Phone one-thumb bar: Undo, Redo, Fit, Layers and Frame at the bottom. */}
      {isPhone && !focusMode && activeSheet === null && wheelsOpen === null && (
        <MobileThumbBar
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onFit={handleZoomToFit}
          onLayers={() => setActiveSheet('layers')}
          onFrame={() => openFrameSheet()}
          theme={theme}
        />
      )}

      {/* Phone selection action row: Edit, Duplicate, Delete, and a More menu. */}
      {hasPhoneSelection && (() => {
        const selNodes = nodes.filter((n) => selectedIds.includes(n.id));
        const selOneGroup = selNodes.length > 0 && selNodes.every((n) => n.groupId) && new Set(selNodes.map((n) => n.groupId)).size === 1;
        const canGroup = selNodes.length >= 2 && !selOneGroup;
        const selBlockOne = selNodes.length === 1 && !!((selNodes[0] as { lkSlug?: string }).lkSlug || (selNodes[0] as { bsId?: string }).bsId || (selNodes[0] as { buId?: string }).buId);
        const canUngroup = selOneGroup || selBlockOne;
        return (
          <MobileSelectionRow
            canGroup={canGroup}
            canUngroup={canUngroup}
            onEdit={() => setActiveSheet('inspector')}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
            onGroup={handleGroupSel}
            onUngroup={handleUngroupSel}
            onOpenLayers={() => setActiveSheet('layers')}
            onOpenFrame={() => openFrameSheet()}
            variantChip={variantChip}
            onCycleVariant={handleCycleVariant}
          />
        );
      })()}

      {/* Phone rotate HUD: one-finger -15/+15 buttons and a -180..180 slider. */}
      {(() => {
        const single = selectedIds.length === 1 ? nodes.find((n) => n.id === selectedIds[0]) ?? null : null;
        const show = isPhone && !focusMode && activeSheet === null && activeTool === 'select' && quickMenu === null && !textEditing && !!single;
        if (!show || !single) return null;
        const rotation = single.rotation || 0;
        const hudBottom = 128 + (announcement ? 60 : 0) + (announcement && variantChip ? 50 : 0);
        const beginDrag = () => {
          if (rotateBaselineRef.current) return;
          const base = JSON.parse(JSON.stringify(nodesRef.current)) as SceneNode[];
          rotateBaselineRef.current = base;
          rotateLiveRef.current = base;
          rotateStepRef.current = Math.round(rotation / 15);
        };
        const finishDrag = () => {
          const baseline = rotateBaselineRef.current;
          const live = rotateLiveRef.current;
          rotateBaselineRef.current = null;
          rotateLiveRef.current = null;
          rotateStepRef.current = null;
          if (!baseline || !live) return;
          const before = baseline.find((n) => n.id === single.id);
          const after = live.find((n) => n.id === single.id);
          if (!before || !after || Math.abs((after.rotation || 0) - (before.rotation || 0)) < 0.01) return;
          commitNodes(live, 'Rotated object', baseline);
        };
        const rotateBy = (delta: number) => {
          const next = nodesRef.current.map((n) =>
            n.id === single.id ? { ...n, rotation: normalizeRotation((n.rotation || 0) + delta) } : n
          );
          commitNodes(next, 'Rotated object');
          vibrateLight();
        };
        const onSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
          if (!single) return;
          beginDrag();
          const target = Number(e.target.value);
          if (!Number.isFinite(target)) return;
          const base = rotateBaselineRef.current ?? nodesRef.current;
          const live = base.map((n) => (n.id === single.id ? { ...n, rotation: target } : n));
          rotateLiveRef.current = live;
          setNodes(live);
          const step = Math.round(target / 15);
          if (rotateStepRef.current !== null && rotateStepRef.current !== step) vibrateLight();
          rotateStepRef.current = step;
        };
        return createPortal(
          <div
            data-canvas-hud="true"
            data-testid="rotate-hud"
            role="group"
            aria-label="Rotate selection"
            className="pointer-events-auto fixed left-1/2 z-[45] flex -translate-x-1/2 items-center gap-1 rounded-3xl border border-line bg-surface/95 px-1.5 py-1 shadow-lg backdrop-blur-md"
            style={{ bottom: `calc(env(safe-area-inset-bottom, 0px) + ${hudBottom}px)` }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              data-testid="rotate-minus-15"
              aria-label="Rotate -15 degrees"
              onClick={() => rotateBy(-15)}
              className="min-h-[44px] min-w-[44px] rounded-full text-xs font-bold text-ink hover:bg-surface-2 focus-ring"
            >
              -15°
            </button>
            <input
              type="range"
              min={-180}
              max={180}
              step={1}
              value={Math.max(-180, Math.min(180, rotation))}
              aria-label="Rotation angle"
              data-testid="rotate-slider"
              onChange={onSliderChange}
              onPointerDown={beginDrag}
              onPointerUp={finishDrag}
              onPointerCancel={finishDrag}
              onBlur={finishDrag}
              onKeyUp={(e) => {
                if (/^(Arrow|Home$|End$|Page)/.test(e.key)) finishDrag();
              }}
              className="h-11 w-[132px] cursor-pointer touch-none accent-[var(--wheel-accent)]"
            />
            <span data-testid="rotate-value" className="w-9 text-center text-[11px] font-semibold text-ink-2">
              {Math.round(rotation)}°
            </span>
            <button
              type="button"
              data-testid="rotate-plus-15"
              aria-label="Rotate +15 degrees"
              onClick={() => rotateBy(15)}
              className="min-h-[44px] min-w-[44px] rounded-full text-xs font-bold text-ink hover:bg-surface-2 focus-ring"
            >
              +15°
            </button>
          </div>,
          document.body
        );
      })()}

      <CanvasQuickMenu
        state={quickMenu}
        theme={theme}
        onClose={() => setQuickMenu(null)}
        onAddText={() => {
          setQuickMenu(null);
          setActiveTool('text');
        }}
        onShapes={() => {
          setQuickMenu(null);
          openStudioSheet('shapes');
        }}
        onFrame={() => {
          setQuickMenu(null);
          openFrameSheet();
        }}
        onFit={() => {
          setQuickMenu(null);
          handleZoomToFit();
        }}
        onDuplicate={() => {
          setQuickMenu(null);
          handleDuplicate();
        }}
        onDelete={() => {
          setQuickMenu(null);
          handleDelete();
        }}
        onEdit={() => {
          setQuickMenu(null);
          setActiveSheet('inspector');
        }}
        onArrange={() => {
          setQuickMenu(null);
          setActiveSheet('layers');
        }}
      />

      {/* Left Corner Thermal Wheel: ASSETS (Shapes, Kits, Images, Plug-ins) — 100% same wheel mechanics as Right Tools wheel */}
      <GooeyToolWheel
        id="assets"
        side="left"
        title="Assets"
        caption="ASSETS"
        captionActionLabel={
          effectiveAsset === 'figma'
            ? 'Plug-ins ↗'
            : `${effectiveAsset.charAt(0).toUpperCase() + effectiveAsset.slice(1)} ↗`
        }
        onCaptionAction={() => openStudioSheet(effectiveAsset)}
        items={leftWheelItems}
        reducedMotion={reducedMotion}
        collapsed={isPhone && wheelsOpen !== 'left'}
        paused={focusMode || wheelBasePaused || (isPhone && wheelsOpen !== null && wheelsOpen !== 'left')}
        onExpand={() => setWheelsOpen('left')}
        onCollapse={() => setWheelsOpen(null)}
        theme={theme}
        onSelect={(itemId) => {
          // Single tap opens the sheet for that asset (tap again to close). No double-tap.
          const tab = itemId as 'shapes' | 'kits' | 'images' | 'icons' | 'figma';
          const label = tab === 'figma' ? 'Plug-ins' : tab === 'icons' ? 'Icons' : tab;
          setActiveAsset(tab);
          toggleStudioSheet(tab);
          announce(activeSheet === tab ? `Closed ${label}` : `Opened ${label}`);
        }}
        onSnapSelect={(itemId) => {
          const tab = itemId as 'shapes' | 'kits' | 'images' | 'icons' | 'figma';
          const label = tab === 'figma' ? 'Plug-ins' : tab === 'icons' ? 'Icons' : tab;
          setActiveAsset(tab);
          announce(`Asset locked: ${label}`);
        }}
      />

      {/* Right Corner Thermal Wheel: TOOLS (Select/Direct Select double-tap, Pen, Text, Color Picker) */}
      <GooeyToolWheel
        id="tools"
        side="right"
        title="Tools"
        caption="TOOLS"
        items={rightWheelItems}
        reducedMotion={reducedMotion}
        collapsed={isPhone && wheelsOpen !== 'right'}
        paused={focusMode || wheelBasePaused || (isPhone && wheelsOpen !== null && wheelsOpen !== 'right')}
        onExpand={() => setWheelsOpen('right')}
        onCollapse={() => setWheelsOpen(null)}
        theme={theme}
        onSelect={(itemId) => {
          if (itemId === 'select_mode') {
            setActiveTool((curr) => {
              if (curr === 'select' || curr === 'direct_select') return curr;
              announce('Tool: Select (double-tap for Direct Select)');
              return 'select';
            });
            return;
          }
          const t = itemId as ToolId;
          setActiveTool((curr) => {
            const next = curr === t ? 'select' : t;
            announce(`Tool: ${next.replace('_', ' ')}`);
            return next;
          });
        }}
        onDoubleSelect={(itemId) => {
          if (itemId === 'select_mode') {
            setActiveTool((curr) => {
              const next: ToolId = curr === 'direct_select' ? 'select' : 'direct_select';
              announce(
                next === 'direct_select'
                  ? 'Direct Select: pull vertices & Bezier handles'
                  : 'Select mode'
              );
              return next;
            });
          } else if (itemId === 'pen') {
            setActiveTool((curr) => {
              const next: ToolId = curr === 'curvature_pen' ? 'pen' : 'curvature_pen';
              announce(next === 'curvature_pen' ? 'Curvature Pen mode' : 'Pen tool mode');
              return next;
            });
          }
        }}
        onSnapSelect={(itemId) => {
          if (itemId === 'select_mode') {
            setActiveTool((curr) => {
              const next: ToolId = curr === 'direct_select' ? 'direct_select' : 'select';
              announce(next === 'direct_select' ? 'Direct Select active' : 'Select active');
              return next;
            });
          } else {
            const t = itemId as ToolId;
            setActiveTool(t);
            announce(`Tool locked: ${t.replace('_', ' ')}`);
          }
        }}
      />

      <SwapIconSheet
        target={swapTarget}
        nodes={nodes}
        onClose={() => setSwapTarget(null)}
        onPick={handleSwapIconPick}
      />

      {sourceFor ? (() => {
        const srcNode = nodes.find((x) => x.id === sourceFor);
        if (!srcNode) return null;
        const srcSlug = (srcNode as { bsId?: string }).bsId || (srcNode as { buId?: string }).buId || '';
        if (!srcSlug) return null;
        const srcIsBeui = !(srcNode as { bsId?: string }).bsId;
        return (
          <SourcePanel
            slug={srcSlug}
            kit={srcIsBeui ? 'beUI' : 'blocks.so'}
            initialSource={(srcNode as { srcSource?: string }).srcSource ?? null}
            originalUrl={`${import.meta.env.BASE_URL}${srcIsBeui ? 'beui-src' : 'blocksso/src'}/${srcSlug}.txt`}
            onApply={(t) => handleApplySource(srcNode.id, t)}
            onReset={() => handleResetSource(srcNode.id)}
            onClose={() => setSourceFor(null)}
          />
        );
      })() : null}

      {/* Responsive Slide-Up Bottom Sheet / Desktop Drawer (Contextual per item + Asset browsers) */}
      <StudioSheet
        activeTab={activeSheet}
        activeTool={activeTool}
        activeColor={activeColor}
        nodes={nodes}
        selectedIds={selectedIds}
        artboard={artboard}
        recentDeviceIds={recentDeviceIds}
        onPickDevice={handlePickDevice}
        onOpenBoardOptions={handleOpenBoardOptions}
        tokens={tokens}
        gridMode={gridMode}
        snapToGrid={snapToGrid}
        snapToPixel={snapToPixel}
        smartGuides={smartGuides}
        motion={motion}
        onChangeTab={setActiveSheet}
        focusName={frameNameFocus}
        onRenameArtboard={handleRenameArtboard}
        onFocusNameConsumed={() => setFrameNameFocus(false)}
        onSelectTool={(t) => {
          setActiveTool(t);
        }}
        onUpdateNode={handleUpdateNode}
        onOpenSource={handleOpenSource}
        onCommitNodes={commitNodes}
        onSelectIds={setSelectedIds}
        onBooleanOp={handleBooleanOp}
        onGroupSelection={handleGroupSel}
        onUngroupSelection={handleUngroupSel}
        onSetGridMode={(m) => {
          setGridMode(m);
          announce(`Grid: ${m}`);
        }}
        onToggleSnapGrid={() => {
          setSnapToGrid((v) => !v);
          announce(`Snap to grid ${!snapToGrid ? 'enabled' : 'disabled'}`);
        }}
        onToggleSnapPixel={() => {
          setSnapToPixel((v) => !v);
          announce(`Snap to pixel ${!snapToPixel ? 'enabled' : 'disabled'}`);
        }}
        onToggleSmartGuides={() => {
          setSmartGuides((v) => !v);
          announce(`Smart guides ${!smartGuides ? 'enabled' : 'disabled'}`);
        }}
        onChangeArtboard={(ab) => {
          /* Keep the artboard's own id (same desync guard as the top bar):
             adopting the preset id strands activeArtboardId and later
             size updates stop matching anything. */
          const prev = artboard;
          const frame = deviceFrameFor(ab.device);
          if (frame) rememberDevice(frame.id);
          const next = frame ? { ...ab, width: frame.screenWidth, height: frame.screenHeight } : ab;
          const nw = next.width, nh = next.height;
          /* Constraints reflow against the new board: a left pin keeps its
             stride, a right pin keeps its right margin, and a center pin
             stays centred. Layers without constraints do not move. */
          const reflowed = reflowNodes(nodes, nw, nh);
          pushBoardHistory();
          setArtboard({ ...prev, name: next.name, width: nw, height: nh, device: next.device, deviceFinish: next.deviceFinish });
          // Refit around the new screen size and device frame.
          const fit = fitDeviceViewport(next, window.innerWidth, window.innerHeight - 120, isPhone);
          setViewport({ panX: fit.panX, panY: fit.panY, zoom: fit.zoom, rotation: 0 });
          if (nw !== prev.width || nh !== prev.height) setNodes(reflowed);
          announce(`Artboard set to ${ab.name}`, { undo: true });
        }}
        onApplyTokens={handleApplyTokens}
        onDropBencho={handleDropBencho}
        onDropLab={handleDropLab}
        onLabLive={handleLabLive}
        onLabCommit={handleLabCommit}
        onLabFrame={handleLabFrame}
        onExportBlockHtml={handleExportBlockHtml}
        onExportBlockCss={handleExportBlockCss}
        onExportBlockZip={(nodeId) => void handleExportBlockZip(nodeId)}
        onExportBlockPng={(nodeId) => void handleExportBlockPng(nodeId)}
        onCopyBlockCss={handleCopyBlockCss}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={canUndo}
        canRedo={canRedo}
        atomPick={atomPick}
        labAtoms={labAtoms}
        onPickAtom={handleAtomPick}
        onAtomEdit={handleAtomEdit}
        onOpenIconSearch={(nodeId, atomId, iconName) => setSwapTarget({ kind: 'atom', nodeId, atomId, iconName })}
        onClearAtom={() => setAtomPick(null)}
        iconPaths={iconPaths}
        onSwapBlockIcon={(nodeId, iconName) => setSwapTarget({ kind: 'block', nodeId, iconName })}
        onDropKit={handleDropKit}
        onMotionChange={(patch) => setMotion((prev) => ({ ...prev, ...patch }))}
        onExportPoster={handleExportPoster}
        onExportSvg={() => { void exportSvg(artboard); }}
        onSaveFile={handleSaveBoardFile}
        onSharePoster={handleSharePoster}
                theme={theme}
                onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onDuplicate={handleDuplicate}
        onDelete={handleDelete}
        onAnnounce={announce}
      />

      <WheelSettingsSheet open={wheelSettingsOpen} onClose={() => setWheelSettingsOpen(false)} theme={theme} />
      {isPhone && guideOpen && phoneNav === 'canvas' && <MobileGuide onDone={finishGuide} />}
    </div>
  );
};

export default App;