// True vector extraction: turn PDF / legacy Illustrator (.ai) content into
// plain SVG paths so the editor can import real, editable shapes.
// No DOM deps: node-testable. pdf.js is loaded dynamically by the caller.
import { PathAnchor } from '../types';
import { uid } from './vectorMath';

export interface ExtractedVector {
  svg: string | null;
  shapeCount: number;
  skipped: string[];
}

const TARGET = 720;
const SHAPE_CAP = 2500;

function toHex(r: number, g: number, b: number): string {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)))
    .toString(16).padStart(2, '0');
  return `#${f(r)}${f(g)}${f(b)}`;
}

function cmykToHex(c: number, m: number, y: number, k: number): string {
  return toHex((1 - c) * (1 - k), (1 - m) * (1 - k), (1 - y) * (1 - k));
}

/** pdf.js operator-list colors arrive as css strings ("#2fa98c") or raw components. */
function pdfColor(args: unknown[], fallback: string | null): string | null {
  const a0 = args[0];
  if (typeof a0 === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(a0)) {
    if (a0.length === 4) return `#${a0[1]}${a0[1]}${a0[2]}${a0[2]}${a0[3]}${a0[3]}`;
    return a0.slice(0, 7);
  }
  const n = args.map((v) => (typeof v === 'number' ? v : parseFloat(String(v))));
  if (n.length >= 3 && n.every((v) => Number.isFinite(v))) return toHex(n[0], n[1], n[2]);
  if (n.length === 1 && Number.isFinite(n[0])) return toHex(n[0], n[0], n[0]);
  if (n.length === 4 && n.every((v) => Number.isFinite(v))) return cmykToHex(n[0], n[1], n[2], n[3]);
  return fallback;
}

function arrLike(v: unknown): number[] {
  if (Array.isArray(v)) return v as number[];
  if (v && typeof v === 'object') return Object.values(v as Record<string, number>);
  return typeof v === 'number' ? [v] : [];
}

function applyMatrix(m: number[], x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

function matMul(n: number[], m: number[]): number[] {
  return [
    n[0] * m[0] + n[1] * m[2],
    n[0] * m[1] + n[1] * m[3],
    n[2] * m[0] + n[3] * m[2],
    n[2] * m[1] + n[3] * m[3],
    n[0] * m[4] + n[2] * m[5] + n[4],
    n[1] * m[4] + n[3] * m[5] + n[5],
  ];
}

interface Seg { t: 'M' | 'L' | 'C' | 'Z'; p: [number, number][] }

/* ------------------------------------------------------------------ */
/* PDF (and PDF-compatible .ai) via the pdf.js operator list           */
/* ------------------------------------------------------------------ */

export function pdfOpsToSvg(
  fnArray: number[],
  argsArray: unknown[][],
  ops: Record<string, number>,
): ExtractedVector {
  const skipped = new Set<string>();
  let ctm = [1, 0, 0, 1, 0, 0];
  const stack: number[][] = [];
  let fill: string | null = null;
  let stroke: string | null = null;
  let lineWidth = 1;
  let subpaths: Seg[][] = [];
  let cur: Seg[] = [];
  let textRuns = 0;

  interface RawPdfShape { groups: Seg[][]; fill: string | null; stroke: string | null; evenOdd: boolean; sw: number }
  const shapes: RawPdfShape[] = [];

  const flush = (mode: 'fill' | 'stroke' | 'both', evenOdd = false) => {
    const all = cur.length ? [...subpaths, cur] : subpaths;
    subpaths = [];
    cur = [];
    if (all.length === 0) return;
    let anyPt = false;
    for (const sub of all) for (const seg of sub) for (const p of seg.p) if (p.length) anyPt = true;
    if (!anyPt) return;
    const sw = lineWidth * Math.sqrt(Math.abs(ctm[0] * ctm[3] - ctm[1] * ctm[2]));
    shapes.push({
      groups: all,
      fill: mode === 'stroke' ? null : fill,
      stroke: mode === 'fill' ? null : stroke,
      evenOdd,
      sw,
    });
  };

  for (let i = 0; i < fnArray.length; i++) {
    const fn = fnArray[i];
    const args = argsArray[i] || [];
    switch (fn) {
      case ops.save: stack.push([...ctm]); break;
      case ops.restore: ctm = stack.pop() || [1, 0, 0, 1, 0, 0]; break;
      case ops.transform: {
        const [a, b, c, d, e, f] = args as number[];
        ctm = matMul([a, b, c, d, e, f], ctm);
        break;
      }
      case ops.setFillRGBColor: fill = pdfColor(args, fill); break;
      case ops.setStrokeRGBColor: stroke = pdfColor(args, stroke); break;
      case ops.setFillGray: fill = pdfColor(args, fill); break;
      case ops.setStrokeGray: stroke = pdfColor(args, stroke); break;
      case ops.setFillCMYKColor: fill = pdfColor(args, fill); break;
      case ops.setStrokeCMYKColor: stroke = pdfColor(args, stroke); break;
      case ops.setLineWidth: lineWidth = (args as number[])[0] ?? lineWidth; break;
      case ops.setFillPattern:
        fill = null;
        skipped.add('pattern fills');
        break;
      case ops.constructPath: {
        // pdf.js v5: args = [paintOp, [drawData], minMax]; the paint op rides
        // inside the constructPath entry in operator lists. Every entry is one
        // self-contained path, so drop anything still pending first: clip and
        // no-op paths must never merge into the next painted shape.
        subpaths = [];
        cur = [];
        const raw = (args[1] as unknown[][])?.[0] ?? args[0];
        const drawOps = arrLike(raw);
        let j = 0;
        while (j < drawOps.length) {
          const op = drawOps[j++];
          if (op === 0) {
            const [x, y] = applyMatrix(ctm, drawOps[j++], drawOps[j++]);
            if (cur.length) { subpaths.push(cur); cur = []; }
            cur.push({ t: 'M', p: [[x, y]] });
          } else if (op === 1) {
            const [x, y] = applyMatrix(ctm, drawOps[j++], drawOps[j++]);
            cur.push({ t: 'L', p: [[x, y]] });
          } else if (op === 2) {
            const c1 = applyMatrix(ctm, drawOps[j++], drawOps[j++]);
            const c2 = applyMatrix(ctm, drawOps[j++], drawOps[j++]);
            const e = applyMatrix(ctm, drawOps[j++], drawOps[j++]);
            cur.push({ t: 'C', p: [c1, c2, e] });
          } else if (op === 3) {
            const c1 = applyMatrix(ctm, drawOps[j++], drawOps[j++]);
            const e = applyMatrix(ctm, drawOps[j++], drawOps[j++]);
            const lastSeg = cur.length ? cur[cur.length - 1] : null;
            const px = lastSeg && lastSeg.t !== 'Z' ? lastSeg.p[lastSeg.p.length - 1][0] : 0;
            const py = lastSeg && lastSeg.t !== 'Z' ? lastSeg.p[lastSeg.p.length - 1][1] : 0;
            cur.push({
              t: 'C',
              p: [
                [px + (c1[0] - px) * 2 / 3, py + (c1[1] - py) * 2 / 3],
                [e[0] + (c1[0] - e[0]) * 2 / 3, e[1] + (c1[1] - e[1]) * 2 / 3],
                e,
              ],
            });
          } else if (op === 4) {
            cur.push({ t: 'Z', p: [] });
          } else {
            skipped.add('path operators');
            j = drawOps.length;
          }
        }
        const paintOp = typeof args[0] === 'number' ? (args[0] as number) : -1;
        if (paintOp === ops.fill) flush('fill');
        else if (paintOp === ops.eoFill) flush('fill', true);
        else if (paintOp === ops.stroke) flush('stroke');
        else if (paintOp === ops.fillStroke || paintOp === ops.closeFillStroke) flush('both');
        else if (paintOp === ops.eoFillStroke) flush('both', true);
        else if (paintOp === ops.closeStroke) flush('stroke');
        break;
      }
      case ops.clip:
      case ops.eoClip:
        // Clip paths only constrain painting; they are never painted shapes.
        subpaths = [];
        cur = [];
        break;
      case ops.beginText: textRuns++; break;
      case ops.shadingFill:
        skipped.add('gradient fills');
        break;
      default:
        break;
    }
    if (shapes.length > SHAPE_CAP) break;
  }
  if (textRuns) skipped.add(`text (${textRuns} run${textRuns > 1 ? 's' : ''})`);

  if (shapes.length === 0 || shapes.length > SHAPE_CAP) {
    return { svg: null, shapeCount: shapes.length, skipped: [...skipped] };
  }

  // Shared bbox over all geometry, then one emit pass (flip when y-up space)
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let any = false;
  for (const sh of shapes) for (const g of sh.groups) for (const s of g) for (const p of s.p) {
    if (!p.length) continue;
    any = true;
    if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
    if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
  }
  if (!any) return { svg: null, shapeCount: 0, skipped: [...skipped] };
  const fy = (y: number) => minY + maxY - y; // operator space is y-up: flip for SVG
  const T = (x: number, y: number): [number, number] => [Number(x.toFixed(2)), Number(fy(y).toFixed(2))];

  const out: string[] = [];
  for (const sh of shapes) {
    let d = '';
    for (const g of sh.groups) {
      for (const seg of g) {
        if (seg.t === 'M') { const [x, y] = T(seg.p[0][0], seg.p[0][1]); d += `M ${x} ${y} `; }
        else if (seg.t === 'L') { const [x, y] = T(seg.p[0][0], seg.p[0][1]); d += `L ${x} ${y} `; }
        else if (seg.t === 'C') {
          const c1 = T(seg.p[0][0], seg.p[0][1]);
          const c2 = T(seg.p[1][0], seg.p[1][1]);
          const e = T(seg.p[2][0], seg.p[2][1]);
          d += `C ${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${e[0]} ${e[1]} `;
        } else if (seg.t === 'Z') d += 'Z ';
      }
    }
    if (!d.trim()) continue;
    const attrs = [
      `fill="${sh.fill ?? 'none'}"`,
      sh.evenOdd ? 'fill-rule="evenodd"' : '',
      `stroke="${sh.stroke ?? 'none'}"`,
      sh.stroke ? `stroke-width="${Math.max(0.5, sh.sw || 1).toFixed(2)}"` : '',
    ].filter(Boolean).join(' ');
    out.push(`<path d="${d.trim()}" ${attrs}/>`);
  }

  if (out.length === 0) {
    return { svg: null, shapeCount: 0, skipped: [...skipped] };
  }
  const vb = `${(maxX - minX).toFixed(1)} ${(maxY - minY).toFixed(1)}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vb}">${out.join('')}</svg>`;
  return { svg, shapeCount: out.length, skipped: [...skipped] };
}

export async function extractSvgFromPdfBuffer(buf: ArrayBuffer): Promise<ExtractedVector> {
  let pdfjs: any;
  try {
    pdfjs = await import('pdfjs-dist');
  } catch {
    pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs'); // environments without the modern build
  }
  try {
    const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
  } catch { /* no bundler worker url (tests / node): pdf.js falls back to a fake worker */ }
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
  const page = await doc.getPage(1);
  const ops = await page.getOperatorList();
  const named: Record<string, number> = {};
  for (const k of Object.keys(pdfjs.OPS)) named[k] = (pdfjs.OPS as Record<string, number>)[k];
  return pdfOpsToSvg(ops.fnArray, ops.argsArray, named);
}

/* ------------------------------------------------------------------ */
/* Legacy Illustrator (PostScript .ai / EPS)                            */
/* ------------------------------------------------------------------ */

type Pt = [number, number];

interface RawShape { groups: Seg[][]; fill: string | null; stroke: string | null; evenOdd: boolean }

export function extractSvgFromAiPostscript(text: string): ExtractedVector {
  const skipped = new Set<string>();
  let fill: string | null = null;
  let stroke: string | null = null;
  let lineWidth = 1;
  let curSegs: Seg[] = [];
  let pending: Seg[][] = [];
  let curPt: Pt | null = null;
  const shapes: RawShape[] = [];

  // Bounding box for the y-flip: header first, else measured from the geometry
  let bb: number[] | null = null;
  const hires = text.match(/%%HiResBoundingBox:\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)/);
  if (hires) bb = hires.slice(1).map(Number);
  else {
    const lo = text.match(/%%BoundingBox:\s*([-\d]+)\s+([-\d]+)\s+([-\d]+)\s+([-\d]+)/);
    if (lo) bb = lo.slice(1).map(Number);
  }

  const pushShape = (evenOdd: boolean, asStroke: boolean) => {
    const groups = [...pending, ...(curSegs.length ? [curSegs] : [])];
    pending = [];
    curSegs = [];
    curPt = null;
    if (!groups.length) return;
    shapes.push({
      groups,
      fill: asStroke ? null : fill,
      stroke: asStroke ? stroke : null,
      evenOdd,
    });
  };

  const numTok = (s: string) => /^[-+0-9.eE]+$/.test(s);

  for (const rawLine of text.split(/\r?\n/)) {
    if (shapes.length > SHAPE_CAP) break;
    const line = rawLine.trim();
    if (!line || line.startsWith('%')) continue;
    // A line is "<numbers...> <op>" or a bare op
    const m = line.match(/^(?:(.*?)\s+)?([A-Za-z*]{1,2})$/);
    if (!m) continue;
    const op = m[2];
    const parts = (m[1] || '').trim().split(/\s+/).filter(numTok).map(parseFloat);
    const last2 = parts.length >= 2 ? [parts[parts.length - 2], parts[parts.length - 1]] : null;
    const last4 = parts.length >= 4 ? parts.slice(-4) : null;
    const last6 = parts.length >= 6 ? parts.slice(-6) : null;
    switch (op) {
      case 'm':
        if (last2) {
          if (curSegs.length) { pending.push(curSegs); curSegs = []; }
          curPt = last2 as Pt;
          curSegs = [{ t: 'M', p: [curPt as Pt] }];
        }
        break;
      case 'l': case 'L':
        if (curPt && last2) { curSegs.push({ t: 'L', p: [last2 as Pt] }); curPt = last2 as Pt; }
        break;
      case 'c': case 'C':
        if (curPt && last6) {
          const q = last6 as number[];
          curSegs.push({ t: 'C', p: [[q[0], q[1]], [q[2], q[3]], [q[4], q[5]]] });
          curPt = [q[4], q[5]];
        }
        break;
      case 'v': case 'V':
        if (curPt && last4) {
          const q = last4 as number[];
          curSegs.push({ t: 'C', p: [[curPt[0], curPt[1]], [q[0], q[1]], [q[2], q[3]]] });
          curPt = [q[2], q[3]];
        }
        break;
      case 'y': case 'Y':
        if (curPt && last4) {
          const q = last4 as number[];
          curSegs.push({ t: 'C', p: [[q[0], q[1]], [q[2], q[3]], [q[2], q[3]]] });
          curPt = [q[2], q[3]];
        }
        break;
      case 'k': if (last4) fill = cmykToHex(last4[0], last4[1], last4[2], last4[3]); break;
      case 'K': if (last4) stroke = cmykToHex(last4[0], last4[1], last4[2], last4[3]); break;
      case 'Xa': if (parts.length >= 3) { const q = parts.slice(-3); fill = toHex(q[0], q[1], q[2]); } break;
      case 'XA': if (parts.length >= 3) { const q = parts.slice(-3); stroke = toHex(q[0], q[1], q[2]); } break;
      case 'g': if (parts.length >= 1) { const g = parts[parts.length - 1]; fill = toHex(g, g, g); } break;
      case 'G': if (parts.length >= 1) { const g = parts[parts.length - 1]; stroke = toHex(g, g, g); } break;
      case 'w': if (parts.length >= 1) lineWidth = parts[parts.length - 1]; break;
      case 'f': pushShape(false, false); break;
      case 'f*': pushShape(true, false); break;
      case 'S':
        if (curSegs.length) curSegs.push({ t: 'Z', p: [] });
        pushShape(false, true);
        break;
      case 's':
        if (curSegs.length) curSegs.push({ t: 'Z', p: [] });
        break;
      case 'u': case 'U': case '*u': case '*U':
        if (op === '*U' || op === 'U') { pending = []; curSegs = []; curPt = null; }
        break;
      default:
        skipped.add(`op ${op}`);
        break;
    }
  }

  // Transform every shape into SVG space in one pass (shared bbox + y-flip)
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  let any = false;
  for (const sh of shapes) for (const g of sh.groups) for (const s of g) for (const p of s.p) {
    any = true;
    if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
    if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
  }
  if (!any) bb = [0, 0, 1, 1];
  else if (!bb) bb = [minX, minY, maxX, maxY];
  const [bx0, by0, bx1, by1] = bb;
  const bw = Math.max(1, bx1 - bx0), bh = Math.max(1, by1 - by0);
  const s = Math.max(0.02, Math.min(3, TARGET / Math.max(bw, bh)));
  const VB_W = (bw * s).toFixed(1), VB_H = (bh * s).toFixed(1);
  const T = (x: number, y: number): Pt => [Number(((x - bx0) * s).toFixed(2)), Number(((by1 - y) * s).toFixed(2))];

  const out: string[] = [];
  for (const sh of shapes) {
    let d = '';
    for (const g of sh.groups) {
      for (const seg of g) {
        if (seg.t === 'M') { const [x, y] = T(seg.p[0][0], seg.p[0][1]); d += `M ${x} ${y} `; }
        else if (seg.t === 'L') { const [x, y] = T(seg.p[0][0], seg.p[0][1]); d += `L ${x} ${y} `; }
        else if (seg.t === 'C') {
          const c1 = T(seg.p[0][0], seg.p[0][1]);
          const c2 = T(seg.p[1][0], seg.p[1][1]);
          const e = T(seg.p[2][0], seg.p[2][1]);
          d += `C ${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${e[0]} ${e[1]} `;
        } else if (seg.t === 'Z') d += 'Z ';
      }
    }
    if (!d.trim()) continue;
    const attrs = [
      `fill="${sh.fill ?? 'none'}"`,
      sh.evenOdd ? 'fill-rule="evenodd"' : '',
      `stroke="${sh.stroke ?? 'none'}"`,
      sh.stroke ? `stroke-width="${Math.max(1, lineWidth * s).toFixed(2)}"` : '',
    ].filter(Boolean).join(' ');
    out.push(`<path d="${d.trim()}" ${attrs}/>`);
  }

  if (out.length === 0 || out.length > SHAPE_CAP) {
    return { svg: null, shapeCount: out.length, skipped: [...skipped] };
  }
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VB_W} ${VB_H}">${out.join('')}</svg>`, shapeCount: out.length, skipped: [...skipped] };
}

/* ------------------------------------------------------------------ */
/* SVG path d -> editor anchors                                        */
/* ------------------------------------------------------------------ */

/** Approximate one SVG arc as cubic beziers (endpoint-to-center form, spec F.6). */
function arcToCubicSegments(
  x1: number, y1: number, rxIn: number, ryIn: number, phiDeg: number, largeArc: number, sweep: number, x2: number, y2: number,
): { c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number }[] {
  const segs: { c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number }[] = [];
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0 || (x1 === x2 && y1 === y2)) {
    segs.push({ c1x: x1, c1y: y1, c2x: x2, c2y: y2, x: x2, y: y2 });
    return segs;
  }
  const phi = (phiDeg * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const dx2 = (x1 - x2) / 2;
  const dy2 = (y1 - y2) / 2;
  const x1p = cosPhi * dx2 + sinPhi * dy2;
  const y1p = -sinPhi * dx2 + cosPhi * dy2;
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) {
    const s = Math.sqrt(lambda);
    rx *= s;
    ry *= s;
  }
  const sign = largeArc !== sweep ? 1 : -1;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const co = den > 0 ? sign * Math.sqrt(Math.max(0, (rx * rx * ry * ry - den) / den)) : 0;
  const cxp = (co * rx * y1p) / ry;
  const cyp = (-co * ry * x1p) / rx;
  const ccx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
  const ccy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;
  const theta1 = Math.atan2((y1p - cyp) / ry, (x1p - cxp) / rx);
  const theta2 = Math.atan2((-y1p - cyp) / ry, (-x1p - cxp) / rx);
  let dTheta = theta2 - theta1;
  if (!sweep && dTheta > 0) dTheta -= 2 * Math.PI;
  else if (sweep && dTheta < 0) dTheta += 2 * Math.PI;
  const nSegs = Math.max(1, Math.ceil(Math.abs(dTheta) / (Math.PI / 2)));
  const delta = dTheta / nSegs;
  const t = (4 / 3) * Math.tan(delta / 4);
  for (let k = 0; k < nSegs; k++) {
    const th1 = theta1 + k * delta;
    const th2 = th1 + delta;
    const px1 = ccx + rx * Math.cos(th1) * cosPhi - ry * Math.sin(th1) * sinPhi;
    const py1 = ccy + rx * Math.cos(th1) * sinPhi + ry * Math.sin(th1) * cosPhi;
    const px2 = ccx + rx * Math.cos(th2) * cosPhi - ry * Math.sin(th2) * sinPhi;
    const py2 = ccy + rx * Math.cos(th2) * sinPhi + ry * Math.sin(th2) * cosPhi;
    const d1x = (-rx * Math.sin(th1) * cosPhi - ry * Math.cos(th1) * sinPhi) * t;
    const d1y = (-rx * Math.sin(th1) * sinPhi + ry * Math.cos(th1) * cosPhi) * t;
    const d2x = (-rx * Math.sin(th2) * cosPhi - ry * Math.cos(th2) * sinPhi) * t;
    const d2y = (-rx * Math.sin(th2) * sinPhi + ry * Math.cos(th2) * cosPhi) * t;
    segs.push({ c1x: px1 + d1x, c1y: py1 + d1y, c2x: px2 - d2x, c2y: py2 - d2y, x: px2, y: py2 });
  }
  return segs;
}

export function svgPathDToAnchors(d: string): { anchors: PathAnchor[]; closed: boolean; skippedArcs: number } {
  const anchors: PathAnchor[] = [];
  let closed = false;
  let skippedArcs = 0;
  const tokens = d.match(/[a-zA-Z]|[-+]?[0-9]*\.?[0-9]+(?:[eE][-+]?[0-9]+)?/g) || [];
  let i = 0;
  let cx = 0, cy = 0, sx = 0, sy = 0;
  let cmd = '';
  const addAnchor = (x: number, y: number, gap: boolean) => {
    const a: PathAnchor = { id: uid('a'), x, y, inX: x, inY: y, outX: x, outY: y, mode: 'corner' };
    if (gap) a.gap = true;
    anchors.push(a);
    return a;
  };
  const nextNums = (n: number): number[] => {
    const out: number[] = [];
    while (out.length < n && i < tokens.length && /^[-+0-9.eE]/.test(tokens[i])) {
      out.push(parseFloat(tokens[i])); i++;
    }
    return out;
  };
  const relPt = (v: number, isX: boolean) => (rel ? (isX ? cx + v : cy + v) : v);
  let rel = false;
  let lastQCtrl: { x: number; y: number } | null = null;

  while (i < tokens.length) {
    const t = tokens[i];
    if (/[a-zA-Z]/.test(t)) { cmd = t; i++; }
    rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === 'M') {
      const n = nextNums(2);
      if (n.length < 2) break;
      const px = relPt(n[0], true), py = relPt(n[1], false);
      addAnchor(px, py, anchors.length > 0);
      sx = px; sy = py; cx = px; cy = py;
      lastQCtrl = null;
      cmd = rel ? 'l' : 'L';
    } else if (C === 'L') {
      const n = nextNums(2);
      if (n.length < 2) break;
      const px = relPt(n[0], true), py = relPt(n[1], false);
      addAnchor(px, py, false);
      cx = px; cy = py;
      lastQCtrl = null;
    } else if (C === 'H') {
      const n = nextNums(1);
      if (n.length < 1) break;
      const px = relPt(n[0], true);
      addAnchor(px, cy, false);
      cx = px;
      lastQCtrl = null;
    } else if (C === 'V') {
      const n = nextNums(1);
      if (n.length < 1) break;
      const py = relPt(n[0], false);
      addAnchor(cx, py, false);
      cy = py;
      lastQCtrl = null;
    } else if (C === 'C') {
      const n = nextNums(6);
      if (n.length < 6) break;
      const x1 = relPt(n[0], true), y1 = relPt(n[1], false);
      const x2 = relPt(n[2], true), y2 = relPt(n[3], false);
      const px = relPt(n[4], true), py = relPt(n[5], false);
      const prev = anchors[anchors.length - 1];
      if (prev) { prev.outX = x1; prev.outY = y1; prev.mode = 'smooth'; }
      const a = addAnchor(px, py, false);
      a.inX = x2; a.inY = y2; a.mode = 'smooth';
      cx = px; cy = py;
      lastQCtrl = null;
    } else if (C === 'S') {
      const n = nextNums(4);
      if (n.length < 4) break;
      const prev = anchors[anchors.length - 1];
      const x1 = prev ? 2 * prev.x - prev.outX : cx;
      const y1 = prev ? 2 * prev.y - prev.outY : cy;
      const x2 = relPt(n[0], true), y2 = relPt(n[1], false);
      const px = relPt(n[2], true), py = relPt(n[3], false);
      if (prev) { prev.outX = x1; prev.outY = y1; prev.mode = 'smooth'; }
      const a = addAnchor(px, py, false);
      a.inX = x2; a.inY = y2; a.mode = 'smooth';
      cx = px; cy = py;
      lastQCtrl = null;
    } else if (C === 'Q') {
      const n = nextNums(4);
      if (n.length < 4) break;
      const qx = relPt(n[0], true), qy = relPt(n[1], false);
      const px = relPt(n[2], true), py = relPt(n[3], false);
      const c1x = cx + (qx - cx) * 2 / 3, c1y = cy + (qy - cy) * 2 / 3;
      const c2x = px + (qx - px) * 2 / 3, c2y = py + (qy - py) * 2 / 3;
      lastQCtrl = { x: qx, y: qy };
      const prev = anchors[anchors.length - 1];
      if (prev) { prev.outX = c1x; prev.outY = c1y; prev.mode = 'smooth'; }
      const a = addAnchor(px, py, false);
      a.inX = c2x; a.inY = c2y; a.mode = 'smooth';
      cx = px; cy = py;
    } else if (C === 'T') {
      const n = nextNums(2);
      if (n.length < 2) break;
      const px = relPt(n[0], true), py = relPt(n[1], false);
      const qx: number = lastQCtrl ? 2 * cx - lastQCtrl.x : cx;
      const qy: number = lastQCtrl ? 2 * cy - lastQCtrl.y : cy;
      const c1x = cx + (qx - cx) * 2 / 3, c1y = cy + (qy - cy) * 2 / 3;
      const c2x = px + (qx - px) * 2 / 3, c2y = py + (qy - py) * 2 / 3;
      const prev = anchors[anchors.length - 1];
      if (prev) { prev.outX = c1x; prev.outY = c1y; prev.mode = 'smooth'; }
      const a = addAnchor(px, py, false);
      a.inX = c2x; a.inY = c2y; a.mode = 'smooth';
      lastQCtrl = { x: qx, y: qy };
      cx = px; cy = py;
    } else if (C === 'A') {
      const n = nextNums(7);
      if (n.length < 7) break;
      const ex = rel ? cx + n[5] : n[5];
      const ey = rel ? cy + n[6] : n[6];
      const segs = arcToCubicSegments(cx, cy, n[0], n[1], n[2], n[3], n[4], ex, ey);
      for (const s of segs) {
        const prev = anchors[anchors.length - 1];
        if (prev) { prev.outX = s.c1x; prev.outY = s.c1y; prev.mode = 'smooth'; }
        const a = addAnchor(s.x, s.y, false);
        a.inX = s.c2x; a.inY = s.c2y; a.mode = 'smooth';
      }
      cx = ex; cy = ey;
      lastQCtrl = null;
    } else if (C === 'Z') {
      const last = anchors[anchors.length - 1];
      if (last) last.close = true;
      closed = true;
      cx = sx; cy = sy;
      lastQCtrl = null;
    } else {
      i++;
    }
  }
  return { anchors, closed, skippedArcs };
}
