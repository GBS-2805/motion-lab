/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { flipNodeInk, isDarkTheme } from './inkOnDark';
import { Artboard, SceneNode } from '../types';
import { clamp, uid } from './vectorMath';
import { svgPathDToAnchors } from './vectorExtract';

interface FigmaPaint {
  type: string;
  color?: { r: number; g: number; b: number; a?: number };
  opacity?: number;
}

interface FigmaNodeInput {
  id?: string;
  name?: string;
  type?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rotation?: number;
  opacity?: number;
  cornerRadius?: number;
  fills?: FigmaPaint[];
  strokes?: FigmaPaint[];
  strokeWeight?: number;
  characters?: string;
  style?: { fontSize?: number; fontWeight?: number; fontFamily?: string };
  children?: FigmaNodeInput[];
}

function rgbaToHex(c?: { r: number; g: number; b: number }): string {
  if (!c) return '#13151A';
  const toHex = (n: number) =>
    clamp(Math.round(n * 255), 0, 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(c.r)}${toHex(c.g)}${toHex(c.b)}`;
}

/**
 * Import a Figma plugin JSON payload (document/frame/nodes array) and map onto SceneNode[].
 */
export function importFigmaJson(rawJson: string): { nodes: SceneNode[]; artboard?: Partial<Artboard>; count: number } {
  const parsed = JSON.parse(rawJson);
  const collected: SceneNode[] = [];
  let artboardPatch: Partial<Artboard> | undefined;

  const visit = (node: FigmaNodeInput, offsetX = 0, offsetY = 0) => {
    if (!node || typeof node !== 'object') return;
    const nx = (node.x || 0) + offsetX;
    const ny = (node.y || 0) + offsetY;
    const nw = Math.max(8, node.width || 100);
    const nh = Math.max(8, node.height || 100);

    if (node.type === 'FRAME' || node.type === 'CANVAS' || node.type === 'DOCUMENT') {
      if (node.type === 'FRAME' && !artboardPatch) {
        artboardPatch = {
          name: node.name || 'Imported Figma Frame',
          width: nw,
          height: nh,
        };
      }
      if (Array.isArray(node.children)) {
        node.children.forEach((child) => visit(child, node.type === 'FRAME' ? 0 : nx, node.type === 'FRAME' ? 0 : ny));
      }
      return;
    }

    const solidFill = node.fills?.find((f) => f.type === 'SOLID' && f.color);
    const solidStroke = node.strokes?.find((s) => s.type === 'SOLID' && s.color);
    const fillHex = solidFill ? rgbaToHex(solidFill.color) : '#2563EB';
    const strokeHex = solidStroke ? rgbaToHex(solidStroke.color) : 'transparent';

    let mappedType: SceneNode['type'] = 'rect';
    if (node.type === 'ELLIPSE') mappedType = 'ellipse';
    else if (node.type === 'TEXT') mappedType = 'text';
    else if (node.type === 'STAR') mappedType = 'star';
    else if (node.type === 'REGULAR_POLYGON') mappedType = 'polygon';
    else if (node.type === 'LINE') mappedType = 'line';

    collected.push({
      id: uid('fig'),
      name: node.name || mappedType,
      type: mappedType,
      x: Math.round(nx),
      y: Math.round(ny),
      width: Math.round(nw),
      height: Math.round(nh),
      rotation: node.rotation || 0,
      scaleX: 1,
      scaleY: 1,
      fill: fillHex,
      stroke: strokeHex,
      strokeWidth: node.strokeWeight || 0,
      opacity: node.opacity ?? 1,
      blendMode: 'normal',
      visible: true,
      locked: false,
      cornerRadius: node.cornerRadius || 0,
      text: node.characters || (mappedType === 'text' ? node.name || 'Figma Text' : undefined),
      fontSize: node.style?.fontSize || 20,
      fontWeight: node.style?.fontWeight || 600,
      fontFamily: node.style?.fontFamily,
      effects: [],
      keyframes: {},
      staggerMs: 0,
    });

    if (Array.isArray(node.children)) {
      node.children.forEach((child) => visit(child, nx, ny));
    }
  };

  if (Array.isArray(parsed)) {
    parsed.forEach((item) => visit(item));
  } else if (parsed.document) {
    visit(parsed.document);
  } else if (Array.isArray(parsed.nodes)) {
    parsed.nodes.forEach((item: FigmaNodeInput) => visit(item));
  } else {
    visit(parsed);
  }

  return { nodes: collected, artboard: artboardPatch, count: collected.length };
}

/**
 * Parse basic SVG markup into editable SceneNodes cleanly using XML DOMParser.
 * Carries a transform stack (translate/scale/rotate/matrix/skew), resolves paints
 * from inline styles, stylesheet classes, element attributes and group inheritance,
 * approximates gradient fills with their first stop color, and keeps document order
 * so z-order matches the source.
 */
export function importSvgString(rawSvg: string, opts?: { dark?: boolean }): SceneNode[] {
  if (typeof DOMParser === 'undefined') return [];
  const doc = new DOMParser().parseFromString(rawSvg, 'image/svg+xml');
  const svg = doc.querySelector('svg');
  if (!svg) return [];

  const created: SceneNode[] = [];
  let seq = 0;

  // Gradient defs: id -> first stop color (solid approximation)
  const gradients = new Map<string, string>();
  svg.querySelectorAll('linearGradient, radialGradient').forEach((g) => {
    const stops = g.querySelectorAll('stop');
    for (let s = 0; s < stops.length; s++) {
      const st = stops[s] as Element;
      const sc = st.getAttribute('stop-color') || (st.getAttribute('style') || '').match(/stop-color\s*:\s*([^;]+)/i)?.[1];
      if (sc) { gradients.set(g.getAttribute('id') || '', sc.trim()); break; }
    }
  });

  // Stylesheet class rules
  const classRules = new Map<string, Record<string, string>>();
  svg.querySelectorAll('style').forEach((st) => {
    const css = st.textContent || '';
    const re = /\.([\w-]+)\s*\{([^}]*)\}/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(css))) {
      const decls: Record<string, string> = {};
      m[2].split(';').forEach((d) => { const i = d.indexOf(':'); if (i > 0) decls[d.slice(0, i).trim()] = d.slice(i + 1).trim(); });
      classRules.set(m[1], { ...(classRules.get(m[1]) || {}), ...decls });
    }
  });

  type Mat = { a: number; b: number; c: number; d: number; e: number; f: number };
  const IDENT: Mat = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  const matMul = (m: Mat, n: Mat): Mat => ({
    a: m.a * n.a + m.c * n.b,
    b: m.b * n.a + m.d * n.b,
    c: m.a * n.c + m.c * n.d,
    d: m.b * n.c + m.d * n.d,
    e: m.a * n.e + m.c * n.f + m.e,
    f: m.b * n.e + m.d * n.f + m.f,
  });
  const matPt = (m: Mat, x: number, y: number) => ({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f });
  const axisAligned = (m: Mat) => Math.abs(m.b) < 1e-9 && Math.abs(m.c) < 1e-9;
  const parseTransform = (attr: string | null): Mat => {
    if (!attr) return IDENT;
    let m: Mat = { ...IDENT };
    const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(attr))) {
      const args = (match[2].match(/[-+]?[0-9]*\.?[0-9]+(?:[eE][-+]?[0-9]+)?/g) || []).map(Number);
      const kind = match[1];
      let op: Mat = { ...IDENT };
      if (kind === 'matrix' && args.length >= 6) {
        op = { a: args[0], b: args[1], c: args[2], d: args[3], e: args[4], f: args[5] };
      } else if (kind === 'translate' && args.length >= 1) {
        op = { ...IDENT, e: args[0], f: args.length > 1 ? args[1] : 0 };
      } else if (kind === 'scale' && args.length >= 1) {
        op = { ...IDENT, a: args[0], d: args.length > 1 ? args[1] : args[0] };
      } else if (kind === 'rotate' && args.length >= 1) {
        const ang = (args[0] * Math.PI) / 180;
        const cos = Math.cos(ang), sin = Math.sin(ang);
        op = { a: cos, b: sin, c: -sin, d: cos, e: 0, f: 0 };
        if (args.length >= 3) {
          const c1 = matPt({ ...IDENT, e: args[1], f: args[2] }, 0, 0);
          op.e = args[1] - (cos * args[1] - sin * args[2]);
          op.f = args[2] - (sin * args[1] + cos * args[2]);
          void c1;
        }
      } else if (kind === 'skewX' && args.length >= 1) {
        op = { ...IDENT, c: Math.tan((args[0] * Math.PI) / 180) };
      } else if (kind === 'skewY' && args.length >= 1) {
        op = { ...IDENT, b: Math.tan((args[0] * Math.PI) / 180) };
      }
      m = matMul(m, op);
    }
    return m;
  };

  const resolvePaint = (el: Element) => {
    const inline: Record<string, string> = {};
    (el.getAttribute('style') || '').split(';').forEach((d) => { const i = d.indexOf(':'); if (i > 0) inline[d.slice(0, i).trim()] = d.slice(i + 1).trim(); });
    const fromClass: Record<string, string> = {};
    (el.getAttribute('class') || '').split(/\s+/).filter(Boolean).forEach((c) => { Object.assign(fromClass, classRules.get(c) || {}); });
    const styled = (name: string): string | null => inline[name] || fromClass[name] || null;
    const inherited = (name: string): string | null => {
      let p: Element | null = el.parentElement;
      while (p && p.tagName.toLowerCase() !== 'svg') {
        const v = p.getAttribute(name);
        if (v) return v;
        p = p.parentElement;
      }
      return null;
    };
    const grad = (v: string | null): string | null => {
      if (!v) return null;
      const mm = v.match(/url\(\s*['"]?#([^'")\s]+)/);
      if (mm) return gradients.get(mm[1]) || '#8a8a92';
      return v;
    };
    const fill = grad(styled('fill') ?? el.getAttribute('fill') ?? inherited('fill'));
    const stroke = grad(styled('stroke') ?? el.getAttribute('stroke') ?? inherited('stroke'));
    const swRaw = styled('stroke-width') ?? el.getAttribute('stroke-width') ?? inherited('stroke-width');
    const strokeWidth = swRaw != null && swRaw !== '' ? (parseFloat(swRaw) || 0) : null;
    const fillRule = styled('fill-rule') ?? el.getAttribute('fill-rule');
    return { fill, stroke, strokeWidth, fillRule };
  };

  const pushNode = (n: Record<string, unknown>) => {
    created.push({
      id: uid('svg'),
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      blendMode: 'normal',
      visible: true,
      locked: false,
      effects: [],
      keyframes: {},
      staggerMs: 0,
      ...n,
    } as unknown as SceneNode);
  };

  const finishPathNode = (anchors: any[], closed: boolean, evenOdd: boolean, name: string, fill: string, stroke: string, strokeWidth: number, opacity: number) => {
    if (anchors.length < 2) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const a of anchors) {
      minX = Math.min(minX, a.x); maxX = Math.max(maxX, a.x);
      minY = Math.min(minY, a.y); maxY = Math.max(maxY, a.y);
    }
    const x = minX, y = minY;
    const w = Math.max(12, maxX - minX);
    const h = Math.max(12, maxY - minY);
    for (const a of anchors) {
      a.x -= x; a.y -= y;
      a.inX -= x; a.inY -= y;
      a.outX -= x; a.outY -= y;
    }
    pushNode({
      name,
      type: 'path',
      x, y, width: w, height: h,
      fill,
      stroke,
      strokeWidth,
      opacity,
      anchors,
      anchorsModified: true,
      evenOdd,
      closed,
    });
    seq++;
  };

  const SKIP_TAGS = new Set(['defs', 'style', 'title', 'desc', 'metadata', 'clippath', 'lineargradient', 'radialgradient', 'pattern', 'mask', 'symbol', 'filter', 'marker']);
  const walk = (el: Element, m: Mat, groupOpacity: number) => {
    const tag = el.tagName.toLowerCase();
    if (SKIP_TAGS.has(tag)) return;
    const elM = matMul(m, parseTransform(el.getAttribute('transform')));
    const paints = resolvePaint(el);
    const opacity = Math.max(0, Math.min(1, groupOpacity * (parseFloat(el.getAttribute('opacity') || '1') || 1)));
    const fillV = paints.fill && paints.fill !== 'none' ? paints.fill : 'transparent';
    const strokeV = paints.stroke && paints.stroke !== 'none' ? paints.stroke : 'transparent';
    const swV = strokeV !== 'transparent' ? Math.max(1, paints.strokeWidth ?? 0) : 0;

    if (tag === 'g' || tag === 'svg' || tag === 'a' || tag === 'switch' || tag === 'use') {
      const kids = Array.from(el.childNodes || []).filter((n: any) => n && n.nodeType === 1) as Element[];
      for (const kid of kids) walk(kid, elM, opacity);
      return;
    }

    if (tag === 'path') {
      const d = el.getAttribute('d');
      if (!d) return;
      const parsed = svgPathDToAnchors(d);
      for (const a of parsed.anchors) {
        const p = matPt(elM, a.x, a.y);
        const pi = matPt(elM, a.inX, a.inY);
        const po = matPt(elM, a.outX, a.outY);
        a.x = p.x; a.y = p.y;
        a.inX = pi.x; a.inY = pi.y;
        a.outX = po.x; a.outY = po.y;
      }
      const hasGaps = parsed.anchors.some((a) => a.gap);
      finishPathNode(
        parsed.anchors,
        hasGaps ? false : parsed.closed,
        (paints.fillRule || '') === 'evenodd',
        el.getAttribute('id') || `Vector Path ${seq + 1}`,
        fillV, strokeV, swV, opacity,
      );
      return;
    }

    if (tag === 'rect') {
      const rx0 = parseFloat(el.getAttribute('x') || '0') || 0;
      const ry0 = parseFloat(el.getAttribute('y') || '0') || 0;
      const rw = parseFloat(el.getAttribute('width') || '0') || 0;
      const rh = parseFloat(el.getAttribute('height') || '0') || 0;
      if (rw <= 0 || rh <= 0) return;
      const rcorr = parseFloat(el.getAttribute('rx') || '0') || 0;
      const name = el.getAttribute('id') || `SVG Rect ${seq + 1}`;
      if (axisAligned(elM)) {
        const p = matPt(elM, rx0, ry0);
        const ax = Math.abs(elM.a), ay = Math.abs(elM.d);
        const x0 = elM.a < 0 ? p.x - ax * rw : p.x;
        const y0 = elM.d < 0 ? p.y - ay * rh : p.y;
        pushNode({
          name, type: 'rect',
          x: x0, y: y0,
          width: Math.max(12, ax * rw), height: Math.max(12, ay * rh),
          cornerRadius: Math.round(rcorr * Math.min(ax, ay)),
          fill: fillV, stroke: strokeV, strokeWidth: swV, opacity,
        });
      } else {
        const corners = [
          matPt(elM, rx0, ry0), matPt(elM, rx0 + rw, ry0),
          matPt(elM, rx0 + rw, ry0 + rh), matPt(elM, rx0, ry0 + rh),
        ];
        const anchors = corners.map((p, i) => ({
          id: uid('a'), x: p.x, y: p.y, inX: p.x, inY: p.y, outX: p.x, outY: p.y,
          mode: 'corner' as const, gap: i > 0 ? undefined : undefined,
        })).map((a) => { delete (a as any).gap; return a; });
        finishPathNode(anchors as any, true, false, name, fillV, strokeV, swV, opacity);
      }
      seq++;
      return;
    }

    if (tag === 'circle' || tag === 'ellipse') {
      const cxx = parseFloat(el.getAttribute('cx') || '0') || 0;
      const cyy = parseFloat(el.getAttribute('cy') || '0') || 0;
      const rr = tag === 'circle' ? (parseFloat(el.getAttribute('r') || '0') || 0) : 0;
      const rxx = tag === 'circle' ? rr : (parseFloat(el.getAttribute('rx') || '0') || 0);
      const ryy = tag === 'circle' ? rr : (parseFloat(el.getAttribute('ry') || '') || rxx);
      if (rxx <= 0 || ryy <= 0) return;
      const name = el.getAttribute('id') || `SVG Ellipse ${seq + 1}`;
      if (axisAligned(elM)) {
        const p = matPt(elM, cxx, cyy);
        pushNode({
          name, type: 'ellipse',
          x: p.x - Math.abs(elM.a) * rxx, y: p.y - Math.abs(elM.d) * ryy,
          width: Math.max(12, 2 * Math.abs(elM.a) * rxx), height: Math.max(12, 2 * Math.abs(elM.d) * ryy),
          fill: fillV, stroke: strokeV, strokeWidth: swV, opacity,
        });
      } else {
        const k = 0.5522847498;
        const P = (ax: number, ay: number) => matPt(elM, cxx + ax, cyy + ay);
        const mk = (p: { x: number; y: number }, ip: { x: number; y: number }, op: { x: number; y: number }) => ({
          id: uid('a'), x: p.x, y: p.y, inX: ip.x, inY: ip.y, outX: op.x, outY: op.y, mode: 'smooth' as const,
        });
        const anchors = [
          mk(P(rxx, 0), P(rxx, -ryy * k), P(rxx, ryy * k)),
          mk(P(0, ryy), P(rxx * k, ryy), P(-rxx * k, ryy)),
          mk(P(-rxx, 0), P(-rxx, ryy * k), P(-rxx, -ryy * k)),
          mk(P(0, -ryy), P(-rxx * k, -ryy), P(rxx * k, -ryy)),
        ];
        finishPathNode(anchors as any, true, false, name, fillV, strokeV, swV, opacity);
      }
      seq++;
      return;
    }

    if (tag === 'line') {
      const x1 = parseFloat(el.getAttribute('x1') || '0') || 0;
      const y1 = parseFloat(el.getAttribute('y1') || '0') || 0;
      const x2 = parseFloat(el.getAttribute('x2') || '0') || 0;
      const y2 = parseFloat(el.getAttribute('y2') || '0') || 0;
      const p1 = matPt(elM, x1, y1);
      const p2 = matPt(elM, x2, y2);
      pushNode({
        name: el.getAttribute('id') || `SVG Line ${seq + 1}`,
        type: 'line',
        x: Math.min(p1.x, p2.x), y: Math.min(p1.y, p2.y),
        width: Math.max(12, Math.abs(p2.x - p1.x)), height: Math.max(4, Math.abs(p2.y - p1.y)),
        fill: 'transparent',
        stroke: strokeV !== 'transparent' ? strokeV : fillV,
        strokeWidth: Math.max(2, paints.strokeWidth || 3),
        opacity,
      });
      seq++;
      return;
    }

    if (tag === 'polygon' || tag === 'polyline') {
      const nums = (el.getAttribute('points') || '').match(/[-+]?[0-9]*\.?[0-9]+(?:[eE][-+]?[0-9]+)?/g);
      if (!nums || nums.length < 4) return;
      const vals = nums.map(Number);
      const anchors: any[] = [];
      for (let i = 0; i + 1 < vals.length; i += 2) {
        const p = matPt(elM, vals[i], vals[i + 1]);
        anchors.push({ id: uid('a'), x: p.x, y: p.y, inX: p.x, inY: p.y, outX: p.x, outY: p.y, mode: 'corner' });
      }
      if (tag === 'polygon') {
        if (anchors.length) anchors[anchors.length - 1].close = true;
      }
      finishPathNode(anchors, tag === 'polygon', false, el.getAttribute('id') || `SVG Shape ${seq + 1}`, fillV, strokeV, swV, opacity);
      return;
    }

    if (tag === 'text') {
      const styled = getFontSize(el, classRules);
      const fs = Math.max(4, (parseFloat(styled || '20') || 20) * (axisAligned(elM) ? Math.abs(elM.a) : 1));
      const txt = (el.textContent || 'SVG Text').trim();
      if (!txt) return;
      const p = matPt(elM, parseFloat(el.getAttribute('x') || '40') || 40, parseFloat(el.getAttribute('y') || '60') || 60);
      pushNode({
        name: txt.slice(0, 20) || `SVG Text ${seq + 1}`,
        type: 'text',
        x: p.x, y: p.y - fs,
        width: Math.max(60, txt.length * fs * 0.6), height: Math.round(fs * 1.4),
        fill: fillV, stroke: 'transparent', strokeWidth: 0, opacity,
        text: txt, fontSize: fs, fontWeight: 700,
      });
      seq++;
      return;
    }
  };

  walk(svg, IDENT, 1);
  // Ink on dark: imported art is authored for paper; flip near-black inks
  // when the board is dark so it reads. Light theme keeps original colors.
  // Art that brings its own opaque near-full-canvas background carries its
  // paper with it, so leave its inks alone -- flipping would hide them on it.
  const dark = opts?.dark ?? isDarkTheme();
  const vb = (svg.getAttribute('viewBox') || '').trim().split(/\s+/).map(Number);
  const vw = Number.isFinite(vb[2]) ? vb[2] : parseFloat(svg.getAttribute('width') || '') || 0;
  const vh = Number.isFinite(vb[3]) ? vb[3] : parseFloat(svg.getAttribute('height') || '') || 0;
  const bringsPaper = dark && vw > 0 && vh > 0 && created.some((n) => {
    if (n.visible === false || (typeof n.opacity === 'number' && n.opacity < 0.9)) return false;
    if (!(n.x <= vw * 0.02 && n.y <= vh * 0.02
      && n.x + n.width >= vw * 0.98 && n.y + n.height >= vh * 0.98)) return false;
    return n.type === 'image' || (typeof n.fill === 'string' && n.fill !== 'transparent');
  });
  const flip = dark && !bringsPaper;
  for (const n of created) flipNodeInk(n, flip);
  return created;
}

function getFontSize(el: Element, classRules: Map<string, Record<string, string>>): string | null {
  const inline = (el.getAttribute('style') || '').match(/font-size\s*:\s*([^;]+)/i)?.[1]?.trim();
  if (inline) return inline;
  const cls = (el.getAttribute('class') || '').split(/\s+/).filter(Boolean);
  for (const c of cls) {
    const v = classRules.get(c)?.['font-size'];
    if (v) return v;
  }
  const attr = el.getAttribute('font-size');
  if (attr) return attr;
  let p: Element | null = el.parentElement;
  while (p && p.tagName.toLowerCase() !== 'svg') {
    const v = p.getAttribute('font-size');
    if (v) return v;
    p = p.parentElement;
  }
  return null;
}

/**
 * Bounded Figma Plugin Runtime Shim: executes simple `figma.*` scripts safely
 * in a restricted Function scope and collects created layers onto the active board.
 */
export async function runFigmaPluginShim(
  rawCode: string,
  existingNodes: SceneNode[],
  selectedIds: string[],
  _artboard: Artboard,
  onUiShow?: (htmlMsg: string) => void
): Promise<{ createdNodes: SceneNode[]; notice?: string }> {
  const created: SceneNode[] = [];
  const nodeMap = new Map<any, SceneNode>();

  const makeProxy = (node: SceneNode) => {
    nodeMap.set(node.id, node);
    return {
      get id() {
        return node.id;
      },
      get type() {
        return node.type.toUpperCase();
      },
      get name() {
        return node.name;
      },
      set name(v: string) {
        node.name = String(v || node.name);
      },
      get x() {
        return node.x;
      },
      set x(v: number) {
        if (Number.isFinite(v)) node.x = Math.round(v);
      },
      get y() {
        return node.y;
      },
      set y(v: number) {
        if (Number.isFinite(v)) node.y = Math.round(v);
      },
      get width() {
        return node.width;
      },
      get height() {
        return node.height;
      },
      get opacity() {
        return node.opacity;
      },
      set opacity(v: number) {
        if (Number.isFinite(v)) node.opacity = clamp(v, 0, 1);
      },
      get cornerRadius() {
        return node.cornerRadius ?? 0;
      },
      set cornerRadius(v: number) {
        if (Number.isFinite(v)) node.cornerRadius = Math.max(0, Math.round(v));
      },
      get characters() {
        return node.text || '';
      },
      set characters(v: string) {
        node.text = String(v || '');
      },
      get fontSize() {
        return node.fontSize || 20;
      },
      set fontSize(v: number) {
        if (Number.isFinite(v)) node.fontSize = clamp(Math.round(v), 8, 120);
      },
      set fills(paints: FigmaPaint[]) {
        const solid = Array.isArray(paints) ? paints.find((p) => p?.type === 'SOLID' && p.color) : null;
        if (solid) node.fill = rgbaToHex(solid.color);
      },
      set strokes(paints: FigmaPaint[]) {
        const solid = Array.isArray(paints) ? paints.find((p) => p?.type === 'SOLID' && p.color) : null;
        if (solid) {
          node.stroke = rgbaToHex(solid.color);
          if (node.strokeWidth === 0) node.strokeWidth = 2;
        }
      },
      set strokeWeight(w: number) {
        if (Number.isFinite(w)) node.strokeWidth = Math.max(0, w);
      },
      resize(w: number, h: number) {
        if (Number.isFinite(w)) node.width = Math.max(8, Math.round(w));
        if (Number.isFinite(h)) node.height = Math.max(8, Math.round(h));
      },
      appendChild(childProxy: any) {
        if (childProxy && childProxy.__raw) {
          const childNode = childProxy.__raw as SceneNode;
          childNode.x += node.x;
          childNode.y += node.y;
          if (!created.includes(childNode)) created.push(childNode);
        }
      },
      __raw: node,
    };
  };

  const baseFactory = (type: SceneNode['type'], defaultName: string, w = 140, h = 90) => {
    const node: SceneNode = {
      id: uid('plug'),
      name: defaultName,
      type,
      x: 44 + created.length * 16,
      y: 260 + created.length * 16,
      width: w,
      height: h,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      fill: type === 'text' ? '#F4EFE6' : '#EB631B',
      stroke: 'transparent',
      strokeWidth: 0,
      opacity: 1,
      blendMode: 'normal',
      visible: true,
      locked: false,
      cornerRadius: type === 'rect' ? 8 : undefined,
      text: type === 'text' ? 'Plugin Text' : undefined,
      fontSize: type === 'text' ? 22 : undefined,
      fontWeight: type === 'text' ? 700 : undefined,
      effects: [],
      keyframes: {},
      staggerMs: 0,
    };
    created.push(node);
    return makeProxy(node);
  };

  let noticeMsg: string | undefined;
  const figmaShim: any = {
    createRectangle: () => baseFactory('rect', 'Plugin Rectangle', 160, 100),
    createEllipse: () => baseFactory('ellipse', 'Plugin Ellipse', 110, 110),
    createStar: () => baseFactory('star', 'Plugin Star', 110, 110),
    createPolygon: () => baseFactory('polygon', 'Plugin Polygon', 110, 110),
    createLine: () => baseFactory('line', 'Plugin Line', 140, 4),
    createText: () => baseFactory('text', 'Plugin Text', 180, 36),
    createFrame: () => {
      const f = baseFactory('rect', 'Plugin Frame', 280, 200);
      f.__raw.fill = '#18181B';
      f.__raw.stroke = '#3F3F46';
      f.__raw.strokeWidth = 1;
      return f;
    },
    loadFontAsync: async () => Promise.resolve(),
    notify: (msg: string) => {
      noticeMsg = String(msg);
    },
    closePlugin: (msg?: string) => {
      if (msg) noticeMsg = String(msg);
    },
    showUI: (html: string) => {
      if (onUiShow) onUiShow(String(html || ''));
    },
    ui: {
      onmessage: null as any,
      postMessage: () => {},
      resize: () => {},
    },
    viewport: {
      scrollAndZoomIntoView: () => {},
    },
    currentPage: {
      selection: existingNodes.filter((n) => selectedIds.includes(n.id)).map((n) => makeProxy(n)),
      appendChild: (p: any) => {
        if (p?.__raw && !created.includes(p.__raw)) created.push(p.__raw);
      },
    },
  };

  // Strip basic TypeScript type annotations / import lines so simple code.ts or code.js can run
  const cleanJs = rawCode
    .replace(/^\s*import\s+.*?;?\s*$/gm, '')
    .replace(/:\s*(SceneNode|FrameNode|RectangleNode|TextNode|EllipseNode|any|string|number|boolean|void)\b/g, '');

  // Bounded execution shadowing host globals
  const runner = new Function(
    'figma',
    'window',
    'document',
    'fetch',
    'localStorage',
    'sessionStorage',
    `"use strict"; return (async () => { ${cleanJs} })();`
  );
  await runner(figmaShim, undefined, undefined, undefined, undefined, undefined);

  return { createdNodes: created, notice: noticeMsg };
}

/**
 * Export the current scene graph as a complete Figma Plugin package (manifest.json + code.ts + scene JSON).
 */
export function exportFigmaPluginPackage(nodes: SceneNode[], artboard: Artboard): {
  manifestJson: string;
  pluginCodeTs: string;
  sceneJson: string;
} {
  const manifest = {
    name: `${artboard.name} Bridge`,
    id: 'ink-studio-figma-bridge',
    api: '1.0.0',
    main: 'code.js',
    editorType: ['figma'],
  };

  const figmaNodes = nodes.map((n) => {
    const fillHex = typeof n.fill === 'string' ? n.fill : n.fill.stops[0].color;
    const rgb = hexToRgb01(fillHex);
    return {
      id: n.id,
      name: n.name,
      type:
        n.type === 'ellipse'
          ? 'ELLIPSE'
          : n.type === 'text'
          ? 'TEXT'
          : n.type === 'star'
          ? 'STAR'
          : n.type === 'polygon'
          ? 'REGULAR_POLYGON'
          : n.type === 'line'
          ? 'LINE'
          : 'RECTANGLE',
      x: Math.round(n.x),
      y: Math.round(n.y),
      width: Math.round(n.width),
      height: Math.round(n.height),
      rotation: n.rotation,
      opacity: n.opacity,
      cornerRadius: n.cornerRadius || 0,
      fills: [{ type: 'SOLID', color: rgb }],
      characters: n.text || n.cardTitle,
      style:
        n.type === 'text'
          ? { fontSize: n.fontSize || 20, fontWeight: n.fontWeight || 600, fontFamily: n.fontFamily }
          : undefined,
    };
  });

  const scenePayload = {
    name: artboard.name,
    type: 'FRAME',
    width: artboard.width,
    height: artboard.height,
    children: figmaNodes,
  };

  const pluginCodeTs = `// Auto-generated Figma Plugin code from Remix: Ink Studio
const SCENE = ${JSON.stringify(scenePayload, null, 2)};

async function run() {
  const frame = figma.createFrame();
  frame.name = SCENE.name;
  frame.resize(SCENE.width, SCENE.height);

  for (const item of SCENE.children) {
    let node: SceneNode;
    if (item.type === "ELLIPSE") {
      node = figma.createEllipse();
    } else if (item.type === "STAR") {
      node = figma.createStar();
    } else if (item.type === "REGULAR_POLYGON") {
      node = figma.createPolygon();
    } else if (item.type === "TEXT") {
      const textNode = figma.createText();
      await figma.loadFontAsync({ family: "Inter", style: "Regular" });
      textNode.characters = item.characters || item.name;
      node = textNode;
    } else {
      const rect = figma.createRectangle();
      rect.cornerRadius = item.cornerRadius || 0;
      node = rect;
    }
    node.name = item.name;
    node.x = item.x;
    node.y = item.y;
    if ("resize" in node) node.resize(item.width, item.height);
    if ("fills" in node && item.fills) node.fills = item.fills;
    node.opacity = item.opacity ?? 1;
    frame.appendChild(node);
  }

  figma.currentPage.appendChild(frame);
  figma.viewport.scrollAndZoomIntoView([frame]);
  figma.closePlugin("Imported " + SCENE.children.length + " layers.");
}
run();
`;

  return {
    manifestJson: JSON.stringify(manifest, null, 2),
    pluginCodeTs,
    sceneJson: JSON.stringify(scenePayload, null, 2),
  };
}

function hexToRgb01(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { r: 0.1, g: 0.1, b: 0.12 };
  return {
    r: Number((parseInt(clean.slice(0, 2), 16) / 255).toFixed(3)),
    g: Number((parseInt(clean.slice(2, 4), 16) / 255).toFixed(3)),
    b: Number((parseInt(clean.slice(4, 6), 16) / 255).toFixed(3)),
  };
}
