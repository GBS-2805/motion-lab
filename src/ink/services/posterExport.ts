/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { saveBlob } from '../../lib/saveBlob';
import type { Artboard } from '../types';
import { uploadPoster } from './boardCloud';
import { deviceFrameFor, deviceMargins } from './deviceFrames';

const POSTER_W = 1080;
const POSTER_H = 1350;
const SVG_NS = 'http://www.w3.org/2000/svg';

function slug(s: string): string {
  return (s || 'poster').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'poster';
}

/** Export box: the artboard screen, plus the device frame margins when one is set. */
function exportBox(ab: Artboard): { x: number; y: number; width: number; height: number } {
  const frame = deviceFrameFor(ab.device);
  if (!frame) return { x: ab.x, y: ab.y, width: ab.width, height: ab.height };
  const m = deviceMargins(frame);
  return {
    x: ab.x - m.left,
    y: ab.y - m.top,
    width: ab.width + m.left + m.right,
    height: ab.height + m.top + m.bottom,
  };
}

/** Copy the live device chrome into an export clone, above the scene nodes. */
function appendDeviceFrame(clone: SVGSVGElement, ab: Artboard): void {
  if (!deviceFrameFor(ab.device)) return;
  const overlay = document.querySelector('svg[data-device-overlay-svg]');
  if (!overlay) return;
  const group = Array.from(overlay.querySelectorAll('g[data-device-overlay]')).find(
    (g) => g.getAttribute('data-device-overlay') === ab.id
  );
  if (!group) return;
  const copy = group.cloneNode(true) as SVGGElement;
  copy.removeAttribute('data-device-overlay');
  copy.removeAttribute('data-device');
  copy.setAttribute('opacity', '1');
  (clone.querySelector('#camera-g') ?? clone).appendChild(copy);
}

/* The five faces the bundle carries. Keep this list in step with the
   @font-face rules in src/styles.css. */
const LOCAL_FONTS: Array<{ family: string; file: string }> = [
  { family: 'DM Sans', file: 'dm-sans.ttf' },
  { family: 'Fraunces', file: 'fraunces.ttf' },
  { family: 'JetBrains Mono', file: 'jetbrains-mono.ttf' },
  { family: 'Oswald', file: 'oswald.ttf' },
  { family: 'Plus Jakarta Sans', file: 'plus-jakarta-sans.ttf' },
];

/**
 * Inlines the bundled faces as data URIs, so the serialized SVG rasterizes
 * with the real typefaces (an <img>-loaded SVG cannot fetch external files).
 * Best effort: a missing face falls back; the poster still renders.
 */
async function inlineFontCss(): Promise<string> {
  const faces = await Promise.all(
    LOCAL_FONTS.map(async ({ family, file }) => {
      try {
        const res = await fetch(`/fonts/${file}`);
        if (!res.ok) return '';
        const buf = new Uint8Array(await res.arrayBuffer());
        let bin = '';
        const chunk = 0x8000;
        for (let i = 0; i < buf.length; i += chunk) {
          bin += String.fromCharCode(...buf.subarray(i, i + chunk));
        }
        return `@font-face{font-family:'${family}';src:url(data:font/ttf;base64,${btoa(bin)}) format('truetype');font-weight:400;font-style:normal;}`;
      } catch {
        return '';
      }
    })
  );
  return faces.filter(Boolean).join('\n');
}

interface FoText {
  nodeTransform: string;
  x: number;
  y: number;
  w: number;
  text: string;
  color: string;
  opacity: number;
  font: string;
  lineHeight: number;
}

/**
 * Card subtitles render inside <foreignObject>, which taints any canvas the
 * SVG is drawn onto. Capture their live text runs (font, color, box, and the
 * owning node's current transform, motion included) so they can be redrawn
 * natively on the export canvas instead.
 */
function collectForeignTexts(liveSvg: SVGSVGElement): FoText[] {
  const out: FoText[] = [];
  liveSvg.querySelectorAll('foreignObject').forEach((fo) => {
    const div = fo.querySelector('div');
    if (!div || !div.textContent) return;
    const nodeG = fo.closest('g[id]');
    if (!nodeG) return;
    const cs = getComputedStyle(div);
    const size = parseFloat(cs.fontSize) || 11.5;
    const weight = cs.fontWeight || '400';
    const style = cs.fontStyle && cs.fontStyle !== 'normal' ? `${cs.fontStyle} ` : '';
    const lh = parseFloat(cs.lineHeight) || size * 1.35;
    out.push({
      nodeTransform: nodeG.getAttribute('transform') || '',
      x: parseFloat(fo.getAttribute('x') || '0'),
      y: parseFloat(fo.getAttribute('y') || '0'),
      w: parseFloat(fo.getAttribute('width') || '0'),
      text: div.textContent,
      color: cs.color,
      opacity: parseFloat(cs.opacity) || 1,
      font: `${style}${weight} ${size}px ${cs.fontFamily}`,
      lineHeight: lh,
    });
  });
  return out;
}

function parseNodeTransform(t: string): number[] | null {
  const m = t.match(
    /translate\(([-\d.eE+]+)[,\s]+([-\d.eE+]+)\)\s*rotate\(([-\d.eE+]+)\)\s*scale\(([-\d.eE+]+)(?:[,\s]+([-\d.eE+]+))?\)\s*translate\(([-\d.eE+]+)[,\s]+([-\d.eE+]+)\)/
  );
  if (!m) return null;
  const sy = m[5] ? parseFloat(m[5]) : parseFloat(m[4]);
  return [parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]), parseFloat(m[4]), sy, parseFloat(m[6]), parseFloat(m[7])];
}

/**
 * Renders the current board framed on a fixed 1080x1350 poster (the ADD brief
 * size, 4:5 like the school wall pins): clones the live board SVG, drops the
 * camera transform and editor chrome, maps the artboard rect onto the poster
 * with a centered fit, redraws card subtitles natively, inlines the loaded
 * webfonts and downloads the PNG.
 */
/**
 * Renders the current board onto the fixed 1080x1350 poster canvas (the
 * ADD brief size, 4:5 like the school wall pins): clones the live board
 * SVG, drops the camera transform and editor chrome, maps the artboard
 * rect onto the poster with a centered fit, redraws card subtitles
 * natively, inlines the loaded webfonts, and returns the PNG blob.
 * Shared by exportPoster (download) and exportPosterBlob (Web Share).
 */
export async function renderPosterBlob(artboard: Artboard): Promise<Blob> {
  const ab = artboard;
  const svg = document.querySelector('svg#board-svg') as SVGSVGElement | null;
  if (!svg) throw new Error('board svg not found');
  const foTexts = collectForeignTexts(svg);

  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const box = exportBox(ab);
  clone.setAttribute('width', String(POSTER_W));
  clone.setAttribute('height', String(POSTER_H));
  clone.setAttribute('viewBox', `${box.x} ${box.y} ${box.width} ${box.height}`);
  clone.removeAttribute('class');
  clone.removeAttribute('style');

  const cam = clone.querySelector('#camera-g');
  if (cam) cam.removeAttribute('transform');
  clone.querySelector('#board-grid')?.remove();
  const frame = clone.querySelector('#artboard-frame');
  if (frame) frame.setAttribute('stroke', 'none');
  appendDeviceFrame(clone, ab);
  clone.querySelectorAll('foreignObject').forEach((fo) => fo.remove());

  if (ab.background && ab.background !== 'transparent') {
    const bg = document.createElementNS(SVG_NS, 'rect');
    bg.setAttribute('x', String(ab.x));
    bg.setAttribute('y', String(ab.y));
    bg.setAttribute('width', String(ab.width));
    bg.setAttribute('height', String(ab.height));
    bg.setAttribute('fill', ab.background);
    clone.insertBefore(bg, clone.firstChild);
  }

  const style = document.createElementNS(SVG_NS, 'style');
  style.textContent = await inlineFontCss();
  clone.insertBefore(style, clone.firstChild);

  const loadSvg = async (xmlText: string): Promise<{ img: HTMLImageElement; url: string }> => {
    const blob = new Blob([xmlText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('poster raster failed'));
        img.src = url;
      });
      return { img, url };
    } catch (e) {
      URL.revokeObjectURL(url);
      throw e;
    }
  };

  let loaded: { img: HTMLImageElement; url: string };
  try {
    loaded = await loadSvg(new XMLSerializer().serializeToString(clone));
  } catch {
    // Font inlining is never fatal: retry without the injected css.
    style.remove();
    loaded = await loadSvg(new XMLSerializer().serializeToString(clone));
  }
  const { img, url: srcUrl } = loaded;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = POSTER_W;
    canvas.height = POSTER_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas 2d unavailable');
    // The SVG itself is transparent; the editor paints the canvas behind it.
    // Give the poster that same field so cream/dark content keeps its contrast.
    const dark = document.documentElement.classList.contains('dark');
    ctx.fillStyle = dark ? '#0D0D0F' : '#F7F7F8';
    ctx.fillRect(0, 0, POSTER_W, POSTER_H);
    ctx.drawImage(img, 0, 0, POSTER_W, POSTER_H);

    // Redraw the captured subtitle runs on top of the raster.
    const s = Math.min(POSTER_W / box.width, POSTER_H / box.height);
    const offX = (POSTER_W - box.width * s) / 2;
    const offY = (POSTER_H - box.height * s) / 2;
    const measure = document.createElement('canvas').getContext('2d');
    for (const t of foTexts) {
      const tr = parseNodeTransform(t.nodeTransform);
      if (!tr || !measure) continue;
      measure.font = t.font;
      const m = measure.measureText('Mg');
      const fa = m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent;
      const fd = m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent;
      const halfLead = Math.max(0, (t.lineHeight - (fa + fd)) / 2);
      const words = t.text.split(/\s+/);
      const lines: string[] = [];
      let line = '';
      for (const w of words) {
        const next = line ? `${line} ${w}` : w;
        if (!line || measure.measureText(next).width <= t.w) line = next;
        else {
          lines.push(line);
          line = w;
        }
      }
      if (line) lines.push(line);

      ctx.save();
      ctx.setTransform(s, 0, 0, s, offX - box.x * s, offY - box.y * s);
      ctx.translate(tr[0], tr[1]);
      ctx.rotate(tr[2]);
      ctx.scale(tr[3], tr[4]);
      ctx.translate(tr[5], tr[6]);
      ctx.fillStyle = t.color;
      ctx.globalAlpha = t.opacity;
      ctx.font = t.font;
      ctx.textBaseline = 'alphabetic';
      lines.forEach((ln, i) => {
        ctx.fillText(ln, t.x, t.y + halfLead + fa + i * t.lineHeight);
      });
      ctx.restore();
    }
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!png) throw new Error('png encode failed');
    return png;
  } finally {
    URL.revokeObjectURL(srcUrl);
  }
}

export async function exportPoster(opts: { artboard: Artboard }): Promise<void> {
  const png = await renderPosterBlob(opts.artboard);
  saveBlob(png, `${slug(opts.artboard.name)}-poster-1080x1350.png`);

  // v1.1 auto-pin: signed-in exports also upload the poster so the school
  // wall can pin it. Best effort; the download has already happened.
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error);
      r.readAsDataURL(png);
    });
    void uploadPoster(opts.artboard.name, dataUrl, POSTER_W, POSTER_H);
  } catch {
    /* keep the download; auto-pin is optional */
  }
}

/**
 * Poster PNG as a Blob for the phone header's share action (Web Share API
 * with files on Android). Same auto-pin behavior as the download path.
 */
export async function exportPosterBlob(artboard: Artboard): Promise<Blob> {
  const png = await renderPosterBlob(artboard);
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(r.error);
      r.readAsDataURL(png);
    });
    void uploadPoster(artboard.name, dataUrl, POSTER_W, POSTER_H);
  } catch {
    /* auto-pin is optional */
  }
  return png;
}


/**
 * True vector export: clones the live board SVG with the same cleanup the
 * poster path uses (camera transform dropped, grid and editor chrome removed,
 * artboard rect as the viewBox), converts card-subtitle foreignObjects into
 * native <text> runs, inlines the loaded webfonts and downloads the .svg.
 */
export async function exportSvg(artboard: Artboard): Promise<void> {
  const ab = artboard;
  const svg = document.querySelector('svg#board-svg') as SVGSVGElement | null;
  if (!svg) throw new Error('board svg not found');
  const foTexts = collectForeignTexts(svg);

  const clone = svg.cloneNode(true) as SVGSVGElement;
  const box = exportBox(ab);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(box.width));
  clone.setAttribute('height', String(box.height));
  clone.setAttribute('viewBox', `${box.x} ${box.y} ${box.width} ${box.height}`);
  clone.removeAttribute('class');
  clone.removeAttribute('style');

  const cam = clone.querySelector('#camera-g');
  if (cam) cam.removeAttribute('transform');
  clone.querySelector('#board-grid')?.remove();
  const frame = clone.querySelector('#artboard-frame');
  if (frame) frame.setAttribute('stroke', 'none');
  appendDeviceFrame(clone, ab);

  const measure = document.createElement('canvas').getContext('2d');
  Array.from(clone.querySelectorAll('foreignObject')).forEach((fo, i) => {
    const t = foTexts[i];
    if (!t || !measure) { fo.remove(); return; }
    measure.font = t.font;
    const m = measure.measureText('Mg');
    const fa = m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent;
    const fd = m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent;
    const halfLead = Math.max(0, (t.lineHeight - (fa + fd)) / 2);
    const words = t.text.split(/\s+/);
    const lines: string[] = [];
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (!line || measure.measureText(next).width <= t.w) line = next;
      else { lines.push(line); line = w; }
    }
    if (line) lines.push(line);

    const fm = t.font.match(/^(italic\s+)?(\d+)\s+([\d.]+)px\s+(.+)$/);
    const textEl = document.createElementNS(SVG_NS, 'text');
    textEl.setAttribute('x', String(t.x));
    textEl.setAttribute('y', String(t.y + halfLead + fa));
    textEl.setAttribute('fill', t.color);
    textEl.setAttribute('opacity', String(t.opacity));
    textEl.setAttribute('font-family', fm ? fm[4] : 'sans-serif');
    textEl.setAttribute('font-size', fm ? fm[3] : '11.5');
    textEl.setAttribute('font-weight', fm ? fm[2] : '400');
    textEl.setAttribute('font-style', fm && fm[1] ? fm[1].trim() : 'normal');
    lines.forEach((ln, idx) => {
      const tspan = document.createElementNS(SVG_NS, 'tspan');
      tspan.setAttribute('x', String(t.x));
      if (idx > 0) tspan.setAttribute('dy', String(t.lineHeight));
      tspan.textContent = ln;
      textEl.appendChild(tspan);
    });
    fo.replaceWith(textEl);
  });

  if (ab.background && ab.background !== 'transparent') {
    const bg = document.createElementNS(SVG_NS, 'rect');
    bg.setAttribute('x', String(ab.x));
    bg.setAttribute('y', String(ab.y));
    bg.setAttribute('width', String(ab.width));
    bg.setAttribute('height', String(ab.height));
    bg.setAttribute('fill', ab.background);
    clone.insertBefore(bg, clone.firstChild);
  }

  const style = document.createElementNS(SVG_NS, 'style');
  style.textContent = await inlineFontCss();
  clone.insertBefore(style, clone.firstChild);

  const out = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([out], { type: 'image/svg+xml;charset=utf-8' });
  saveBlob(blob, `${slug(ab.name)}-board.svg`);
}
