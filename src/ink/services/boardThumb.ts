/**
 * Board thumbnail renderer for the phone boards list and board detail well.
 * Draws a real mini-render of the board's nodes onto a small canvas and
 * returns a PNG dataURL. Approximate on purpose (a thumb, not a poster), but
 * it always reflects the board's actual geometry and fills.
 * @license SPDX-License-Identifier: Apache-2.0
 */
import type { Artboard, SceneNode } from '../types';

export interface ThumbOptions {
  size?: number;
  bg?: string;
  dots?: string;
  dotPitch?: number;
  padding?: number;
}

function isColor(v: unknown): v is string {
  return typeof v === 'string' && (/^#|^rgb|^hsl|^rgba?/i.test(v)) && v !== 'transparent' && v !== 'none';
}

export function renderBoardThumb(nodes: SceneNode[], ab: Artboard, opts: ThumbOptions = {}): string {
  const size = opts.size ?? 120;
  const pad = opts.padding ?? 10;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  if (opts.bg) {
    ctx.fillStyle = opts.bg;
    ctx.fillRect(0, 0, size, size);
  }

  const inner = size - pad * 2;
  const s = Math.min(inner / Math.max(ab.width, 1), inner / Math.max(ab.height, 1));
  const offX = pad + (inner - ab.width * s) / 2 - ab.x * s;
  const offY = pad + (inner - ab.height * s) / 2 - ab.y * s;

  if (opts.dots) {
    ctx.fillStyle = opts.dots;
    const pitch = opts.dotPitch ?? 22;
    const pitchB = pitch / s;
    const r = 1.1 / s;
    for (let gx = ab.x; gx <= ab.x + ab.width; gx += pitchB) {
      for (let gy = ab.y; gy <= ab.y + ab.height; gy += pitchB) {
        ctx.beginPath();
        ctx.arc(offX + gx * s, offY + gy * s, Math.max(r, 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  for (const n of nodes) {
    if (n.visible === false) continue;
    const x = offX + n.x * s;
    const y = offY + n.y * s;
    const w = Math.max(n.width * s, 1);
    const h = Math.max(n.height * s, 1);
    ctx.save();
    ctx.globalAlpha = n.opacity ?? 1;
    const fill = isColor(n.fill) ? n.fill : null;
    const stroke = isColor(n.stroke) ? n.stroke : null;

    if (n.type === 'rect' || n.type === 'image' || n.type === 'card') {
      const r = Math.min((n.cornerRadius ?? 8) * s, w / 2, h / 2);
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, Math.max(r, 0));
      if (n.type === 'image') {
        ctx.fillStyle = fill || 'rgba(255,255,255,0.14)';
      } else {
        ctx.fillStyle = fill || 'rgba(255,255,255,0.10)';
      }
      ctx.fill();
      if (stroke && (n.strokeWidth ?? 0) > 0) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = Math.max((n.strokeWidth ?? 1) * s, 0.7);
        ctx.stroke();
      }
    } else if (n.type === 'ellipse') {
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke && (n.strokeWidth ?? 0) > 0) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = Math.max((n.strokeWidth ?? 1) * s, 0.7);
        ctx.stroke();
      }
    } else if (n.type === 'line') {
      ctx.beginPath();
      ctx.moveTo(x, y + h / 2);
      ctx.lineTo(x + w, y + h / 2);
      ctx.strokeStyle = fill || stroke || '#9A9AA6';
      ctx.lineWidth = Math.max((n.strokeWidth ?? 2) * s, 1);
      ctx.lineCap = 'round';
      ctx.stroke();
    } else if (n.type === 'path') {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 2 * s);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = Math.max((n.strokeWidth ?? 2) * s, 1);
        ctx.stroke();
      }
    } else if (n.type === 'text') {
      // Text reads as a bar cluster at thumb size; keep the node's ink.
      const barH = Math.max(Math.min((n.fontSize ?? 16) * s, h / 2), 2);
      ctx.fillStyle = n.textColor || fill || '#C9C9CF';
      const rows = Math.max(1, Math.min(Math.floor(h / (barH * 1.9)), 3));
      for (let i = 0; i < rows; i++) {
        const bw = w * (i === 0 ? 0.92 : 0.62);
        ctx.beginPath();
        ctx.roundRect(x, y + i * barH * 1.9, bw, barH, barH / 2);
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 2 * s);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    }
    ctx.restore();
  }

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}
