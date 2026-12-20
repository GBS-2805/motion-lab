/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Shared Bencho tool-word field: a matte grey word that reveals the Neon LUT
 * only inside the touch disc. Resting grey is chosen per theme for >= 4.5:1 on
 * the button surface (dark #A4A4A8, light #6B6B6B).
 */
import React, { useEffect, useRef } from 'react';

const PALETTE_STOPS: Array<[number, [number, number, number]]> = [
  [0.0, [255, 150, 225]],
  [0.1, [255, 90, 190]],
  [0.2, [255, 50, 60]],
  [0.32, [255, 150, 40]],
  [0.42, [255, 228, 100]],
  [0.54, [120, 215, 255]],
  [0.68, [40, 120, 245]],
  [0.84, [12, 44, 150]],
  [1.0, [6, 18, 80]],
];
const LUT_FLOOR = 34;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const LUT = (() => {
  const t = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i += 1) {
    if (i < LUT_FLOOR) {
      t[i * 4 + 3] = 0;
      continue;
    }
    const u = (i - LUT_FLOOR) / (255 - LUT_FLOOR);
    let k = 0;
    while (k < PALETTE_STOPS.length - 2 && u > PALETTE_STOPS[k + 1][0]) k += 1;
    const [u0, c0] = PALETTE_STOPS[k];
    const [u1, c1] = PALETTE_STOPS[k + 1];
    const f = clamp((u - u0) / (u1 - u0), 0, 1);
    for (let c = 0; c < 3; c += 1) t[i * 4 + c] = c0[c] + (c1[c] - c0[c]) * f;
    t[i * 4 + 3] = 255 * clamp((i - LUT_FLOOR) / 26, 0, 1);
  }
  return t;
})();

const GREY_ALPHA = new Uint8ClampedArray(256);
for (let i = 0; i < 256; i += 1) GREY_ALPHA[i] = 255 * clamp((i - 70) / 45, 0, 1);

const REST_GREY: Record<'dark' | 'light', [number, number, number]> = {
  dark: [164, 164, 168],
  light: [107, 107, 107],
};

const WORD_FACE = '"Inter", "Avenir Next", "Segoe UI", system-ui, sans-serif';
const CANVAS_RATIO = 2;

export interface ToolWordCanvasProps {
  word: string;
  theme?: 'dark' | 'light';
  width?: number;
  height?: number;
  fontSize?: number;
  fontWeight?: number;
  radius?: number;
  heat?: number;
  soft?: number;
  area?: number;
  className?: string;
  style?: React.CSSProperties;
  'data-testid'?: string;
}

interface Knobs {
  word: string;
  theme: 'dark' | 'light';
  width: number;
  height: number;
  fontSize: number;
  fontWeight: number;
  radius: number;
  heat: number;
  soft: number;
  area: number;
}

interface WordState {
  canvas: HTMLCanvasElement | null;
  ctx: CanvasRenderingContext2D | null;
  base: Uint8ClampedArray | null;
  rest: ImageData | null;
  out: ImageData | null;
  W: number;
  H: number;
  wCss: number;
  hCss: number;
  pressed: boolean;
}

const EMPTY_STATE: WordState = {
  canvas: null,
  ctx: null,
  base: null,
  rest: null,
  out: null,
  W: 0,
  H: 0,
  wCss: 0,
  hCss: 0,
  pressed: false,
};

export const ToolWordCanvas: React.FC<ToolWordCanvasProps> = ({
  word,
  theme = 'dark',
  width = 44,
  height = 22,
  fontSize = 13,
  fontWeight = 700,
  radius = 22,
  heat = 62,
  soft = 50,
  area = 50,
  className,
  style,
  'data-testid': testId,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stRef = useRef<WordState>(EMPTY_STATE);
  const knobsRef = useRef<Knobs>({ word, theme, width, height, fontSize, fontWeight, radius, heat, soft, area });
  knobsRef.current = { word, theme, width, height, fontSize, fontWeight, radius, heat, soft, area };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    const k = knobsRef.current;
    const W = Math.round(k.width * CANVAS_RATIO);
    const H = Math.round(k.height * CANVAS_RATIO);
    canvas.width = W;
    canvas.height = H;

    let size = k.fontSize * CANVAS_RATIO;
    ctx.shadowColor = 'rgba(0, 0, 0, 0)';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.font = `${k.fontWeight} ${size}px ${WORD_FACE}`;
    const textWidth = ctx.measureText(k.word).width;
    if (textWidth > W * 0.88) size *= (W * 0.88) / textWidth;
    ctx.font = `${k.fontWeight} ${size}px ${WORD_FACE}`;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    const blur = (0.06 + (k.soft / 100) * 0.08) * size;
    const off = W * 3;
    ctx.shadowColor = '#fff';
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = off;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(k.word, W / 2 - off, H / 2 + size * 0.03);
    ctx.fillText(k.word, W / 2 - off, H / 2 + size * 0.03);
    const field = ctx.getImageData(0, 0, W, H).data;
    const base = new Uint8ClampedArray(W * H);
    for (let i = 0, j = 0; i < field.length; i += 4, j += 1) base[j] = field[i];
    const grey = REST_GREY[k.theme];
    const rest = ctx.createImageData(W, H);
    for (let i = 0; i < rest.data.length; i += 4) {
      const f = base[i / 4];
      rest.data[i] = grey[0];
      rest.data[i + 1] = grey[1];
      rest.data[i + 2] = grey[2];
      rest.data[i + 3] = GREY_ALPHA[f];
    }
    const out = ctx.createImageData(W, H);
    ctx.putImageData(rest, 0, 0);
    stRef.current = { canvas, ctx, base, rest, out, W, H, wCss: k.width, hCss: k.height, pressed: false };
    canvas.dataset.ready = '1';
    return () => {
      delete canvas.dataset.ready;
    };
  }, [word, theme, width, height, fontSize, fontWeight, radius, heat, soft, area]);

  const paint = (touch: { x: number; y: number } | null) => {
    const s = stRef.current;
    if (!s.ctx || !s.base || !s.rest || !s.out) return;
    if (!touch) {
      s.ctx.putImageData(s.rest, 0, 0);
      return;
    }
    const k = knobsRef.current;
    const { W, H, base, out, ctx } = s;
    const spread = 0.5 + clamp(k.area, 0, 100) / 100;
    const cx = touch.x * CANVAS_RATIO;
    const cy = touch.y * CANVAS_RATIO;
    const R = k.radius * CANVAS_RATIO * spread;
    const R2 = R * R;
    const rad = R * 0.8;
    const rad2 = rad * rad;
    const amt = 0.35 + (k.heat / 100) * 0.55;
    const grey = REST_GREY[k.theme];
    const od = out.data;
    od.set(s.rest.data);
    const x0 = Math.max(0, Math.floor(cx - R));
    const x1 = Math.min(W, Math.ceil(cx + R) + 1);
    const y0 = Math.max(0, Math.floor(cy - R));
    const y1 = Math.min(H, Math.ceil(cy + R) + 1);
    for (let y = y0; y < y1; y += 1) {
      const dy = y - cy;
      const dy2 = dy * dy;
      for (let x = x0; x < x1; x += 1) {
        const dx = x - cx;
        const d2 = dx * dx + dy2;
        if (d2 >= R2) continue;
        const i = (y * W + x) * 4;
        const t = 1 - d2 / R2;
        const m = t * t * (3 - 2 * t);
        let f = base[i / 4];
        if (d2 < rad2) {
          const q = Math.sqrt(d2) / rad;
          const kk = q <= 0.45 ? 1 - (0.4 * q) / 0.45 : 0.6 + (0.4 * (q - 0.45)) / 0.55;
          f = Math.round((f * Math.round(255 * (1 - amt * kk))) / 255);
        }
        const ga = GREY_ALPHA[f];
        const v = f * 4;
        const inv = 1 - m;
        od[i] = grey[0] * inv + LUT[v] * m;
        od[i + 1] = grey[1] * inv + LUT[v + 1] * m;
        od[i + 2] = grey[2] * inv + LUT[v + 2] * m;
        od[i + 3] = ga * inv + LUT[v + 3] * m;
      }
    }
    ctx.putImageData(out, 0, 0);
  };

  const aim = (clientX: number, clientY: number, currentTarget: EventTarget & HTMLCanvasElement) => {
    const s = stRef.current;
    const rect = currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height || !s.wCss || !s.hCss) return;
    paint({
      x: clamp(((clientX - rect.left) / rect.width) * s.wCss, 0, s.wCss),
      y: clamp(((clientY - rect.top) / rect.height) * s.hCss, 0, s.hCss),
    });
  };

  const reset = () => {
    stRef.current.pressed = false;
    paint(null);
  };

  return (
    <canvas
      ref={canvasRef}
      data-testid={testId}
      data-word={word}
      aria-hidden="true"
      className={className}
      style={{
        width,
        height,
        display: 'block',
        flex: '0 0 auto',
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        cursor: 'crosshair',
        ...style,
      }}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') aim(e.clientX, e.clientY, e.currentTarget);
      }}
      onPointerDown={(e) => {
        stRef.current.pressed = true;
        aim(e.clientX, e.clientY, e.currentTarget);
      }}
      onPointerMove={(e) => {
        if (e.pointerType === 'touch' && !stRef.current.pressed) return;
        aim(e.clientX, e.clientY, e.currentTarget);
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
      onPointerLeave={reset}
    />
  );
};
