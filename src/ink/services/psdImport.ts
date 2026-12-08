/**
 * True PSD import: walk real Photoshop layers and land them as editable
 * scene nodes. Vector-mask (shape) layers become bezier path nodes, pixel
 * layers become image nodes, text layers become text nodes.
 * Returns null when the file carries no usable layers, so the caller can
 * fall back to the flattened composite image import.
 *
 * Coordinate notes (verified against ag-psd 34.2.3 round-trip):
 *  - Vector-mask knot points come out in absolute DOCUMENT pixels:
 *    [precedingX, precedingY, anchorX, anchorY, followingX, followingY].
 *  - SceneNode PathAnchor handles are absolute too, in the node's local
 *    space, so in/out carry the knot's preceding/following controls.
 *  - A cubic segment from knot A to knot B uses A.following and B.preceding,
 *    which is exactly the anchor out/in split the renderer already draws.
 */
import { flipNodeInk, isDarkTheme } from './inkOnDark';
import { uid } from './vectorMath';
import type { SceneNode, PathAnchor } from '../types';

type PsdColor = {
  r?: number; g?: number; b?: number; a?: number;
  grayscale?: number;
  hue?: number; saturation?: number; brightness?: number;
  c?: number; m?: number; y?: number; k?: number;
};

type PsdVectorContent = { type?: string; color?: PsdColor };

export interface PsdImportResult {
  nodes: SceneNode[];
  skipped: string[];
  docWidth: number;
  docHeight: number;
  scale: number;
}

const hex2 = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');

function colorToCss(c?: PsdColor | null): string | null {
  if (!c) return null;
  if (typeof c.r === 'number' && typeof c.g === 'number' && typeof c.b === 'number') {
    return `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}`;
  }
  if (typeof c.grayscale === 'number') {
    const v = hex2(c.grayscale <= 1 ? c.grayscale * 255 : c.grayscale);
    return `#${v}${v}${v}`;
  }
  return null;
}

function knotToAnchor(points: number[], linked: boolean, prefix: string): PathAnchor {
  const [px, py, ax, ay, fx, fy] = points;
  return {
    id: uid(prefix),
    x: ax,
    y: ay,
    inX: px,
    inY: py,
    outX: fx,
    outY: fy,
    mode: linked ? 'smooth' : 'corner',
  };
}

/** One scene path node per closed/open subpath. Boolean-op subpaths
 * (subtract/exclude/intersect) are skipped and reported: real boolean
 * compositing is out of scope for this pass. */
function subpathToNode(
  path: { open?: boolean; operation?: string; knots: { linked?: boolean; points: number[] }[] },
  opts: { name: string; fill: string; stroke: string; strokeWidth: number; opacity: number }
): { node?: SceneNode; skipped?: string } {
  if (!path.knots || path.knots.length < 2) return { skipped: `${opts.name}: subpath with fewer than 2 points` };
  if (path.operation && path.operation !== 'combine') {
    return { skipped: `${opts.name}: boolean ${path.operation} subpath skipped` };
  }
  const anchors = path.knots.map((k, i) => knotToAnchor(k.points, !!k.linked, `${opts.name}-a${i}`));
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const a of anchors) {
    minX = Math.min(minX, a.x, a.inX, a.outX);
    minY = Math.min(minY, a.y, a.inY, a.outY);
    maxX = Math.max(maxX, a.x, a.inX, a.outX);
    maxY = Math.max(maxY, a.y, a.inY, a.outY);
  }
  if (!Number.isFinite(minX)) return { skipped: `${opts.name}: empty subpath` };
  const x = Math.floor(minX);
  const y = Math.floor(minY);
  const w = Math.max(4, Math.ceil(maxX - minX));
  const h = Math.max(4, Math.ceil(maxY - minY));
  for (const a of anchors) {
    a.x -= x; a.y -= y; a.inX -= x; a.inY -= y; a.outX -= x; a.outY -= y;
  }
  const node: SceneNode = {
    id: uid('psd'),
    name: opts.name,
    type: 'path',
    x,
    y,
    width: w,
    height: h,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    fill: opts.fill,
    stroke: opts.stroke,
    strokeWidth: opts.strokeWidth,
    opacity: opts.opacity,
    blendMode: 'normal',
    visible: true,
    locked: false,
    anchors,
    anchorsModified: true,
    closed: !path.open,
    effects: [],
    keyframes: {},
    staggerMs: 0,
  };
  return { node };
}

interface WalkLayer {
  name?: string;
  hidden?: boolean;
  opacity?: number;
  left?: number; top?: number; right?: number; bottom?: number;
  canvas?: HTMLCanvasElement | null;
  children?: WalkLayer[];
  vectorMask?: { paths?: { open?: boolean; operation?: string; knots: { linked?: boolean; points: number[] }[] }[] } | null;
  vectorFill?: PsdVectorContent | null;
  vectorStroke?: {
    strokeEnabled?: boolean;
    fillEnabled?: boolean;
    lineWidth?: { units?: string; value?: number };
    content?: PsdVectorContent | null;
  } | null;
  text?: {
    text?: string;
    top?: number; left?: number; bottom?: number; right?: number;
    transform?: number[];
    style?: { fontSize?: number; fauxBold?: boolean; fillColor?: PsdColor };
  } | null;
}

function walkLayers(
  layers: WalkLayer[] | undefined,
  out: SceneNode[],
  skipped: string[],
  counts: { vector: number; pixel: number; text: number; hidden: number; other: number }
): void {
  // ag-psd readPsd returns children in PSD file order: bottom layer first
  // (verified against real Photoshop files: the Background layer reads
  // first and psd-tools composites confirm it renders underneath). The
  // scene array paints last-on-top, so walk as-read to keep z-order.
  const ordered = [...(layers || [])];
  for (const l of ordered) {
    const name = l.name || 'Layer';
    if (l.hidden) { counts.hidden++; skipped.push(`hidden: ${name}`); continue; }
    const opacity = typeof l.opacity === 'number' ? Math.max(0, Math.min(1, l.opacity)) : 1;

    const rawText = (l.text?.text || '').replace(/\r/g, '\n').trim();
    if (rawText) {
      const st = l.text!.style || {};
      let bx = l.text!.left ?? l.left ?? 0;
      let by = l.text!.top ?? l.top ?? 0;
      // Some PSDs (psd-tools fixtures among them) leave the type-tool bounds
      // at 0 and carry the real position in the layer transform, where
      // (tx, ty) is the first line's BASELINE. The renderer draws SVG text
      // with its baseline at fs * 0.95 below the node's y, so convert
      // baseline -> box top here.
      const tr = l.text!.transform;
      const fromTransform = !!(tr && (tr[4] || tr[5]) && !bx && !by);
      if (fromTransform) {
        bx = tr![4];
        by = tr![5] - (st.fontSize || 20) * 0.95;
      }
      let w = Math.max(24, Math.round((l.text!.right ?? bx + 200) - bx));
      if (fromTransform) {
        // bounds are absent in this case; estimate from the string so the
        // renderer does not wrap the line into a 24px column
        w = Math.max(24, Math.round(rawText.length * (st.fontSize || 20) * 0.7));
      }
      const h = Math.max(16, Math.round((l.text!.bottom ?? by + 30) - by));
      out.push({
        id: uid('psd'),
        name,
        type: 'text',
        x: Math.round(bx),
        y: Math.round(by),
        width: w,
        height: h,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        fill: 'transparent',
        stroke: 'transparent',
        strokeWidth: 0,
        opacity,
        blendMode: 'normal',
        visible: true,
        locked: false,
        text: rawText,
        fontSize: st.fontSize ? Math.max(8, Math.round(st.fontSize)) : 20,
        fontWeight: st.fauxBold ? 700 : 400,
        textColor: colorToCss(st.fillColor) || '#F4EFE6',
        effects: [],
        keyframes: {},
        staggerMs: 0,
      });
      counts.text++;
      continue;
    }

    const vmPaths = l.vectorMask?.paths || [];
    if (vmPaths.length) {
      const fillColor = colorToCss(l.vectorFill?.color);
      const strokeEnabled = !!l.vectorStroke?.strokeEnabled;
      const strokeColor = colorToCss(l.vectorStroke?.content?.color) || '#F4EFE6';
      const strokeWidth = strokeEnabled && typeof l.vectorStroke?.lineWidth?.value === 'number'
        ? Math.max(1, Math.round(l.vectorStroke!.lineWidth!.value!))
        : 0;
      let fill = 'transparent';
      let stroke = 'transparent';
      let hasInk = false;
      if (l.vectorFill && l.vectorFill.type !== 'color' && fillColor === null) {
        // gradient / pattern fill: keep the layer's raster instead
        if (l.canvas) {
          out.push(pixelNode(l, name, opacity));
          counts.pixel++;
          skipped.push(`${name}: gradient/pattern fill imported as raster`);
          continue;
        }
        fill = '#EB631B';
        hasInk = true;
        skipped.push(`${name}: ${l.vectorFill.type} fill approximated with the default ink`);
      } else if (fillColor) {
        fill = fillColor;
        hasInk = true;
      }
      if (strokeEnabled && strokeWidth > 0) {
        stroke = strokeColor;
        hasInk = true;
      }
      if (!hasInk) { fill = '#EB631B'; hasInk = true; skipped.push(`${name}: no fill info found, used the default ink`); }
      let placed = 0;
      vmPaths.forEach((p, i) => {
        const res = subpathToNode(p, { name: vmPaths.length > 1 ? `${name} ${i + 1}` : name, fill, stroke, strokeWidth, opacity });
        if (res.node) { out.push(res.node); placed++; }
        if (res.skipped) skipped.push(res.skipped);
      });
      if (placed) counts.vector++;
      else skipped.push(`${name}: no usable vector subpaths`);
      continue;
    }

    if (l.canvas) {
      out.push(pixelNode(l, name, opacity));
      counts.pixel++;
      continue;
    }

    if (!l.children) {
      counts.other++;
      skipped.push(`skipped: ${name} (no vector, pixel or text content)`);
      continue;
    }
    walkLayers(l.children, out, skipped, counts);
  }
}

function pixelNode(l: WalkLayer, name: string, opacity: number): SceneNode {
  const x = l.left ?? 0;
  const y = l.top ?? 0;
  const w = Math.max(4, Math.round((l.right ?? x + l.canvas!.width) - x));
  const h = Math.max(4, Math.round((l.bottom ?? y + l.canvas!.height) - y));
  return {
    id: uid('psd'),
    name,
    type: 'image',
    x: Math.round(x),
    y: Math.round(y),
    width: w,
    height: h,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    fill: '#18181B',
    stroke: 'transparent',
    strokeWidth: 0,
    opacity,
    blendMode: 'normal',
    visible: true,
    locked: false,
    imageUrl: l.canvas!.toDataURL('image/png'),
    effects: [],
    keyframes: {},
    staggerMs: 0,
  };
}

function scaleNodes(nodes: SceneNode[], s: number): void {
  if (s === 1) return;
  for (const n of nodes) {
    n.x = Math.round(n.x * s);
    n.y = Math.round(n.y * s);
    n.width = Math.max(4, Math.round(n.width * s));
    n.height = Math.max(4, Math.round(n.height * s));
    if (n.type === 'text') n.fontSize = Math.max(8, Math.round((n.fontSize || 20) * s));
    if (n.type === 'path' && n.strokeWidth) n.strokeWidth = Math.max(1, Math.round(n.strokeWidth * s));
    if (n.type === 'path' && n.anchors) {
      for (const a of n.anchors) {
        a.x *= s; a.y *= s; a.inX *= s; a.inY *= s; a.outX *= s; a.outY *= s;
      }
    }
  }
}

export async function tryPsdLayerImport(file: File, maxWidth?: number, opts?: { dark?: boolean }): Promise<PsdImportResult | null> {
  const agpsd = await import('ag-psd');
  agpsd.initializeCanvas((w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  });
  const buf = await file.arrayBuffer();
  const psd = agpsd.readPsd(buf, { skipThumbnail: true, skipCompositeImageData: true });
  const nodes: SceneNode[] = [];
  const skipped: string[] = [];
  const counts = { vector: 0, pixel: 0, text: 0, hidden: 0, other: 0 };
  walkLayers(psd.children as WalkLayer[], nodes, skipped, counts);
  if (!nodes.length) return null;
  const docWidth = psd.width || 0;
  const docHeight = psd.height || 0;
  const scale = maxWidth && docWidth > maxWidth ? maxWidth / docWidth : 1;
  // Ink on dark: flip near-black inks (text color included) when the board is
  // dark -- but only when the board is the paper. A file that carries its own
  // opaque near-full-canvas background (a pixel Background layer, a filled
  // rect) brings its paper along, so its inks already have contrast there and
  // flipping them would just hide them on it. Read from the raw layer records
  // (bounds exist even where rasters cannot be built, e.g. off-DOM tests).
  const dark = opts?.dark ?? isDarkTheme();
  const rawCoversDoc = (layers: WalkLayer[] | undefined): boolean =>
    (layers || []).some((l) => {
      if (!l || l.hidden || (typeof l.opacity === 'number' && l.opacity < 0.9)) return false;
      const left = typeof l.left === 'number' ? l.left : 0;
      const top = typeof l.top === 'number' ? l.top : 0;
      const right = typeof l.right === 'number' ? l.right : left;
      const bottom = typeof l.bottom === 'number' ? l.bottom : top;
      const covers = left <= docWidth * 0.02 && top <= docHeight * 0.02
        && right >= docWidth * 0.98 && bottom >= docHeight * 0.98;
      if (!covers) return false;
      if (l.children) return rawCoversDoc(l.children);
      return !l.text; // a full-cover leaf that is not a text layer is paper
    });
  const flip = dark && !rawCoversDoc(psd.children as WalkLayer[]);
  scaleNodes(nodes, scale);
  for (const n of nodes) flipNodeInk(n, flip);
  return { nodes, skipped, docWidth, docHeight, scale };
}
