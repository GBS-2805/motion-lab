/**
 * @license
 * SPDX-License-Identifier: MIT
 *
 * Dot Grid (reactbits.dev, MIT + Commons Clause) — a dot field that swells
 * around your pointer and settles back. Self-contained canvas port.
 */
import React, { useEffect, useRef } from 'react';

const useRbCanvas = (draw: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void) => {
  const ref = React.useRef<HTMLCanvasElement | null>(null);
  React.useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth, h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    ctx.scale(dpr, dpr);
    const loop = (ts: number) => { draw(ctx, w, h, ts / 1000); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return ref;
};

const DotGrid: React.FC<{ reach?: number; ink?: string }> = ({ reach = 70, ink = '#c9b8ff' }) => {
  const ptr = useRef({ x: -999, y: -999, tx: -999, ty: -999, on: 0 });
  const ref = useRbCanvas((ctx, w, h, t) => {
    const p = ptr.current;
    p.x += (p.tx - p.x) * 0.18;
    p.y += (p.ty - p.y) * 0.18;
    p.on += ((p.tx > -900 ? 1 : 0) - p.on) * 0.1;
    ctx.clearRect(0, 0, w, h);
    const gap = 22, R = Math.max(20, reach || 70);
    for (let y = gap / 2; y < h; y += gap) {
      for (let x = gap / 2; x < w; x += gap) {
        const d = Math.hypot(x - p.x, y - p.y);
        const f = Math.exp(-(d * d) / (2 * R * R)) * p.on;
        const idle = 0.5 + 0.5 * Math.sin(t * 1.4 + (x + y) * 0.05);
        ctx.beginPath();
        ctx.fillStyle = ink;
        ctx.globalAlpha = 0.22 + 0.55 * Math.max(f, idle * 0.18);
        ctx.arc(x, y, 1.4 + 3.4 * f, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  });
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const move = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      ptr.current.tx = e.clientX - r.left;
      ptr.current.ty = e.clientY - r.top;
    };
    const leave = () => { ptr.current.tx = -999; ptr.current.ty = -999; };
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerdown', move);
    cv.addEventListener('pointerleave', leave);
    return () => { cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerdown', move); cv.removeEventListener('pointerleave', leave); };
  }, [ref]);
  return <canvas ref={ref} style={{ width: 320, height: 220, display: 'block', borderRadius: 14, background: '#101014', touchAction: 'none' }} />;
};
export default DotGrid;
