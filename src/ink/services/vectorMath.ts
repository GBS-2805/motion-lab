/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { Artboard, BooleanOp, PathAnchor, SceneNode, SmartGuide, ToolId } from '../types';

export interface Point2D {
  x: number;
  y: number;
}

export function uid(prefix = 'node'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

function isStraightSegment(a: PathAnchor, b: PathAnchor): boolean {
  return (
    Math.abs(a.outX - a.x) <= 0.05 &&
    Math.abs(a.outY - a.y) <= 0.05 &&
    Math.abs(b.inX - b.x) <= 0.05 &&
    Math.abs(b.inY - b.y) <= 0.05
  );
}

/**
 * Convert a node's anchors (in local 0..width, 0..height coordinates) to an SVG path `d` string.
 * Supports optional Figma-style cornerRadius on straight polygonal corners so a 4-point rect
 * or n-point polygon stays a pure vertex path underneath while rounding corners live.
 */
export function anchorsToPathD(anchors: PathAnchor[], closed: boolean, cornerRadius = 0): string {
  if (!anchors || anchors.length === 0) return '';
  const n = anchors.length;
  // Multi-subpath paths (icon marks) carry gap anchors; the rounded-corner pass
  // assumes one closed loop, so paths with gaps skip it.
  const hasGaps = anchors.some((a) => a.gap);

  // Rounded corner pass for closed polygonal/mixed paths when cornerRadius > 0.5
  if (closed && !hasGaps && cornerRadius > 0.5 && n >= 3) {
    const cornerPts = anchors.map((curr, i) => {
      const prev = anchors[(i - 1 + n) % n];
      const next = anchors[(i + 1) % n];
      const straightIn = isStraightSegment(prev, curr);
      const straightOut = isStraightSegment(curr, next);
      if (!straightIn || !straightOut) {
        return { rounded: false, pIn: { x: curr.x, y: curr.y }, pOut: { x: curr.x, y: curr.y }, c: curr };
      }
      const vPrevX = prev.x - curr.x;
      const vPrevY = prev.y - curr.y;
      const vNextX = next.x - curr.x;
      const vNextY = next.y - curr.y;
      const lenPrev = Math.hypot(vPrevX, vPrevY);
      const lenNext = Math.hypot(vNextX, vNextY);
      if (lenPrev < 1 || lenNext < 1) {
        return { rounded: false, pIn: { x: curr.x, y: curr.y }, pOut: { x: curr.x, y: curr.y }, c: curr };
      }
      const r = Math.min(cornerRadius, lenPrev * 0.45, lenNext * 0.45);
      return {
        rounded: true,
        pIn: { x: curr.x + (vPrevX / lenPrev) * r, y: curr.y + (vPrevY / lenPrev) * r },
        pOut: { x: curr.x + (vNextX / lenNext) * r, y: curr.y + (vNextY / lenNext) * r },
        c: curr,
      };
    });

    let d = `M ${cornerPts[0].pIn.x.toFixed(2)} ${cornerPts[0].pIn.y.toFixed(2)}`;
    for (let i = 0; i < n; i++) {
      const currItem = cornerPts[i];
      const nextItem = cornerPts[(i + 1) % n];
      if (currItem.rounded) {
        d += ` Q ${currItem.c.x.toFixed(2)} ${currItem.c.y.toFixed(2)}, ${currItem.pOut.x.toFixed(2)} ${currItem.pOut.y.toFixed(2)}`;
      }
      const curr = currItem.c;
      const next = nextItem.c;
      if (isStraightSegment(curr, next)) {
        d += ` L ${nextItem.pIn.x.toFixed(2)} ${nextItem.pIn.y.toFixed(2)}`;
      } else {
        d += ` C ${curr.outX.toFixed(2)} ${curr.outY.toFixed(2)}, ${next.inX.toFixed(2)} ${next.inY.toFixed(2)}, ${nextItem.pIn.x.toFixed(2)} ${nextItem.pIn.y.toFixed(2)}`;
      }
    }
    return `${d} Z`;
  }

  const first = anchors[0];
  let d = `M ${first.x.toFixed(2)} ${first.y.toFixed(2)}`;
  let subStart = 0;
  // Close the subpath ending at lastIdx with its REAL curve: the last anchor's
  // out handle runs into the subpath start's in handle, so circles and arcs
  // stay round instead of snapping shut with a straight Z chord. A straight
  // closure (explicit z, polygon corners) still gets a plain Z.
  const closeSubpath = (lastIdx: number) => {
    const last = anchors[lastIdx];
    const startA = anchors[subStart];
    if (!isStraightSegment(last, startA)) {
      d += ` C ${last.outX.toFixed(2)} ${last.outY.toFixed(2)}, ${startA.inX.toFixed(2)} ${startA.inY.toFixed(2)}, ${startA.x.toFixed(2)} ${startA.y.toFixed(2)}`;
    }
    d += ' Z';
  };
  for (let i = 1; i < n; i++) {
    const prev = anchors[i - 1];
    const curr = anchors[i];
    if (curr.gap) {
      if (prev.close) closeSubpath(i - 1);
      d += ` M ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`;
      subStart = i;
      continue;
    }
    if (!isStraightSegment(prev, curr)) {
      d += ` C ${prev.outX.toFixed(2)} ${prev.outY.toFixed(2)}, ${curr.inX.toFixed(2)} ${curr.inY.toFixed(2)}, ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`;
    } else {
      d += ` L ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`;
    }
  }
  if (anchors[n - 1].close || (closed && !hasGaps && n > 1)) {
    closeSubpath(n - 1);
  }
  return d;
}

export function buildRegularPolygonAnchors(w: number, h: number, sidesInput: number): PathAnchor[] {
  const sides = clamp(Math.round(sidesInput || 6), 3, 24);
  const rx = Math.max(1, w) / 2;
  const ry = Math.max(1, h) / 2;
  const anchors: PathAnchor[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * Math.PI * 2 - Math.PI / 2;
    const px = rx + Math.cos(angle) * rx;
    const py = ry + Math.sin(angle) * ry;
    anchors.push({ id: uid('a'), x: px, y: py, inX: px, inY: py, outX: px, outY: py, mode: 'corner' });
  }
  return anchors;
}

export function getPolygonSidesHandleLocal(node: SceneNode): Point2D {
  const w = Math.max(12, node.width);
  const h = Math.max(12, node.height);
  const rx = w / 2;
  const ry = h / 2;
  // Place Figma-style sides scrubber handle on the upper-right perimeter radius
  const angle = -Math.PI / 4;
  return {
    x: rx + Math.cos(angle) * rx * 0.72,
    y: ry + Math.sin(angle) * ry * 0.72,
  };
}

/**
 * Re-tighten a node's x/y/width/height around its current anchors after pulling vertices in direct select.
 */
export function normalizeNodeFromAnchors(node: SceneNode): SceneNode {
  if (!node.anchors || node.anchors.length === 0) return node;
  const n = node.anchors.length;
  const closed = node.closed !== false;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const includePt = (px: number, py: number) => {
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  };

  for (let i = 0; i < n; i++) {
    const curr = node.anchors[i];
    includePt(curr.x, curr.y);
    if (i < n - 1 || closed) {
      const next = node.anchors[(i + 1) % n];
      if (!isStraightSegment(curr, next)) {
        const samples = sampleCubic(
          { x: curr.x, y: curr.y },
          { x: curr.outX, y: curr.outY },
          { x: next.inX, y: next.inY },
          { x: next.x, y: next.y },
          16
        );
        for (const s of samples) includePt(s.x, s.y);
      }
    }
  }

  if (!Number.isFinite(minX)) return node;
  const nextW = Math.max(4, maxX - minX);
  const nextH = Math.max(4, maxY - minY);
  const shiftedAnchors = node.anchors.map((a) => ({
    ...a,
    x: a.x - minX,
    y: a.y - minY,
    inX: a.inX - minX,
    inY: a.inY - minY,
    outX: a.outX - minX,
    outY: a.outY - minY,
  }));

  return {
    ...node,
    x: node.x + minX,
    y: node.y + minY,
    width: nextW,
    height: nextH,
    anchors: shiftedAnchors,
  };
}

/**
 * Toggle an anchor between 'corner' (collapsed handles) and 'smooth' (tangent handles from neighbors).
 */
export function toggleAnchorCornerSmooth(anchors: PathAnchor[], idx: number, closed: boolean): PathAnchor[] {
  const n = anchors.length;
  if (idx < 0 || idx >= n) return anchors;
  const curr = anchors[idx];
  const hasHandles =
    Math.abs(curr.inX - curr.x) > 1 ||
    Math.abs(curr.inY - curr.y) > 1 ||
    Math.abs(curr.outX - curr.x) > 1 ||
    Math.abs(curr.outY - curr.y) > 1;

  return anchors.map((a, i) => {
    if (i !== idx) return a;
    if (a.mode !== 'corner' || hasHandles) {
      return { ...a, inX: a.x, inY: a.y, outX: a.x, outY: a.y, mode: 'corner' };
    }
    const prev = anchors[(i - 1 + n) % n];
    const next = anchors[(i + 1) % n];
    const dx = (!closed && i === 0 ? next.x - a.x : !closed && i === n - 1 ? a.x - prev.x : next.x - prev.x) * 0.24;
    const dy = (!closed && i === 0 ? next.y - a.y : !closed && i === n - 1 ? a.y - prev.y : next.y - prev.y) * 0.24;
    return {
      ...a,
      inX: a.x - dx,
      inY: a.y - dy,
      outX: a.x + dx,
      outY: a.y + dy,
      mode: 'symmetric',
    };
  });
}

/**
 * Build canonical PathAnchor[] for every shape primitive:
 * - rect is ALWAYS 4 points
 * - polygon is ALWAYS n (3..24) points
 * - ellipse, star, line, blob all produce real editable path anchors
 */
export function nodeToAnchors(node: SceneNode): { anchors: PathAnchor[]; closed: boolean } {
  if (node.anchors && node.anchors.length > 0) {
    return { anchors: node.anchors, closed: node.closed !== false };
  }

  const w = Math.max(1, node.width);
  const h = Math.max(1, node.height);

  if (node.type === 'ellipse') {
    const rx = w / 2;
    const ry = h / 2;
    const k = 0.5522847498;
    const kx = rx * k;
    const ky = ry * k;
    return {
      closed: true,
      anchors: [
        { id: uid('a'), x: rx, y: 0, inX: rx - kx, inY: 0, outX: rx + kx, outY: 0, mode: 'symmetric' },
        { id: uid('a'), x: w, y: ry, inX: w, inY: ry - ky, outX: w, outY: ry + ky, mode: 'symmetric' },
        { id: uid('a'), x: rx, y: h, inX: rx + kx, inY: h, outX: rx - kx, outY: h, mode: 'symmetric' },
        { id: uid('a'), x: 0, y: ry, inX: 0, inY: ry + ky, outX: 0, outY: ry - ky, mode: 'symmetric' },
      ],
    };
  }

  if (node.type === 'line') {
    return {
      closed: false,
      anchors: [
        { id: uid('a'), x: 0, y: h / 2, inX: 0, inY: h / 2, outX: 0, outY: h / 2, mode: 'corner' },
        { id: uid('a'), x: w, y: h / 2, inX: w, inY: h / 2, outX: w, outY: h / 2, mode: 'corner' },
      ],
    };
  }

  if (node.type === 'polygon') {
    return { closed: true, anchors: buildRegularPolygonAnchors(w, h, node.sides || 6) };
  }

  if (node.type === 'star') {
    const points = Math.max(3, node.pointsCount || 5);
    const innerRatio = clamp(node.innerRadius ?? 0.44, 0.15, 0.9);
    const rx = w / 2;
    const ry = h / 2;
    const anchors: PathAnchor[] = [];
    for (let i = 0; i < points * 2; i++) {
      const rFactor = i % 2 === 0 ? 1 : innerRatio;
      const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
      const px = rx + Math.cos(angle) * rx * rFactor;
      const py = ry + Math.sin(angle) * ry * rFactor;
      anchors.push({ id: uid('a'), x: px, y: py, inX: px, inY: py, outX: px, outY: py, mode: 'corner' });
    }
    return { closed: true, anchors };
  }

  if (node.type === 'blob') {
    return { closed: true, anchors: generateBlobAnchors(w, h, 7) };
  }

  // Canonical 4-point rectangle path (cornerRadius applied cleanly by anchorsToPathD)
  return {
    closed: true,
    anchors: [
      { id: uid('a'), x: 0, y: 0, inX: 0, inY: 0, outX: 0, outY: 0, mode: 'corner' },
      { id: uid('a'), x: w, y: 0, inX: w, inY: 0, outX: w, outY: 0, mode: 'corner' },
      { id: uid('a'), x: w, y: h, inX: w, inY: h, outX: w, outY: h, mode: 'corner' },
      { id: uid('a'), x: 0, y: h, inX: 0, inY: h, outX: 0, outY: h, mode: 'corner' },
    ],
  };
}

/**
 * Generates smooth organic metaball blob anchors inside w x h.
 */
export function generateBlobAnchors(w: number, h: number, lobes = 6, seed = 1.7): PathAnchor[] {
  const rx = w / 2;
  const ry = h / 2;
  const pts: Point2D[] = [];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    const wave = 0.78 + 0.22 * Math.sin(a * 2 + seed) * Math.cos(a * 3 - seed * 0.5);
    pts.push({
      x: rx + Math.cos(a) * rx * wave,
      y: ry + Math.sin(a) * ry * wave,
    });
  }
  return fitCatmullRomAnchors(pts, true);
}

/**
 * Curvature Pen Solver: converts a sequence of points into smooth cubic Bezier PathAnchors.
 */
export function fitCatmullRomAnchors(points: Point2D[], closed: boolean, tension = 0.28): PathAnchor[] {
  const n = points.length;
  if (n === 0) return [];
  if (n === 1) {
    const p = points[0];
    return [{ id: uid('a'), x: p.x, y: p.y, inX: p.x, inY: p.y, outX: p.x, outY: p.y, mode: 'smooth' }];
  }

  return points.map((p, i) => {
    const prev = points[(i - 1 + n) % n];
    const next = points[(i + 1) % n];

    if (!closed && (i === 0 || i === n - 1)) {
      const neighbor = i === 0 ? next : prev;
      const dx = (neighbor.x - p.x) * tension;
      const dy = (neighbor.y - p.y) * tension;
      return {
        id: uid('a'),
        x: p.x,
        y: p.y,
        inX: i === 0 ? p.x : p.x + dx,
        inY: i === 0 ? p.y : p.y + dy,
        outX: i === 0 ? p.x + dx : p.x,
        outY: i === 0 ? p.y + dy : p.y,
        mode: 'smooth',
      };
    }

    const dx = (next.x - prev.x) * tension;
    const dy = (next.y - prev.y) * tension;
    return {
      id: uid('a'),
      x: p.x,
      y: p.y,
      inX: p.x - dx,
      inY: p.y - dy,
      outX: p.x + dx,
      outY: p.y + dy,
      mode: 'smooth',
    };
  });
}

/**
 * Insert a new anchor along segment index (between anchors[segIdx] and anchors[nextIdx]) at t=0.5 using de Casteljau.
 */
export function insertAnchorAtSegment(anchors: PathAnchor[], segIdx: number, closed: boolean): PathAnchor[] {
  if (anchors.length < 2) return anchors;
  const nextIdx = (segIdx + 1) % anchors.length;
  if (!closed && segIdx >= anchors.length - 1) return anchors;

  const p0 = anchors[segIdx];
  const p3 = anchors[nextIdx];

  const x0 = p0.x, y0 = p0.y;
  const x1 = p0.outX, y1 = p0.outY;
  const x2 = p3.inX, y2 = p3.inY;
  const x3 = p3.x, y3 = p3.y;

  const t = 0.5;
  const q0x = lerp(x0, x1, t), q0y = lerp(y0, y1, t);
  const q1x = lerp(x1, x2, t), q1y = lerp(y1, y2, t);
  const q2x = lerp(x2, x3, t), q2y = lerp(y2, y3, t);

  const r0x = lerp(q0x, q1x, t), r0y = lerp(q0y, q1y, t);
  const r1x = lerp(q1x, q2x, t), r1y = lerp(q1y, q2y, t);

  const mx = lerp(r0x, r1x, t), my = lerp(r0y, r1y, t);

  const updated = anchors.map((a) => ({ ...a }));
  updated[segIdx].outX = q0x;
  updated[segIdx].outY = q0y;
  updated[nextIdx].inX = q2x;
  updated[nextIdx].inY = q2y;

  const newAnchor: PathAnchor = {
    id: uid('a'),
    x: mx,
    y: my,
    inX: r0x,
    inY: r0y,
    outX: r1x,
    outY: r1y,
    mode: 'smooth',
  };

  updated.splice(segIdx + 1, 0, newAnchor);
  return updated;
}

/**
 * Sample a cubic bezier curve into polyline points.
 */
function sampleCubic(p0: Point2D, p1: Point2D, p2: Point2D, p3: Point2D, steps = 12): Point2D[] {
  const pts: Point2D[] = [];
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;
    pts.push({
      x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
      y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y,
    });
  }
  return pts;
}

/**
 * Transform a local point inside a SceneNode into world canvas space.
 */
export function localToWorld(node: SceneNode, pt: Point2D): Point2D {
  const cx = node.width / 2;
  const cy = node.height / 2;
  const sx = (pt.x - cx) * (node.scaleX ?? 1);
  const sy = (pt.y - cy) * (node.scaleY ?? 1);
  const rad = degToRad(node.rotation || 0);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: node.x + cx + sx * cos - sy * sin,
    y: node.y + cy + sx * sin + sy * cos,
  };
}

/**
 * Convert any closed SceneNode to a world-space polygon for boolean Pathfinder ops.
 */
export function nodeToWorldPolygon(node: SceneNode): Point2D[] {
  const { anchors, closed } = nodeToAnchors(node);
  if (!closed || anchors.length < 2) return [];
  const poly: Point2D[] = [];
  for (let i = 0; i < anchors.length; i++) {
    const curr = anchors[i];
    const next = anchors[(i + 1) % anchors.length];
    const isLine =
      Math.abs(curr.outX - curr.x) < 0.05 &&
      Math.abs(curr.outY - curr.y) < 0.05 &&
      Math.abs(next.inX - next.x) < 0.05 &&
      Math.abs(next.inY - next.y) < 0.05;
    if (isLine) {
      poly.push(localToWorld(node, { x: curr.x, y: curr.y }));
    } else {
      const sampled = sampleCubic(
        { x: curr.x, y: curr.y },
        { x: curr.outX, y: curr.outY },
        { x: next.inX, y: next.inY },
        { x: next.x, y: next.y },
        12
      );
      for (const s of sampled) {
        poly.push(localToWorld(node, s));
      }
    }
  }
  return ensureCCW(poly);
}

function signedArea(poly: Point2D[]): number {
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

function ensureCCW(poly: Point2D[]): Point2D[] {
  if (poly.length < 3) return poly;
  // In screen space (Y down), positive signedArea means clockwise visually, negative means CCW visually.
  // We standardize on signedArea > 0 so "left" of edge A->B is consistently interior.
  return signedArea(poly) < 0 ? [...poly].reverse() : poly;
}

function pointInPolygon(pt: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect = yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

interface Seg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

function segmentIntersectionT(a: Seg, b: Seg): { ta: number; tb: number } | null {
  const dax = a.bx - a.ax;
  const day = a.by - a.ay;
  const dbx = b.bx - b.ax;
  const dby = b.by - b.ay;
  const denom = dax * dby - day * dbx;
  if (Math.abs(denom) < 1e-9) return null;
  const qpx = b.ax - a.ax;
  const qpy = b.ay - a.ay;
  const ta = (qpx * dby - qpy * dbx) / denom;
  const tb = (qpx * day - qpy * dax) / denom;
  if (ta >= -1e-6 && ta <= 1 + 1e-6 && tb >= -1e-6 && tb <= 1 + 1e-6) {
    return { ta: clamp(ta, 0, 1), tb: clamp(tb, 0, 1) };
  }
  return null;
}

function splitPolygonSegments(primary: Seg[], other: Seg[]): Seg[] {
  const out: Seg[] = [];
  for (const s of primary) {
    const ts = [0, 1];
    for (const o of other) {
      const hit = segmentIntersectionT(s, o);
      if (hit && hit.ta > 1e-4 && hit.ta < 1 - 1e-4) {
        ts.push(hit.ta);
      }
    }
    ts.sort((x, y) => x - y);
    const uniqueTs: number[] = [ts[0]];
    for (let i = 1; i < ts.length; i++) {
      if (ts[i] - uniqueTs[uniqueTs.length - 1] > 1e-4) {
        uniqueTs.push(ts[i]);
      }
    }
    for (let i = 0; i < uniqueTs.length - 1; i++) {
      const t0 = uniqueTs[i];
      const t1 = uniqueTs[i + 1];
      const ax = lerp(s.ax, s.bx, t0);
      const ay = lerp(s.ay, s.by, t0);
      const bx = lerp(s.ax, s.bx, t1);
      const by = lerp(s.ay, s.by, t1);
      if (Math.hypot(bx - ax, by - ay) > 1e-3) {
        out.push({ ax, ay, bx, by });
      }
    }
  }
  return out;
}

function evalOp(inA: boolean, inB: boolean, op: BooleanOp): boolean {
  switch (op) {
    case 'union':
      return inA || inB;
    case 'subtract':
      return inA && !inB;
    case 'intersect':
      return inA && inB;
    case 'exclude':
      return inA !== inB;
  }
}

/**
 * Execute a Pathfinder Boolean operation on two SceneNodes and return a new editable vector path node.
 */
export function performBooleanOp(nodeA: SceneNode, nodeB: SceneNode, op: BooleanOp): SceneNode | null {
  const polyA = nodeToWorldPolygon(nodeA);
  const polyB = nodeToWorldPolygon(nodeB);
  if (polyA.length < 3 || polyB.length < 3) return null;

  const segsA: Seg[] = polyA.map((p, i) => ({
    ax: p.x,
    ay: p.y,
    bx: polyA[(i + 1) % polyA.length].x,
    by: polyA[(i + 1) % polyA.length].y,
  }));
  const segsB: Seg[] = polyB.map((p, i) => ({
    ax: p.x,
    ay: p.y,
    bx: polyB[(i + 1) % polyB.length].x,
    by: polyB[(i + 1) % polyB.length].y,
  }));

  const splitA = splitPolygonSegments(segsA, segsB);
  const splitB = splitPolygonSegments(segsB, segsA);

  const kept: Seg[] = [];
  const allSegs = [...splitA, ...splitB];

  for (const s of allSegs) {
    const mx = (s.ax + s.bx) / 2;
    const my = (s.ay + s.by) / 2;
    const dx = s.bx - s.ax;
    const dy = s.by - s.ay;
    const len = Math.hypot(dx, dy);
    if (len < 1e-4) continue;
    // Normal pointing to the left of directed edge (in +Y down screen space, left is (+dy, -dx) or (-dy, +dx)):
    // For ensureCCW (signedArea > 0), interior is on the (-dy, dx) side.
    const nx = (-dy / len) * 0.15;
    const ny = (dx / len) * 0.15;

    const leftPt = { x: mx + nx, y: my + ny };
    const rightPt = { x: mx - nx, y: my - ny };

    const leftRes = evalOp(pointInPolygon(leftPt, polyA), pointInPolygon(leftPt, polyB), op);
    const rightRes = evalOp(pointInPolygon(rightPt, polyA), pointInPolygon(rightPt, polyB), op);

    if (leftRes !== rightRes) {
      const directed = leftRes ? s : { ax: s.bx, ay: s.by, bx: s.ax, by: s.ay };
      // Deduplicate nearly identical segments
      const dup = kept.some(
        (k) =>
          (Math.hypot(k.ax - directed.ax, k.ay - directed.ay) < 0.2 &&
            Math.hypot(k.bx - directed.bx, k.by - directed.by) < 0.2) ||
          (Math.hypot(k.ax - directed.bx, k.ay - directed.by) < 0.2 &&
            Math.hypot(k.bx - directed.ax, k.by - directed.ay) < 0.2)
      );
      if (!dup) kept.push(directed);
    }
  }

  if (kept.length < 3) return null;

  // Chain kept segments into closed loop(s), pick largest outer loop
  const used = new Array(kept.length).fill(false);
  const loops: Point2D[][] = [];

  for (let i = 0; i < kept.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    const loop: Point2D[] = [{ x: kept[i].ax, y: kept[i].ay }, { x: kept[i].bx, y: kept[i].by }];
    let guard = 0;
    while (guard++ < kept.length + 2) {
      const tail = loop[loop.length - 1];
      if (Math.hypot(tail.x - loop[0].x, tail.y - loop[0].y) < 0.8 && loop.length > 3) {
        loop.pop();
        break;
      }
      let bestIdx = -1;
      let bestDist = 1.5;
      for (let j = 0; j < kept.length; j++) {
        if (used[j]) continue;
        const d = Math.hypot(kept[j].ax - tail.x, kept[j].ay - tail.y);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = j;
        }
      }
      if (bestIdx === -1) break;
      used[bestIdx] = true;
      loop.push({ x: kept[bestIdx].bx, y: kept[bestIdx].by });
    }
    if (loop.length >= 3) {
      loops.push(loop);
    }
  }

  if (loops.length === 0) return null;

  // Pick loop with largest absolute area and simplify collinear vertices
  loops.sort((a, b) => Math.abs(signedArea(b)) - Math.abs(signedArea(a)));
  const rawLoop = simplifyPolygon(loops[0], 0.35);

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of rawLoop) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const width = Math.max(4, maxX - minX);
  const height = Math.max(4, maxY - minY);

  const anchors: PathAnchor[] = rawLoop.map((p) => {
    const lx = p.x - minX;
    const ly = p.y - minY;
    return { id: uid('a'), x: lx, y: ly, inX: lx, inY: ly, outX: lx, outY: ly, mode: 'corner' };
  });

  const opLabel = op.charAt(0).toUpperCase() + op.slice(1);
  return {
    ...nodeA,
    id: uid('path'),
    name: `${opLabel} Path`,
    type: 'path',
    x: minX,
    y: minY,
    width,
    height,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    anchors,
    closed: true,
    keyframes: {},
  };
}

function simplifyPolygon(pts: Point2D[], tolerance: number): Point2D[] {
  if (pts.length <= 4) return pts;
  const out: Point2D[] = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const curr = pts[i];
    const next = pts[(i + 1) % pts.length];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-4) continue;
    const dist = Math.abs((curr.x - prev.x) * dy - (curr.y - prev.y) * dx) / len;
    if (dist > tolerance) {
      out.push(curr);
    }
  }
  return out.length >= 3 ? out : pts;
}

/**
 * Per-Tool Snapping + Smart Guides with distance readouts.
 */
export interface SnapResult {
  x: number;
  y: number;
  guides: SmartGuide[];
  snappedLabel: string | null;
}

export function computeSnap(
  targetBox: { x: number; y: number; width: number; height: number },
  otherNodes: SceneNode[],
  artboard: Artboard,
  tool: ToolId,
  opts: { snapToGrid: boolean; snapToPixel: boolean; smartGuides: boolean; gridSpacing?: number }
): SnapResult {
  const grid = opts.gridSpacing || 8;
  let x = targetBox.x;
  let y = targetBox.y;
  const w = targetBox.width;
  const h = targetBox.height;
  const guides: SmartGuide[] = [];
  let snappedLabel: string | null = null;
  const threshold = 6;

  // 1. Pen tool snaps primarily to existing anchors on other nodes
  if ((tool === 'pen' || tool === 'curvature_pen' || tool === 'direct_select') && opts.smartGuides) {
    let bestAnchorDist = 9;
    let anchorHit: Point2D | null = null;
    for (const n of otherNodes) {
      if (!n.visible) continue;
      const { anchors } = nodeToAnchors(n);
      for (const a of anchors) {
        const wp = localToWorld(n, { x: a.x, y: a.y });
        const d = Math.hypot(wp.x - x, wp.y - y);
        if (d < bestAnchorDist) {
          bestAnchorDist = d;
          anchorHit = wp;
        }
      }
    }
    if (anchorHit) {
      x = anchorHit.x;
      y = anchorHit.y;
      guides.push({
        id: 'anchor-snap',
        orientation: 'vertical',
        position: x,
        start: y - 12,
        end: y + 12,
        label: 'Anchor',
      });
      return { x, y, guides, snappedLabel: 'Snapped to Anchor' };
    }
  }

  // 2. Smart Guides (edges, centers, equal spacing)
  if (opts.smartGuides) {
    const targetLeft = x;
    const targetCenter = x + w / 2;
    const targetRight = x + w;
    const targetTop = y;
    const targetMiddle = y + h / 2;
    const targetBottom = y + h;

    const candidatesX: { val: number; pos: number; label: string; minY: number; maxY: number }[] = [
      { val: artboard.x + artboard.width / 2, pos: artboard.x + artboard.width / 2, label: 'Artboard Center', minY: artboard.y, maxY: artboard.y + artboard.height },
      { val: artboard.x, pos: artboard.x, label: 'Artboard Left', minY: artboard.y, maxY: artboard.y + artboard.height },
      { val: artboard.x + artboard.width, pos: artboard.x + artboard.width, label: 'Artboard Right', minY: artboard.y, maxY: artboard.y + artboard.height },
    ];
    const candidatesY: { val: number; pos: number; label: string; minX: number; maxX: number }[] = [
      { val: artboard.y + artboard.height / 2, pos: artboard.y + artboard.height / 2, label: 'Artboard Middle', minX: artboard.x, maxX: artboard.x + artboard.width },
      { val: artboard.y, pos: artboard.y, label: 'Artboard Top', minX: artboard.x, maxX: artboard.x + artboard.width },
      { val: artboard.y + artboard.height, pos: artboard.y + artboard.height, label: 'Artboard Bottom', minX: artboard.x, maxX: artboard.x + artboard.width },
    ];

    for (const n of otherNodes) {
      if (!n.visible) continue;
      const nl = n.x;
      const nc = n.x + n.width / 2;
      const nr = n.x + n.width;
      const nt = n.y;
      const nm = n.y + n.height / 2;
      const nb = n.y + n.height;
      const minY = Math.min(targetTop, nt);
      const maxY = Math.max(targetBottom, nb);
      const minX = Math.min(targetLeft, nl);
      const maxX = Math.max(targetRight, nr);

      candidatesX.push({ val: nl, pos: nl, label: 'Edge', minY, maxY });
      candidatesX.push({ val: nc, pos: nc, label: 'Center', minY, maxY });
      candidatesX.push({ val: nr, pos: nr, label: 'Edge', minY, maxY });

      candidatesY.push({ val: nt, pos: nt, label: 'Edge', minX, maxX });
      candidatesY.push({ val: nm, pos: nm, label: 'Middle', minX, maxX });
      candidatesY.push({ val: nb, pos: nb, label: 'Edge', minX, maxX });
    }

    let bestDx = threshold;
    let snapOffsetX = 0;
    let bestGuideX: SmartGuide | null = null;

    for (const c of candidatesX) {
      for (const [edgeVal, edgeName] of [
        [targetLeft, 'L'],
        [targetCenter, 'C'],
        [targetRight, 'R'],
      ] as const) {
        const diff = c.val - edgeVal;
        if (Math.abs(diff) < Math.abs(bestDx)) {
          bestDx = diff;
          snapOffsetX = diff;
          bestGuideX = {
            id: `gx-${c.pos}`,
            orientation: 'vertical',
            position: c.pos,
            start: c.minY,
            end: c.maxY,
            label: `${c.label} (${edgeName})`,
          };
        }
      }
    }

    let bestDy = threshold;
    let snapOffsetY = 0;
    let bestGuideY: SmartGuide | null = null;

    for (const c of candidatesY) {
      for (const [edgeVal, edgeName] of [
        [targetTop, 'T'],
        [targetMiddle, 'M'],
        [targetBottom, 'B'],
      ] as const) {
        const diff = c.val - edgeVal;
        if (Math.abs(diff) < Math.abs(bestDy)) {
          bestDy = diff;
          snapOffsetY = diff;
          bestGuideY = {
            id: `gy-${c.pos}`,
            orientation: 'horizontal',
            position: c.pos,
            start: c.minX,
            end: c.maxX,
            label: `${c.label} (${edgeName})`,
          };
        }
      }
    }

    if (bestGuideX) {
      x += snapOffsetX;
      guides.push(bestGuideX);
      snappedLabel = bestGuideX.label || 'Aligned';
    }
    if (bestGuideY) {
      y += snapOffsetY;
      guides.push(bestGuideY);
      snappedLabel = bestGuideY.label || 'Aligned';
    }

    // Equal-spacing distance readout to nearest horizontal/vertical neighbor
    const sortedX = [...otherNodes].filter((n) => n.visible).sort((a, b) => a.x - b.x);
    for (let i = 0; i < sortedX.length - 1; i++) {
      const a = sortedX[i];
      const b = sortedX[i + 1];
      const gap = b.x - (a.x + a.width);
      if (gap > 4 && gap < 160) {
        const expectedRightX = b.x + b.width + gap;
        if (Math.abs(x - expectedRightX) < threshold && !bestGuideX) {
          x = expectedRightX;
          guides.push({
            id: 'eq-gap-x',
            orientation: 'horizontal',
            position: y + h / 2,
            start: b.x + b.width,
            end: x,
            label: `${Math.round(gap)}pt`,
          });
          snappedLabel = `Equal spacing · ${Math.round(gap)}pt`;
        }
      }
    }
  }

  // 3. Grid snap (if no smart guide overrode that axis)
  if (opts.snapToGrid) {
    const hasGx = guides.some((g) => g.orientation === 'vertical');
    const hasGy = guides.some((g) => g.orientation === 'horizontal');
    if (!hasGx) x = Math.round(x / grid) * grid;
    if (!hasGy) y = Math.round(y / grid) * grid;
  }

  // 4. Pixel snap
  if (opts.snapToPixel) {
    x = Math.round(x);
    y = Math.round(y);
  }

  return { x, y, guides, snappedLabel };
}

/**
 * Snap angle to 15-degree increments for transforms.
 */
export function snapAngle15(deg: number): number {
  const snapped = Math.round(deg / 15) * 15;
  return Math.abs(deg - snapped) <= 5 ? snapped : Math.round(deg * 10) / 10;
}

/**
 * Convert FillValue to CSS/SVG paint string (with gradient ID reference helper).
 */
export function fillToCss(fill: SceneNode['fill']): string {
  if (typeof fill === 'string') return fill;
  return `linear-gradient(${fill.angle}deg, ${fill.stops[0].color}, ${fill.stops[1].color})`;
}
