/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Self-test: run the real studio in a frame, measure it, and print a report.
 * Built for a phone with no computer: open /selftest, press Run, copy the
 * report. Every test states what it saw, so a failure can be acted on without
 * a screenshot.
 *
 * The frame is the same origin as this page, so the tests read its document
 * directly. They never change the saved board beyond opening it.
 */
import { useCallback, useRef, useState } from 'react';
import { buildBoardEnvelope, parseBoardEnvelope } from '../ink/services/boardFile';
import type { AtomEdits, PieceIdNode } from '../ink/services/blockAtoms';

type TestState = 'pass' | 'fail' | 'warn';

interface Row {
  id: string;
  label: string;
  state: TestState;
  detail: string;
}

const WIDTHS = [390, 320, 430];
const MIN_TARGET = 32;

/* ---------------------------------------------------------------- helpers */

function sleep(ms: number): Promise<void> {
  return new Promise((r) => window.setTimeout(r, ms));
}

function waitFor<T>(fn: () => T | null | false | undefined, timeout = 9000, step = 120): Promise<T | null> {
  const start = performance.now();
  return new Promise((resolve) => {
    const tick = () => {
      let v: T | null | false | undefined = null;
      try {
        v = fn();
      } catch {
        v = null;
      }
      if (v) {
        resolve(v as T);
        return;
      }
      if (performance.now() - start > timeout) {
        resolve(null);
        return;
      }
      window.setTimeout(tick, step);
    };
    tick();
  });
}

function shown(win: Window, el: Element): boolean {
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  const cs = win.getComputedStyle(el);
  if (cs.visibility === 'hidden' || cs.display === 'none') return false;
  if (Number(cs.opacity || '1') < 0.05) return false;
  return true;
}

function nameOf(el: Element): string {
  const label = el.getAttribute('aria-label') || el.getAttribute('title');
  if (label) return label.slice(0, 40);
  const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
  if (text) return text.slice(0, 30);
  const cls = typeof (el as HTMLElement).className === 'string' ? (el as HTMLElement).className : '';
  const first = cls.split(/\s+/).filter(Boolean)[0];
  return `${el.tagName.toLowerCase()}${first ? `.${first}` : ''}`;
}

/** True when an ancestor scrolls or clips this element inside the screen, so
 *  the element cannot push the page wider. */
function clippedByAncestor(win: Window, el: Element): boolean {
  let p = el.parentElement;
  while (p && p !== win.document.body) {
    const cs = win.getComputedStyle(p);
    const ox = cs.overflowX;
    if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') {
      const r = p.getBoundingClientRect();
      if (r.width > 0 && r.left >= -1 && r.right <= win.innerWidth + 1) return true;
    }
    p = p.parentElement;
  }
  return false;
}

/** Elements whose box leaves the viewport at this width. */
function overflowAt(win: Window): string[] {
  const doc = win.document;
  const vw = win.innerWidth;
  const bad: string[] = [];
  const seen = new Set<string>();
  const all = Array.from(doc.body.querySelectorAll('*'));
  for (const el of all) {
    if (bad.length >= 4) break;
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'META') continue;
    const r = el.getBoundingClientRect();
    if (r.right <= vw + 2 && r.left >= -2) continue;
    if (!shown(win, el)) continue;
    if (clippedByAncestor(win, el)) continue;
    const key = `${Math.round(r.left)}|${Math.round(r.right)}|${tag}`;
    if (seen.has(key)) continue;
    seen.add(key);
    bad.push(`${nameOf(el)} ${Math.round(r.left)}→${Math.round(r.right)}`);
  }
  return bad;
}

/** Text or content cut by its own box: the classic "this label loses its
 *  last line" bug, which a page-wide overflow sweep cannot see. Ellipsis is
 *  skipped on purpose, because that cut is intended. */
function cutInsideBox(win: Window): string[] {
  const out: string[] = [];
  const all = Array.from(win.document.body.querySelectorAll<HTMLElement>('*'));
  for (const el of all) {
    if (out.length >= 4) break;
    if (!shown(win, el)) continue;
    if (el.clientWidth < 4 || el.clientHeight < 4) continue;
    const cs = win.getComputedStyle(el);
    const hidesX = cs.overflowX === 'hidden' || cs.overflowX === 'clip';
    const hidesY = cs.overflowY === 'hidden' || cs.overflowY === 'clip';
    if (!hidesX && !hidesY) continue;
    if (cs.textOverflow === 'ellipsis') continue;
    if (el.getAttribute('aria-hidden') === 'true') continue;
    const cutX = hidesX ? el.scrollWidth - el.clientWidth : 0;
    const cutY = hidesY ? el.scrollHeight - el.clientHeight : 0;
    if (cutX <= 2 && cutY <= 2) continue;
    /* Only a real cut of real text counts. A hit box that pokes a few pixels
       past a clipping container is not a cut label, and reporting it sends
       people hunting a bug that is not there. */
    const box = el.getBoundingClientRect();
    let lost: string | null = null;
    for (const d of Array.from(el.querySelectorAll<HTMLElement>('*'))) {
      if (d.children.length > 0) continue;
      const text = (d.textContent || '').trim();
      if (text.length < 2) continue;
      if (!shown(win, d)) continue;
      const r = d.getBoundingClientRect();
      const outside = r.bottom > box.bottom + 1 || r.top < box.top - 1 || r.right > box.right + 1 || r.left < box.left - 1;
      if (outside) {
        lost = text.slice(0, 26);
        break;
      }
    }
    if (!lost) continue;
    const axis = cutX > cutY ? `${cutX}px wide` : `${cutY}px tall`;
    out.push(`"${lost}" in ${nameOf(el)} cuts ${axis}`);
  }
  return out;
}

function smallTargets(win: Window): string[] {
  const nodes = Array.from(win.document.querySelectorAll<HTMLElement>('button, a, [role="button"], input, select'));
  const out: string[] = [];
  for (const el of nodes) {
    if (out.length >= 4) break;
    if (!shown(win, el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width >= MIN_TARGET && r.height >= MIN_TARGET) continue;
    if (clippedByAncestor(win, el)) continue;
    out.push(`${nameOf(el)} ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  return out;
}

function parseColor(c: string): [number, number, number, number] | null {
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const p = m[1].split(',').map((x) => Number(x.trim()));
  if (p.length < 3) return null;
  return [p[0], p[1], p[2], p[3] === undefined ? 1 : p[3]];
}

function bgBehind(win: Window, el: Element): [number, number, number] {
  let p: Element | null = el;
  while (p) {
    const c = parseColor(win.getComputedStyle(p).backgroundColor);
    if (c && c[3] > 0.9) return [c[0], c[1], c[2]];
    p = p.parentElement;
  }
  const body = parseColor(win.getComputedStyle(win.document.body).backgroundColor);
  if (body && body[3] > 0.9) return [body[0], body[1], body[2]];
  return [255, 255, 255];
}

function lum(rgb: [number, number, number]): number {
  const f = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
}

function contrast(a: [number, number, number], b: [number, number, number]): number {
  const l1 = lum(a);
  const l2 = lum(b);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

/** Text that reads below 4.5:1 against the colour actually behind it. */
function weakContrast(win: Window): string[] {
  const out: string[] = [];
  const all = Array.from(win.document.body.querySelectorAll('*'));
  for (const el of all) {
    if (out.length >= 4) break;
    if (el.children.length > 0) continue;
    const text = (el.textContent || '').trim();
    if (text.length < 2) continue;
    if (!shown(win, el)) continue;
    const cs = win.getComputedStyle(el);
    const fg = parseColor(cs.color);
    if (!fg || fg[3] < 0.6) continue;
    const size = Number.parseFloat(cs.fontSize);
    if (!Number.isFinite(size) || size < 9) continue;
    const bg = bgBehind(win, el);
    const r = contrast([fg[0], fg[1], fg[2]], bg);
    const floor = size >= 24 ? 3 : 4.5;
    if (r < floor) out.push(`${text.slice(0, 24)} ${r.toFixed(1)}:1`);
  }
  return out;
}

/* -------------------------------------------------------------- component */

export function SelfTest() {
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [running, setRunning] = useState(false);
  const [showFrame, setShowFrame] = useState(true);
  const [copied, setCopied] = useState(false);

  const run = useCallback(async () => {
    const frame = frameRef.current;
    if (!frame || running) return;
    setRunning(true);
    setCopied(false);
    setRows([]);
    const out: Row[] = [];
    const push = (row: Row) => {
      out.push(row);
      setRows([...out]);
    };

    const errors: string[] = [];
    try {
      /* 1. Boot the studio in the frame. */
      const stamp = Date.now();
      const t0 = performance.now();
      frame.style.width = `${WIDTHS[0]}px`;
      frame.src = `/studio?selftest=${stamp}`;
      const doc = await waitFor(() => {
        const d = frame.contentDocument;
        if (!d || !d.querySelector('#root')) return null;
        if (!frame.contentWindow?.location.search.includes(String(stamp))) return null;
        if (!d.querySelector('#root')?.childElementCount) return null;
        return d;
      }, 25000, 150);
      if (!doc) {
        push({ id: 'boot', label: 'Studio loads', state: 'fail', detail: 'The frame stayed empty. Check the dev server, then reload.' });
        setRunning(false);
        return;
      }
      const win = frame.contentWindow as Window;
      push({ id: 'boot', label: 'Studio loads', state: 'pass', detail: `${Math.round(performance.now() - t0)} ms to first paint` });

      win.addEventListener('error', (e) => errors.push((e as ErrorEvent).message || 'script error'));
      win.addEventListener('unhandledrejection', () => errors.push('unhandled promise rejection'));

      /* 2. Reach the board canvas. */
      const openBtn = doc.querySelector<HTMLElement>('[aria-label^="Open board"]');
      if (openBtn) openBtn.click();
      const canvas = await waitFor(() => doc.querySelector('[aria-label="Back to boards"]'), 9000);
      push(
        canvas
          ? { id: 'canvas', label: 'Board canvas opens', state: 'pass', detail: 'Back button found in the editor header' }
          : { id: 'canvas', label: 'Board canvas opens', state: 'fail', detail: openBtn ? 'Tapped the board, the editor header never came.' : 'No board row and no editor header.' },
      );

      /* 3. Width sweep: nothing may sit past the screen edge. */
      for (const w of WIDTHS) {
        frame.style.width = `${w}px`;
        await sleep(520);
        const vw = win.innerWidth;
        const bad = overflowAt(win);
        const page = doc.documentElement;
        const pageWide = page.scrollWidth - page.clientWidth;
        const detail = bad.length
          ? `Past the edge: ${bad.join(' · ')}`
          : pageWide > 2
            ? `Page can scroll ${pageWide}px sideways, but no single element was named.`
            : 'Nothing past the edge';
        push({
          id: `w${w}`,
          label: `Nothing overflows at ${w}px`,
          state: bad.length || pageWide > 2 ? 'fail' : 'pass',
          detail: `Frame ${vw}px. ${detail}`,
        });
      }

      /* 4. Touch targets, measured at the phone width. */
      frame.style.width = `${WIDTHS[0]}px`;
      await sleep(400);
      const targets = smallTargets(win);
      push({
        id: 'targets',
        label: `Tap targets at least ${MIN_TARGET}px`,
        state: targets.length ? 'warn' : 'pass',
        detail: targets.length ? `Small: ${targets.join(' · ')}` : 'Every visible control is big enough',
      });

      /* 5. Content cut inside its own box (text that loses a line). */
      const cut = cutInsideBox(win);
      push({
        id: 'cut',
        label: 'Nothing cut inside a box',
        state: cut.length ? 'warn' : 'pass',
        detail: cut.length ? `Cut: ${cut.join(' · ')}` : 'No hidden overflow found at the phone width',
      });

      /* 6. Contrast of visible text. */
      const weak = weakContrast(win);
      push({
        id: 'contrast',
        label: 'Text contrast 4.5:1 or better',
        state: weak.length ? 'warn' : 'pass',
        detail: weak.length ? `Low: ${weak.join(' · ')}` : 'No low-contrast text found',
      });

      /* 7. Board file round trip: the backup path must not rot. */
      let fileOk = false;
      let fileDetail = 'Round trip failed';
      try {
        const sample = {
          nodes: [{ id: 'n1', type: 'rect' }],
          artboard: { width: 390, height: 844, name: 'Self-test' },
          artboards: [{ id: 'ab1', width: 390, height: 844 }],
          tokens: { accent: '#7A4A8C' },
        };
        const text = JSON.stringify(buildBoardEnvelope(sample, 'Self-test board', 1));
        const back = parseBoardEnvelope(text);
        const width = (back.board.artboard as { width?: number } | undefined)?.width;
        let rejected = false;
        try {
          parseBoardEnvelope('{"hello":1}');
        } catch {
          rejected = true;
        }
        fileOk = width === 390 && rejected;
        fileDetail = fileOk ? 'Saved and read back a board, and refused a wrong file' : `Read width ${String(width)}, wrong-file guard ${rejected ? 'ran' : 'did not run'}`;
      } catch (e) {
        fileDetail = (e as Error)?.message || 'Round trip threw';
      }
      push({ id: 'file', label: 'Board file save and open', state: fileOk ? 'pass' : 'fail', detail: fileDetail });

      /* 8. Piece editing: one label changes, its neighbour stays. Runs on a
            small fixture, so it never touches the board. */
      let pieceOk = false;
      let pieceDetail = 'The piece engine did not run';
      try {
        const { collectBlockAtoms, applyDirectEdits, assignPieceIds } = await import('../ink/services/blockAtoms');
        const host = document.createElement('div');
        host.style.cssText = 'position:fixed;left:-10000px;top:0;width:360px';
        /* A button that carries its label twice, exactly like a tab pill. */
        host.innerHTML =
          '<div style="display:flex;gap:8px;padding:8px">' +
          '<button style="padding:8px 14px;font-size:14px">Tabs<span>Tabs</span></button>' +
          '<button style="padding:8px 14px;font-size:14px">Details<span>Details</span></button>' +
          '</div>';
        document.body.appendChild(host);
        const atoms = collectBlockAtoms(window, host, location.href, 360, 80);
        const labels = atoms.filter((a) => a.kind === 'text');
        const tabLabel = labels.find((a) => (a.text || '').trim() === 'Tabs');
        if (!tabLabel) throw new Error('no label piece was collected');
        const first = assignPieceIds({}, atoms, host);
        const tabPiece = first.atoms.find((a) => (a.text || '').trim() === 'Tabs');
        if (!tabPiece) throw new Error('the label piece got no id');
        /* Ids change at assign time, so the edit goes in under the piece id
           exactly as the inspector does it. */
        applyDirectEdits(host, {
          [tabPiece.id]: { text: 'Home', fp: { tag: tabLabel.tag, text: 'Tabs', kind: 'text' } },
        });
        const after = (host.innerText || '').replace(/\s+/g, ' ').trim();
        const again = assignPieceIds(
          { pieceIds: first.map, atomEdits: { [tabPiece.id]: { text: 'Home', fp: { tag: tabLabel.tag, text: 'Tabs', kind: 'text' } } } },
          collectBlockAtoms(window, host, location.href, 360, 80),
          host,
        );
        const sameId = again.atoms.some((a) => a.id === tabPiece.id && (a.text || '').includes('Home'));
        pieceOk = labels.length >= 2 && after.includes('Home') && after.includes('Details') && !after.includes('TabsTabs') && sameId;
        pieceDetail = pieceOk
          ? `${labels.length} label pieces; one renamed, its neighbour kept, id ${tabPiece.id} held`
          : `labels ${labels.length}, text "${after.slice(0, 40)}", id held ${sameId}`;
        host.remove();
      } catch (e) {
        pieceDetail = (e as Error)?.message || 'The piece test threw';
      }
      push({ id: 'piece', label: 'Piece edit changes one label', state: pieceOk ? 'pass' : 'fail', detail: pieceDetail });

      /* 9. Reload: a piece's font, line height and tracking, and the block
            frame, come back from the saved record. The studio page is really
            reloaded inside the frame, so every live style is gone; the record
            is read back from its storage and the editor's own collect ->
            assign -> remap -> apply path runs again. */
      let reloadOk = false;
      let reloadDetail = 'The reload check did not run';
      try {
        const { collectBlockAtoms, assignPieceIds, applyDirectEdits, remapEdits, editsToCssRules } = await import('../ink/services/blockAtoms');
        type Saved = PieceIdNode & { atomEdits?: AtomEdits };
        const key = 'ink-selftest-reload-v1';
        const stack = "Georgia, 'Times New Roman', serif";
        const fixture = (w: Window): HTMLElement => {
          const host = w.document.createElement('div');
          host.style.cssText = 'position:fixed;left:-10000px;top:0;width:360px';
          host.innerHTML =
            '<div style="padding:10px;border-radius:8px;background:#f5f5f4">' +
            '<button style="padding:8px 14px;font-size:14px">Tabs<span>Tabs</span></button>' +
            '</div>';
          w.document.body.appendChild(host);
          return host;
        };
        const applySaved = (w: Window, host: HTMLElement, saved: Saved) => {
          const atoms = assignPieceIds(saved, collectBlockAtoms(w, host, w.location.href, 360, 80), host);
          const remapped = remapEdits(saved.atomEdits, atoms.atoms);
          for (const [id, e] of Object.entries(remapped.eff)) {
            const el = host.querySelector(`[data-ink-atom="${id}"]`);
            if (!el || !e.css) continue;
            for (const [k, v] of Object.entries(e.css)) (el as HTMLElement).style.setProperty(k, v, 'important');
          }
          applyDirectEdits(host, remapped.eff);
          return atoms.atoms;
        };
        const firstHost = fixture(win);
        const first = assignPieceIds({}, collectBlockAtoms(win, firstHost, win.location.href, 360, 80), firstHost);
        const piece = first.atoms.find((a) => a.kind === 'text');
        if (!piece) throw new Error('no text piece was collected');
        const record: Saved = {
          pieceIds: first.map,
          atomEdits: {
            [piece.id]: {
              css: { 'font-family': stack, 'line-height': '1.8', 'letter-spacing': '2px' },
              fp: { tag: piece.tag, text: (piece.text || '').trim(), kind: 'text' },
            },
          },
        };
        applySaved(win, firstHost, record);
        win.localStorage.setItem(key, JSON.stringify(record));
        firstHost.remove();
        /* The real reload: a new navigation of the studio page. */
        const stamp2 = Date.now();
        frame.src = `/studio?selftest=${stamp2}`;
        const doc2 = await waitFor(() => {
          const d = frame.contentDocument;
          if (!d || !d.querySelector('#root')?.childElementCount) return null;
          if (!frame.contentWindow?.location.search.includes(String(stamp2))) return null;
          return d;
        }, 25000, 150);
        if (!doc2) throw new Error('the page did not come back after reload');
        const win2 = frame.contentWindow as Window;
        const stored = win2.localStorage.getItem(key);
        if (!stored) throw new Error('the saved record was lost on reload');
        const back = JSON.parse(stored) as Saved;
        const host2 = fixture(win2);
        const again = applySaved(win2, host2, back);
        const samePiece = again.some((a) => a.id === piece.id);
        const labelEl = host2.querySelector('button span') as HTMLElement | null;
        const cs = labelEl ? win2.getComputedStyle(labelEl) : null;
        /* Read the values now: a computed style object is live, and it goes
           empty once the fixture leaves the document. */
        const fontName = (cs?.fontFamily || '').split(',')[0] || '-';
        const leadPx = cs ? Number.parseFloat(cs.lineHeight) : Number.NaN;
        const trackPx = cs ? Number.parseFloat(cs.letterSpacing) : Number.NaN;
        const fontOk = !!cs && /georgia/i.test(cs!.fontFamily);
        const leadingOk = Number.isFinite(leadPx) && Math.abs(leadPx - 25.2) < 0.6;
        const trackingOk = Number.isFinite(trackPx) && Math.abs(trackPx - 2) < 0.1;
        /* The exporter reads these same declarations, so a rule here means the
           edit can reach exported CSS. */
        const css = editsToCssRules(record.atomEdits, '.ml-block');
        const cssOk = /font-family/.test(css) && /line-height/.test(css) && /letter-spacing/.test(css);
        const board = { nodes: [{ id: 'n1', labFrame: { background: '#FFF3E0', borderWidth: 4, borderColor: '#18181b' } }] };
        const parsed = parseBoardEnvelope(JSON.stringify(buildBoardEnvelope(board as unknown as Parameters<typeof buildBoardEnvelope>[0], 'Reload')));
        const savedFrame = (parsed.board.nodes as unknown as { labFrame?: { background?: string; borderWidth?: number } }[] | undefined)?.[0]?.labFrame;
        const frameOk = savedFrame?.background === '#FFF3E0' && savedFrame?.borderWidth === 4;
        win2.localStorage.removeItem(key);
        reloadOk = fontOk && leadingOk && trackingOk && cssOk && frameOk && samePiece;
        const shown = cs
          ? `${fontName} ${Math.round(leadPx)}px / ${Number.isFinite(trackPx) ? trackPx : '-'}px`
          : 'no label';
        host2.remove();
        reloadDetail = reloadOk
          ? `${shown}, piece ${piece.id} held, rule and frame kept after a real reload`
          : `font ${fontOk}, leading ${leadingOk}, tracking ${trackingOk}, rule ${cssOk}, frame ${frameOk}, piece ${samePiece}`;
      } catch (e) {
        reloadDetail = (e as Error)?.message || 'The reload test threw';
      }
      push({ id: 'reload', label: 'Piece type and block frame survive reload', state: reloadOk ? 'pass' : 'fail', detail: reloadDetail });

      /* 10. Export: the saved record reaches a real HTML file. The test builds
            a block from a fixture, exports it with the same function the
            button uses, opens that HTML in a frame and measures the result. */
      let exportOk = false;
      let exportDetail = 'The export check did not run';
      try {
        const { buildBlockFiles, buildBlockBundle } = await import('../ink/services/htmlExport');
        const { collectBlockAtoms, assignPieceIds } = await import('../ink/services/blockAtoms');
        const doc = frame.contentDocument;
        const win = frame.contentWindow;
        if (!doc || !win) throw new Error('the studio frame is not readable');
        const host = doc.createElement('div');
        host.style.cssText = 'position:fixed;left:-10000px;top:0;width:360px';
        host.innerHTML =
          '<div style="padding:10px;border-radius:8px;background:#f5f5f4">' +
          '<button style="padding:8px 14px;font-size:14px">Tabs<span>Tabs</span></button>' +
          '</div>';
        doc.body.appendChild(host);
        const collected = assignPieceIds({}, collectBlockAtoms(win, host, win.location.href, 360, 80), host);
        const piece = collected.atoms.find((a) => a.kind === 'text' && (a.text || '').trim() === 'Tabs');
        if (!piece) throw new Error('no text piece to export');
        const node = {
          id: 'export-test', name: 'Tabs export', type: 'component', x: 0, y: 0, width: 360, height: 80,
          rotation: 0, scaleX: 1, scaleY: 1, fill: 'transparent', stroke: 'transparent', strokeWidth: 0,
          opacity: 1, blendMode: 'normal', visible: true, locked: false, effects: [], keyframes: {}, staggerMs: 0,
          labItem: 'beui-tabs', labStyle: { bg: '#f5f5f4' },
          labFrame: { background: '#FFF3E0', borderWidth: 4, borderColor: '#18181b' },
          pieceIds: collected.map,
          atomEdits: {
            [piece.id]: {
              css: { 'font-family': "Georgia, 'Times New Roman', serif", 'line-height': '1.8', 'letter-spacing': '2px' },
              motion: { preset: 'spring', durationMs: 700, delayMs: 0, loop: false, spring: { stiffness: 170, damping: 16, mass: 1 } },
              fp: { tag: piece.tag, text: 'Tabs', kind: 'text' },
            },
          },
        } as unknown as import('../ink/types').SceneNode;
        const files = buildBlockFiles(node, host, collected.atoms);
        /* The folder is built before the fixture leaves the page: the manifest
           and the frame page are part of what a person downloads. */
        const bundle = await buildBlockBundle(node, host, collected.atoms);
        host.remove();
        const out = doc.createElement('iframe');
        out.style.cssText = 'position:fixed;left:-10000px;top:0;width:420px;height:320px';
        doc.body.appendChild(out);
        await new Promise<void>((resolve) => {
          out.onload = () => resolve();
          out.srcdoc = files.html;
        });
        const od = out.contentDocument;
        const ow = out.contentWindow;
        const block = od?.querySelector('.ml-block') as HTMLElement | null;
        const label = od?.querySelector(`.ml-${piece.id}`) as HTMLElement | null;
        const bs = block && ow ? ow.getComputedStyle(block) : null;
        const ls = label && ow ? ow.getComputedStyle(label) : null;
        const bgOk = bs?.backgroundColor === 'rgb(255, 243, 224)';
        const borderOk = bs ? Math.abs(Number.parseFloat(bs.borderTopWidth) - 4) < 0.2 : false;
        const fontOk = !!ls && /georgia/i.test(ls.fontFamily);
        const leadOk = !!ls && Math.abs(Number.parseFloat(ls.lineHeight) - 25.2) < 0.6;
        const trackOk = !!ls && Math.abs(Number.parseFloat(ls.letterSpacing) - 2) < 0.1;
        const varOk = /--ml-/.test(files.css) && /var\(--ml-/.test(files.css);
        const motionOk = /@keyframes/.test(files.css) && /prefers-reduced-motion/.test(files.css);
        /* A spring becomes a sampled CSS linear() curve, with no script. */
        const springOk = /linear\(0(?:, |\.)/.test(files.css) && !/cubic-bezier/.test(files.css.match(/\.ml-[a-z0-9]+ \{ animation:[^}]+\}/)?.[0] || '');
        const frameFile = bundle.files.find((f) => f.name === 'frame.html');
        const manifestFile = bundle.files.find((f) => f.name === 'motionlab.block.json');
        const frameText = frameFile ? new TextDecoder().decode(frameFile.data) : '';
        const man = manifestFile
          ? (JSON.parse(new TextDecoder().decode(manifestFile.data)) as { $schema?: string; type?: string; files?: { path?: string }[]; name?: string })
          : null;
        const registryOk = !!man && /registry-item/.test(man.$schema || '') && man.type === 'registry:block' && (man.files?.length || 0) >= 4;
        const frameOk = /data-ml-frame/.test(frameText) && /<iframe[^>]+src="index.html"/.test(frameText);
        exportOk = bgOk && borderOk && fontOk && leadOk && trackOk && varOk && motionOk && springOk && registryOk && frameOk;
        exportDetail = exportOk
          ? `frame ${Number.parseFloat(bs?.borderTopWidth || '0')}px on ${bs?.backgroundColor}, ${(ls?.fontFamily || '').split(',')[0]} ${Math.round(Number.parseFloat(ls?.lineHeight || '0'))}px / ${ls?.letterSpacing}, spring linear() curve, registry manifest, frame page`
          : `frame ${bgOk}/${borderOk}, font ${fontOk}, leading ${leadOk}, tracking ${trackOk}, vars ${varOk}, motion ${motionOk}, spring ${springOk}, manifest ${registryOk}, frame ${frameOk}`;
        out.remove();
      } catch (e) {
        exportDetail = (e as Error)?.message || 'The export test threw';
      }
      push({ id: 'export', label: 'Exported file keeps frame and piece type', state: exportOk ? 'pass' : 'fail', detail: exportDetail });

      /* 11. Runtime errors seen after boot. */
      push({
        id: 'errors',
        label: 'No runtime errors',
        state: errors.length ? 'warn' : 'pass',
        detail: errors.length ? errors.slice(0, 3).join(' · ') : 'No error events after load',
      });
    } catch (e) {
      push({ id: 'crash', label: 'Test run finished', state: 'fail', detail: (e as Error)?.message || 'The test runner threw' });
    } finally {
      setRunning(false);
    }
  }, [running]);

  const report = rows
    .map((r) => `${r.state === 'pass' ? 'PASS' : r.state === 'fail' ? 'FAIL' : 'WARN'}  ${r.label} — ${r.detail}`)
    .join('\n');

  const copy = useCallback(async () => {
    const text = `Motion Lab self-test — ${new Date().toLocaleString()}\n${report}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        /* the report stays on screen */
      }
      ta.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }, [report]);

  const ink = 'var(--color-ink)';
  const sub = 'var(--color-ink-muted)';
  const line = 'var(--color-line)';
  const depth = rows.reduce(
    (acc, r) => {
      if (r.state === 'fail') acc.fail += 1;
      else if (r.state === 'warn') acc.warn += 1;
      else acc.pass += 1;
      return acc;
    },
    { pass: 0, warn: 0, fail: 0 },
  );

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--color-canvas)', color: ink, padding: '18px 16px 40px', fontFamily: 'inherit' }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: '-0.01em' }}>Self-test</div>
            <div style={{ fontSize: 13, color: sub, marginTop: 4 }}>Runs the real studio in a frame at 390, 320 and 430px.</div>
          </div>
          <a href="/studio" style={{ fontSize: 12, color: sub, textDecoration: 'underline' }}>Back to studio</a>
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={run}
            disabled={running}
            style={{ minHeight: 44, padding: '0 18px', borderRadius: 12, border: 'none', background: 'var(--wheel-accent)', color: '#18181B', fontWeight: 700, fontSize: 14, cursor: running ? 'default' : 'pointer', opacity: running ? 0.6 : 1 }}
          >
            {running ? 'Running…' : rows.length ? 'Run again' : 'Run tests'}
          </button>
          <button
            type="button"
            onClick={copy}
            disabled={!rows.length}
            style={{ minHeight: 44, padding: '0 16px', borderRadius: 12, border: `1px solid ${line}`, background: 'var(--color-surface)', color: ink, fontWeight: 600, fontSize: 13, cursor: rows.length ? 'pointer' : 'default', opacity: rows.length ? 1 : 0.5 }}
          >
            {copied ? 'Copied' : 'Copy report'}
          </button>
          <button
            type="button"
            onClick={() => setShowFrame((v) => !v)}
            style={{ minHeight: 44, padding: '0 16px', borderRadius: 12, border: `1px solid ${line}`, background: 'transparent', color: sub, fontWeight: 600, fontSize: 13 }}
          >
            {showFrame ? 'Hide device' : 'Show device'}
          </button>
        </div>

        {rows.length > 0 && (
          <div style={{ display: 'flex', gap: 14, marginTop: 14, fontSize: 12, color: sub }}>
            <span style={{ color: '#3F9D6A', fontWeight: 700 }}>{depth.pass} pass</span>
            <span style={{ color: '#B98900', fontWeight: 700 }}>{depth.warn} warn</span>
            <span style={{ color: '#C0473B', fontWeight: 700 }}>{depth.fail} fail</span>
          </div>
        )}

        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {rows.map((r) => {
            const color = r.state === 'pass' ? '#3F9D6A' : r.state === 'fail' ? '#C0473B' : '#B98900';
            const word = r.state === 'pass' ? 'PASS' : r.state === 'fail' ? 'FAIL' : 'WARN';
            return (
              <div key={r.id} style={{ border: `1px solid ${line}`, borderLeft: `3px solid ${color}`, borderRadius: 10, padding: '9px 11px', background: 'var(--color-surface)' }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>{r.label}</span>
                  <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.08em', color }}>{word}</span>
                </div>
                <div style={{ fontSize: 12, color: sub, marginTop: 3, lineHeight: 1.45 }}>{r.detail}</div>
              </div>
            );
          })}
          {!rows.length && !running && (
            <div style={{ border: `1px dashed ${line}`, borderRadius: 10, padding: 14, fontSize: 12.5, color: sub }}>
              Press Run tests. The phone stays usable while it works; the run takes about a minute.
            </div>
          )}
        </div>

        <div style={{ marginTop: 16, display: showFrame ? 'block' : 'none' }}>
          <div style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: sub, marginBottom: 6 }}>Device</div>
          <div style={{ overflow: 'auto', border: `1px solid ${line}`, borderRadius: 14, background: '#000', maxHeight: '70dvh' }}>
            <iframe
              ref={frameRef}
              title="Studio under test"
              style={{ width: 390, height: 760, border: 'none', display: 'block', background: 'var(--color-canvas)' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default SelfTest;
