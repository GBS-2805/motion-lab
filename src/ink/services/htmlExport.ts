/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * htmlExport: turns one Motion Lab block into real files that open from disk.
 *
 * Two sources, one result:
 * - the live card supplies layout and markup (the block is a live component),
 * - the saved record supplies everything a person edited: the block frame,
 *   piece CSS, piece motion. Those values are written as CSS variables and
 *   `.ml-<pieceId>` rules, and are removed from the captured inline styles, so
 *   the record wins in the exported file.
 *
 * Outputs: a self-contained HTML file, a CSS file, and a folder `.zip`
 * (index.html, block.css, motionlab.block.json, assets/).
 */
import { editsToCssRules } from './blockAtoms';
import type { AtomEdits, BlockAtom } from './blockAtoms';
import type { SceneNode } from '../types';

/* Computed properties worth copying. Anything that affects how the block
   looks or lays out must be here, or the export drifts from the canvas. */
const PROPS = [
  'display', 'position', 'top', 'right', 'bottom', 'left', 'z-index', 'box-sizing',
  'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height',
  'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'flex-direction', 'flex-wrap', 'flex-grow', 'flex-shrink', 'flex-basis',
  'align-items', 'align-self', 'justify-content', 'gap', 'row-gap', 'column-gap',
  'grid-template-columns', 'grid-template-rows',
  'overflow', 'overflow-x', 'overflow-y',
  'color', 'background-color', 'background-image', 'background-size', 'background-position', 'background-repeat',
  'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width',
  'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style',
  'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
  'border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius',
  'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing',
  'text-align', 'text-transform', 'text-decoration-line', 'white-space',
  'opacity', 'transform', 'transform-origin', 'box-shadow', 'clip-path',
];

/** A few no-op values would only bloat every exported element. */
const SKIP: Record<string, string[]> = {
  'background-image': ['none'],
  'box-shadow': ['none'],
  transform: ['none'],
  'clip-path': ['none'],
  'z-index': ['auto'],
};

/* ------------------------------------------------------------------ motion */

export type PieceMotionPreset = 'fade-up' | 'fade-in' | 'scale-in' | 'slide-left' | 'pop' | 'spring';

/** Spring physics, with the same meaning as Motion's spring options. */
export interface SpringSpec {
  stiffness: number;
  damping: number;
  mass: number;
}

export const DEFAULT_SPRING: SpringSpec = { stiffness: 170, damping: 16, mass: 1 };

export interface PieceMotion {
  preset: PieceMotionPreset;
  durationMs: number;
  delayMs: number;
  loop?: boolean;
  /** Spring physics, used by the `spring` preset. */
  spring?: SpringSpec;
}

export const PIECE_MOTION_PRESETS: { id: PieceMotionPreset; label: string }[] = [
  { id: 'fade-up', label: 'Fade up' },
  { id: 'fade-in', label: 'Fade in' },
  { id: 'scale-in', label: 'Scale in' },
  { id: 'slide-left', label: 'Slide left' },
  { id: 'pop', label: 'Pop' },
  { id: 'spring', label: 'Spring' },
];

/**
 * Samples a damped spring from 0 to 1 at even times, for a CSS `linear()`
 * curve. Same equation as motion-dom's spring (MIT): m·x'' = −k·(x−1) − c·x',
 * starting at rest. Integration is 1/600 s, so a fast spring cannot fold.
 */
export function springSamples(spec: SpringSpec = DEFAULT_SPRING, count = 20): number[] {
  const stiffness = Math.max(1, Math.min(1000, Number(spec.stiffness) || DEFAULT_SPRING.stiffness));
  const damping = Math.max(2, Math.min(200, Number(spec.damping) || DEFAULT_SPRING.damping));
  const mass = Math.max(0.1, Math.min(10, Number(spec.mass) || 1));
  const dt = 1 / 600;
  let x = 0;
  let v = 0;
  const trace: number[] = [0];
  let settle = 0;
  let still = 0;
  for (let i = 0; i < 600 * 8; i++) {
    const a = (-stiffness * (x - 1) - damping * v) / mass;
    v += a * dt;
    x += v * dt;
    trace.push(x);
    if (Math.abs(1 - x) < 0.002 && Math.abs(v) < 0.002) {
      still += dt;
      if (still > 0.05) {
        settle = (i + 1) * dt;
        break;
      }
    } else {
      still = 0;
    }
  }
  if (!settle) settle = 8;
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = (i / (count - 1)) * settle;
    out.push(i === count - 1 ? 1 : trace[Math.min(trace.length - 1, Math.round(t / dt))]);
  }
  return out;
}

/** A CSS `linear()` easing for a spring, ready for WAAPI and the export. */
export function springCssEasing(spec: SpringSpec = DEFAULT_SPRING, count = 20): string {
  const points = springSamples(spec, count).map((v) => Math.round(v * 10000) / 10000);
  return `linear(${points.join(', ')})`;
}

export function pieceMotionKeyframes(m: PieceMotion): Keyframe[] {
  const see = { opacity: 1, transform: 'none' };
  switch (m.preset) {
    case 'fade-in':
      return [{ opacity: 0 }, see];
    case 'scale-in':
      return [{ opacity: 0, transform: 'scale(0.92)' }, see];
    case 'slide-left':
      return [{ opacity: 0, transform: 'translateX(18px)' }, see];
    case 'pop':
      return [
        { opacity: 0, transform: 'scale(0.8)' },
        { opacity: 1, transform: 'scale(1.06)', offset: 0.62 },
        { opacity: 1, transform: 'scale(1)' },
      ];
    case 'spring':
      return [{ opacity: 0, transform: 'scale(0.9)' }, see];
    case 'fade-up':
    default:
      return [{ opacity: 0, transform: 'translateY(14px)' }, see];
  }
}

export function motionEasing(m: PieceMotion): string {
  if (m.preset === 'spring') return springCssEasing(m.spring || DEFAULT_SPRING);
  return m.preset === 'pop' ? 'cubic-bezier(0.22, 1.4, 0.36, 1)' : 'cubic-bezier(0.22, 0.61, 0.36, 1)';
}

/** CSS for one piece's motion, with a reduced-motion stop. */
function motionRule(pid: string, m: PieceMotion): { keyframes: string; rule: string } {
  const name = `ml-${pid}-in`;
  const stops = pieceMotionKeyframes(m)
    .map((k, i) => {
      const parts: string[] = [];
      if (k.opacity !== undefined) parts.push(`opacity: ${k.opacity};`);
      if (k.transform) parts.push(`transform: ${k.transform};`);
      const sel = i === 0 ? 'from' : i === pieceMotionKeyframes(m).length - 1 ? 'to' : `${Math.round((k.offset ?? i / 2) * 100)}%`;
      return `  ${sel} { ${parts.join(' ')} }`;
    })
    .join('\n');
  const dur = Math.max(80, Math.min(4000, Math.round(m.durationMs) || 600));
  const delay = Math.max(0, Math.min(4000, Math.round(m.delayMs) || 0));
  const iter = m.loop ? 'infinite' : '1';
  return {
    keyframes: `@keyframes ${name} {\n${stops}\n}`,
    rule: `.ml-${pid} { animation: ${name} ${dur}ms ${motionEasing(m)} ${delay}ms ${iter} both; }`,
  };
}

/* ---------------------------------------------------------------- record CSS */


/** A shorthand edit owns its longhands in the captured style. */
function ownedProps(css: Record<string, string>): string[] {
  const out = new Set(Object.keys(css));
  if (css['border-width']) ['top', 'right', 'bottom', 'left'].forEach((s) => out.add(`border-${s}-width`));
  if (css['border-color']) ['top', 'right', 'bottom', 'left'].forEach((s) => out.add(`border-${s}-color`));
  if (css['border-radius']) ['top-left', 'top-right', 'bottom-right', 'bottom-left'].forEach((s) => out.add(`border-${s}-radius`));
  return [...out];
}

function varName(pid: string, prop: string): string {
  return `--ml-${pid}-${prop.toLowerCase().replace(/[^a-z0-9-]+/g, '-')}`;
}

function rem(px: number): string {
  return `${Math.round((px / 16) * 10000) / 10000}rem`;
}

/** One declaration value, in the units the export contract asks for. */
function recordValue(prop: string, value: string, baseFontPx: number): string {
  const px = /^(-?[\d.]+)px$/.exec(value.trim());
  if (!px) return value;
  const n = Number.parseFloat(px[1]);
  if (!Number.isFinite(n)) return value;
  if (prop === 'font-size') return rem(n);
  if (prop === 'letter-spacing' && baseFontPx > 0) {
    return `${Math.round((n / baseFontPx) * 10000) / 10000}em`;
  }
  return value;
}

function frameValues(node: SceneNode): { background?: string; borderWidth?: number; borderColor?: string } {
  const f = node.labFrame || {};
  return {
    background: f.background || undefined,
    borderWidth: f.borderWidth && f.borderWidth > 0 ? Math.min(8, f.borderWidth) : undefined,
    borderColor: f.borderWidth ? f.borderColor || '#18181b' : undefined,
  };
}

/** The block's own variables: tokens, frame and every edited piece. */
function recordVariables(node: SceneNode, pieces?: BlockAtom[]): string {
  const style = node.labStyle || {};
  const frame = frameValues(node);
  const decls: string[] = [];
  if (style.bg) decls.push(`--ml-bg: ${style.bg};`);
  if (style.ink) decls.push(`--ml-fg: ${style.ink};`);
  if (style.accent) decls.push(`--ml-accent: ${style.accent};`);
  if (style.radius !== undefined) decls.push(`--ml-radius: ${style.radius}px;`);
  if (style.font) decls.push(`--ml-font: ${style.font};`);
  if (frame.background) decls.push(`--ml-frame-bg: ${frame.background};`);
  if (frame.borderWidth) {
    decls.push(`--ml-frame-border-width: ${frame.borderWidth}px;`);
    decls.push(`--ml-frame-border-color: ${frame.borderColor};`);
  }
  const edits = (node as { atomEdits?: AtomEdits }).atomEdits || {};
  for (const [pid, e] of Object.entries(edits)) {
    if (!e.css) continue;
    const base = Number.parseFloat(e.css['font-size'] || '') || pieces?.find((p) => p.id === pid)?.fontSize || 16;
    for (const [prop, value] of Object.entries(e.css)) {
      decls.push(`${varName(pid, prop)}: ${recordValue(prop, value, base)};`);
    }
  }
  return decls.length ? `.ml-block {\n  ${decls.join('\n  ')}\n}` : '';
}

/** `.ml-<pid>` rules that read their variables, plus motion keyframes. */
function pieceRules(node: SceneNode): string {
  const edits = (node as { atomEdits?: AtomEdits }).atomEdits || {};
  const rules: string[] = [];
  for (const [pid, e] of Object.entries(edits)) {
    if (e.css && Object.keys(e.css).length) {
      const decls = Object.keys(e.css).map((prop) => `${prop}: var(${varName(pid, prop)});`);
      rules.push(`.ml-${pid} { ${decls.join(' ')} }`);
    }
    if (e.motion) {
      const m = motionRule(pid, e.motion);
      rules.push(m.keyframes, m.rule);
    }
  }
  return rules.join('\n\n');
}

function frameRule(node: SceneNode): string {
  const frame = frameValues(node);
  if (!frame.background && !frame.borderWidth) return '';
  const decls: string[] = [];
  if (frame.background) decls.push('background-color: var(--ml-frame-bg);');
  if (frame.borderWidth) {
    decls.push('border-style: solid;');
    decls.push('border-width: var(--ml-frame-border-width);');
    decls.push('border-color: var(--ml-frame-border-color);');
  }
  return `.ml-block { ${decls.join(' ')} }`;
}

/** The CSS file: reset, wrapper, tokens, record rules and motion. The inline
 *  CSS in the HTML file is this same text. */
export function buildBlockCss(node: SceneNode, pieces?: BlockAtom[]): string {
  const hasMotion = Object.values((node as { atomEdits?: AtomEdits }).atomEdits || {}).some((e) => e.motion);
  const body = [
    '/* Motion Lab block export. Open index.html; block.css is the same CSS. */',
    'html, body { margin: 0; padding: 0; }',
    'body { display: flex; align-items: flex-start; padding: 0; background: transparent; box-sizing: border-box; min-height: 100vh; }',
    `.ml-block { position: relative; inset: auto; width: min(100%, ${Math.max(1, Math.round(node.width))}px); height: auto; contain: layout paint style; box-sizing: border-box; }`,
    recordVariables(node, pieces),
    frameRule(node),
    pieceRules(node),
    hasMotion ? '@media (prefers-reduced-motion: reduce) {\n  .ml-block, .ml-block * { animation: none; transition: none; }\n}' : '',
  ].filter(Boolean).join('\n\n');
  return `${body}\n`;
}

/* ------------------------------------------------------------------ markup */

/** Copies the block's live DOM into markup that carries its own layout.
 *  Values the record owns are left out of the inline style, so the exported
 *  `.ml-<pid>` rule (not the snapshot) decides them. */
export function captureBlockMarkup(
  root: HTMLElement,
  node: SceneNode,
  pieces?: BlockAtom[],
): { markup: string; pieces: string[]; ids: string[] } {
  const clone = root.cloneNode(true) as HTMLElement;
  const live = [root, ...Array.from(root.querySelectorAll<HTMLElement>('*'))];
  const copies = [clone, ...Array.from(clone.querySelectorAll<HTMLElement>('*'))];
  const tagged: string[] = [];
  const edits = (node as { atomEdits?: AtomEdits }).atomEdits || {};
  const frame = frameValues(node);
  /* The canvas places the card; an exported block sits in normal flow. */
  const rootSkip = new Set<string>(['width', 'height', 'position', 'top', 'right', 'bottom', 'left']);
  if (frame.background) rootSkip.add('background-color');
  if (frame.borderWidth) {
    rootSkip.add('border-style');
    ['top', 'right', 'bottom', 'left'].forEach((s) => {
      rootSkip.add(`border-${s}-width`);
      rootSkip.add(`border-${s}-style`);
      rootSkip.add(`border-${s}-color`);
    });
  }
  live.forEach((el, i) => {
    const copy = copies[i];
    if (!copy) return;
    copy.removeAttribute('id');
    copy.removeAttribute('data-ink-atom');
    if (copy.classList.length) copy.removeAttribute('class');
    const piece = el.getAttribute('data-ink-atom');
    const skip = i === 0 ? rootSkip : new Set<string>();
    if (piece && edits[piece]?.css) ownedProps(edits[piece].css!).forEach((p) => skip.add(p));
    /* A piece with motion owns its opacity and transform: the animation sets
       them. Capturing a mid-animation frame would bake it into the file, so a
       reduced-motion reader could get an invisible piece. */
    if (piece && edits[piece]?.motion) {
      skip.add('opacity');
      skip.add('transform');
    }
    copy.setAttribute('style', computedDecls(getComputedStyle(el), skip));
    if (piece && i > 0) {
      copy.setAttribute('class', `ml-${piece}`);
      tagged.push(piece);
    } else if (i === 0) {
      copy.setAttribute('class', 'ml-block');
      copy.setAttribute('data-export', '1');
      copy.setAttribute('data-block', node.id);
    }
  });
  /* Removed after the walk, so the live/clone index pairs stay in step. */
  clone.querySelectorAll('script, style, noscript').forEach((el) => el.remove());
  const unique = [...new Set(tagged)];
  return { markup: clone.outerHTML, pieces: unique, ids: pieces?.map((p) => p.id) || [] };
}

function computedDecls(cs: CSSStyleDeclaration, skip: Set<string>): string {
  const out: string[] = [];
  for (const prop of PROPS) {
    if (skip.has(prop)) continue;
    const value = cs.getPropertyValue(prop);
    if (!value) continue;
    if (SKIP[prop]?.includes(value)) continue;
    out.push(`${prop}: ${value}`);
  }
  return out.join('; ');
}

/* ----------------------------------------------------------------- manifest */

function manifest(node: SceneNode, pieces: BlockAtom[] | undefined, assets: string[] = [], base = exportFileBase(node.name)): string {
  const edits = (node as { atomEdits?: AtomEdits }).atomEdits || {};
  const style = node.labStyle || {};
  const title = node.name || 'Motion Lab block';
  return JSON.stringify(
    {
      /* shadcn registry-item fields, so the folder can be installed or listed
         by a registry reader. The Motion Lab fields follow and stay additive. */
      $schema: 'https://ui.shadcn.com/schema/registry-item.json',
      name: base,
      type: 'registry:block',
      title,
      description: `Motion Lab block export with CSS variables and motion: ${title}.`,
      dependencies: [],
      registryDependencies: [],
      files: [
        { path: 'index.html', type: 'registry:file', target: 'index.html' },
        { path: 'block.css', type: 'registry:file', target: 'block.css' },
        { path: 'frame.html', type: 'registry:file', target: 'frame.html' },
        { path: 'motionlab.block.json', type: 'registry:file', target: 'motionlab.block.json' },
        ...assets.map((asset) => ({ path: asset, type: 'registry:file', target: asset })),
      ],
      categories: ['block', 'motion', 'css'],
      meta: { format: 'motionlab.block', exportVersion: 1 },
      format: 'motionlab.block',
      exportVersion: 1,
      exportedAt: new Date().toISOString(),
      source: { nodeId: node.id, name: title, item: (node as { labItem?: string }).labItem || '' },
      tokens: {
        bg: style.bg || '',
        fg: style.ink || '',
        accent: style.accent || '',
        radius: style.radius,
        font: style.font,
      },
      frame: frameValues(node),
      pieces: Object.entries(edits).map(([id, e]) => ({
        id,
        text: e.text,
        icon: e.icon,
        src: e.src,
        css: e.css,
        motion: e.motion,
        known: pieces?.some((p) => p.id === id) ?? false,
      })),
    },
    null,
    2,
  );
}

/* --------------------------------------------------------------------- html */

/** The HTML file: self-contained CSS, the wrapper and the block markup. */
export function buildBlockHtml(node: SceneNode, markup: string, css: string): string {
  const title = (node.name || 'Motion Lab block').replace(/[<>&]/g, '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
${css}</style>
</head>
<body>
${markup}
</body>
</html>
`;
}

/** A safe stem for file names. */
export function exportFileBase(name: string): string {
  const base = (name || 'block')
    .toLowerCase()
    .replace(/[^a-z0-9\-. ]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 48);
  return `ml-${base || 'block'}`;
}

/** Builds both single files from a live card and its record. */
export function buildBlockFiles(
  node: SceneNode,
  root: HTMLElement,
  pieces?: BlockAtom[],
): { html: string; css: string; base: string; markup: string } {
  const css = buildBlockCss(node, pieces);
  const { markup } = captureBlockMarkup(root, node, pieces);
  return { html: buildBlockHtml(node, markup, css), css, base: exportFileBase(node.name), markup };
}

/* ---------------------------------------------------------------------- zip */

function crc32(data: Uint8Array): number {
  let c = ~0;
  for (let i = 0; i < data.length; i++) {
    c ^= data[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

/** Store-only zip (no compression). Assets are already compressed images. */
function toArrayBuffer(u: Uint8Array): ArrayBuffer {
  const ab = new ArrayBuffer(u.byteLength);
  new Uint8Array(ab).set(u);
  return ab;
}

function makeZip(files: { name: string; data: Uint8Array }[]): Blob {
  const enc = new TextEncoder();
  const chunks: BlobPart[] = [];
  const central: Uint8Array[] = [];
  const time = 0;
  const date = ((2026 - 1980) << 9) | (1 << 5) | 1;
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const bytes = new Uint8Array(f.data.byteLength);
    bytes.set(f.data);
    const size = bytes.length;
    const lh = new Uint8Array(30 + name.length);
    const dv = new DataView(lh.buffer);
    dv.setUint32(0, 0x04034b50, true);
    dv.setUint16(4, 20, true);
    dv.setUint16(6, 0x0800, true);
    dv.setUint16(8, 0, true);
    dv.setUint16(10, time, true);
    dv.setUint16(12, date, true);
    dv.setUint32(14, crc, true);
    dv.setUint32(18, size, true);
    dv.setUint32(22, size, true);
    dv.setUint16(26, name.length, true);
    dv.setUint16(28, 0, true);
    lh.set(name, 30);
    chunks.push(toArrayBuffer(lh), toArrayBuffer(bytes));
    const ch = new Uint8Array(46 + name.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, time, true);
    cv.setUint16(14, date, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    ch.set(name, 46);
    central.push(ch);
    offset += lh.length + size;
  }
  const cdSize = central.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  return new Blob([...chunks, ...central.map((c) => toArrayBuffer(c)), toArrayBuffer(end)], { type: 'application/zip' });
}

/** Best effort: put remote images into assets/ and point the markup at them. */
async function localiseImages(markup: string): Promise<{ markup: string; assets: { name: string; data: Uint8Array }[] }> {
  const doc = new DOMParser().parseFromString(`<body>${markup}</body>`, 'text/html');
  const imgs = Array.from(doc.querySelectorAll('img')).filter((img) => /^https?:\/\//i.test(img.getAttribute('src') || ''));
  const assets: { name: string; data: Uint8Array }[] = [];
  let n = 0;
  for (const img of imgs.slice(0, 12)) {
    const src = img.getAttribute('src') as string;
    try {
      const res = await fetch(src, { mode: 'cors' });
      if (!res.ok) continue;
      const buf = new Uint8Array(await res.arrayBuffer());
      const type = res.headers.get('content-type') || '';
      const ext = /png/.test(type) ? 'png' : /svg/.test(type) ? 'svg' : /webp/.test(type) ? 'webp' : /gif/.test(type) ? 'gif' : 'jpg';
      n += 1;
      const name = `assets/ml-img-${n}.${ext}`;
      assets.push({ name, data: buf });
      img.setAttribute('src', name);
    } catch {
      /* keep the remote URL */
    }
  }
  return { markup: doc.body.innerHTML, assets };
}

/* -------------------------------------------------------------- frame page */

/**
 * Measures the block at its full recorded width, inside the same page CSS as
 * index.html. The frame iframe gets this exact box, so the block is not
 * squeezed by page padding and not cut at the bottom.
 */
async function measureBlockFrame(
  node: SceneNode,
  css: string,
  markup: string,
): Promise<{ width: number; height: number }> {
  const w = Math.max(1, Math.round(node.width));
  const viewportW = w;
  let height = Math.max(1, Math.round(node.height));
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style><style>html, body { min-height: 0; }</style></head><body>${markup}</body></html>`;
  const frame = document.createElement('iframe');
  frame.setAttribute('tabindex', '-1');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${viewportW}px;height:300px;border:0;visibility:hidden`;
  document.body.appendChild(frame);
  try {
    await new Promise<void>((resolve) => {
      frame.onload = () => resolve();
      frame.srcdoc = html;
    });
    const doc = frame.contentDocument;
    const block = doc?.querySelector('.ml-block');
    const blockH = block?.getBoundingClientRect().height ?? 0;
    /* First choice is the block's own box. The document scroll height is only
       a fallback: it can equal the measuring iframe's viewport and would add
       empty space. */
    const next = blockH > 8 ? Math.ceil(blockH) : Math.ceil(doc?.documentElement?.scrollHeight || height);
    if (next > 8) height = next;
  } finally {
    frame.remove();
  }
  return { width: viewportW, height };
}

/**
 * A GrapesJS-style frame: the block document is the iframe's own document,
 * sized to the recorded artboard, and the frame page only draws the chrome.
 * The page scrolls when the screen is narrower than the block; it never cuts
 * the frame at either side.
 */
export function buildFrameHtml(node: SceneNode, measured?: { width: number; height: number }): string {
  const w = Math.max(1, Math.round(node.width));
  const frameW = measured?.width ?? w;
  const frameH = measured?.height ?? Math.max(1, Math.round(node.height));
  const blockH = frameH;
  const title = (node.name || 'Motion Lab block').replace(/[<>&"]/g, '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} — frame</title>
<style>
  html, body { margin: 0; padding: 0; }
  body { min-height: 100vh; padding: 12px; box-sizing: border-box; overflow: auto; background: #e7e5e4; font-family: ui-sans-serif, system-ui, sans-serif; }
  figure { margin: 0 auto; width: max-content; max-width: none; padding-bottom: 4px; }
  .ml-frame { background: #fff; border: 1px solid #d6d3d1; box-shadow: 0 20px 50px -24px rgba(0, 0, 0, 0.4); }
  .ml-frame iframe { display: block; border: 0; background: transparent; }
  .ml-frame figcaption { margin-top: 8px; font-size: 12px; color: #57534e; font-variant-numeric: tabular-nums; }
</style>
</head>
<body>
<figure class="ml-frame" data-ml-frame data-width="${w}" data-height="${blockH}" data-frame-width="${frameW}" data-frame-height="${frameH}">
  <iframe src="index.html" width="${frameW}" height="${frameH}" scrolling="no" title="${title}"></iframe>
  <figcaption>${w} × ${blockH} · ${title}</figcaption>
</figure>
</body>
</html>
`;
}

/* ----------------------------------------------------------------- download */

function saveFile(file: string, data: Blob, type: string): string {
  const url = URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = url;
  a.download = file;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  void type;
  return file;
}

/* One file per tap: a browser drops the second download from one gesture. */
export function downloadBlockHtml(node: SceneNode, root: HTMLElement, pieces?: BlockAtom[]): string {
  const { html, base } = buildBlockFiles(node, root, pieces);
  return saveFile(`${base}.html`, new Blob([html], { type: 'text/html' }), 'text/html');
}

export function downloadBlockCss(node: SceneNode, pieces?: BlockAtom[]): string {
  return saveFile(`${exportFileBase(node.name)}.css`, new Blob([buildBlockCss(node, pieces)], { type: 'text/css' }), 'text/css');
}

/** The folder as bytes, so the UI, the self-test and the zip share one path. */
export async function buildBlockBundle(
  node: SceneNode,
  root: HTMLElement,
  pieces?: BlockAtom[],
): Promise<{ base: string; files: { name: string; data: Uint8Array }[]; html: string; css: string }> {
  const base = exportFileBase(node.name);
  const css = buildBlockCss(node, pieces);
  const captured = captureBlockMarkup(root, node, pieces);
  const local = await localiseImages(captured.markup);
  const html = buildBlockHtml(node, local.markup, css);
  const frameSize = await measureBlockFrame(node, css, local.markup);
  const enc = new TextEncoder();
  const files = [
    { name: 'index.html', data: enc.encode(html) },
    { name: 'block.css', data: enc.encode(css) },
    { name: 'frame.html', data: enc.encode(buildFrameHtml(node, frameSize)) },
    { name: 'motionlab.block.json', data: enc.encode(manifest(node, pieces, local.assets.map((a) => a.name), base)) },
    ...local.assets,
  ];
  return { base, files, html, css };
}

/** The folder export: index.html, block.css, frame.html, manifest, assets. */
export async function downloadBlockZip(node: SceneNode, root: HTMLElement, pieces?: BlockAtom[]): Promise<string> {
  const bundle = await buildBlockBundle(node, root, pieces);
  return saveFile(`${bundle.base}.zip`, makeZip(bundle.files), 'application/zip');
}

/**
 * A PNG still of the block, drawn from the same HTML and CSS as the export.
 * The SVG image route needs no dependency; a remote image that refuses CORS
 * makes the canvas unclean, and that error is reported, not hidden.
 */
export async function renderBlockPng(node: SceneNode, root: HTMLElement, pieces?: BlockAtom[], scale = 2): Promise<Blob> {
  const { markup, css } = buildBlockFiles(node, root, pieces);
  const w = Math.max(1, Math.round(node.width));
  /* Raster-only rules: the still sits at the block's rest state, and the
     browser's scrollbars must not eat layout space inside the SVG image. */
  const pngCss = `${css}
html, body { margin: 0; padding: 0; background: transparent; min-height: 0; display: block; }
* { scrollbar-width: none; }
*::-webkit-scrollbar { width: 0; height: 0; display: none; }
#ml-png-root { width: ${w}px; }
#ml-png-root .ml-block { width: ${w}px; }
#ml-png-root .ml-block, #ml-png-root .ml-block * { animation: none; transition: none; }
`;
  const pngHtml = `<!doctype html><html><head><meta charset="utf-8"><style>${pngCss}</style></head><body><div id="ml-png-root">${markup}</div></body></html>`;
  /* Measure at the recorded width: the live card sits at the canvas zoom, so
     its rect is smaller than the block the export writes. */
  let h = Math.max(1, Math.round(node.height));
  const frame = document.createElement('iframe');
  frame.setAttribute('tabindex', '-1');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:420px;height:600px;border:0;visibility:hidden';
  document.body.appendChild(frame);
  try {
    await new Promise<void>((resolve) => {
      frame.onload = () => resolve();
      frame.srcdoc = pngHtml;
    });
    const block = frame.contentDocument?.querySelector('.ml-block');
    const measured = block ? block.getBoundingClientRect().height : 0;
    if (measured > 8) h = Math.ceil(measured);
  } finally {
    frame.remove();
  }
  const host = document.createElement('div');
  host.setAttribute('id', 'ml-png-root');
  host.setAttribute('style', `width:${w}px;height:${h}px;overflow:hidden;background:transparent`);
  const style = document.createElement('style');
  style.textContent = pngCss;
  host.appendChild(style);
  const body = document.createElement('div');
  body.innerHTML = markup;
  host.appendChild(body);
  const xml = new XMLSerializer().serializeToString(host);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject width="100%" height="100%">${xml}</foreignObject></svg>`;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  try {
    await document.fonts?.ready;
  } catch {
    /* the system stack still draws */
  }
  const img = new Image();
  img.decoding = 'async';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('The browser could not draw the block image.'));
    img.src = url;
  });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser has no canvas, so the PNG cannot be made.');
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('The PNG was blocked. A remote image without CORS can cause this.');
  return blob;
}

/** One PNG file of the block at its recorded size, 2× for a sharp still. */
export async function downloadBlockPng(node: SceneNode, root: HTMLElement, pieces?: BlockAtom[]): Promise<string> {
  const blob = await renderBlockPng(node, root, pieces);
  return saveFile(`${exportFileBase(node.name)}.png`, blob, 'image/png');
}

/** The CSS as text, for the Copy CSS button. */
export function blockCssText(node: SceneNode, pieces?: BlockAtom[]): string {
  return buildBlockCss(node, pieces);
}

/** The live card element for a block node, as the layer rendered it. The
 *  mount holds the sized wrapper, and the card is inside that wrapper. */
export function blockCardElement(nodeId: string): HTMLElement | null {
  const mount = document.querySelector<HTMLElement>(`[data-lab-node="${nodeId}"]`);
  if (!mount) return null;
  const card = mount.querySelector<HTMLElement>('[data-brand]');
  if (card) return card;
  return (mount.firstElementChild?.firstElementChild as HTMLElement | null) || null;
}

/* Kept for callers that only want the old scoped rule text (self-test). */
export function pieceRulesCss(edits: AtomEdits | undefined, scope: string): string {
  return editsToCssRules(edits, scope);
}
