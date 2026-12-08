/**
 * @license
 * SPDX-License-Identifier: MIT
 *
 * Lightning (reactbits.dev, MIT + Commons Clause) — bolts strike at random
 * intervals and fade. Self-contained canvas port.
 */
import React from 'react';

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

const Lightning: React.FC<{ every?: number; ink?: string }> = ({ every = 2, ink = '#c9b8ff' }) => {
  const boltRef = React.useRef<{ pts: Array<[number, number]>; born: number } | null>(null);
  const nextRef = React.useRef(0);
  const ref = useRbCanvas((ctx, w, h, t) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0e0d12';
    ctx.fillRect(0, 0, w, h);
    if (!boltRef.current && t > nextRef.current) {
      const pts: Array<[number, number]> = [];
      let x = w * (0.25 + Math.random() * 0.5), y = -6;
      while (y < h * (0.55 + Math.random() * 0.3)) { pts.push([x, y]); x += (Math.random() - 0.5) * 46; y += 14 + Math.random() * 22; }
      boltRef.current = { pts, born: t };
      nextRef.current = t + Math.max(0.4, (every || 2)) * (0.6 + Math.random() * 0.9);
    }
    const b = boltRef.current;
    if (b) {
      const age = t - b.born;
      const a = Math.max(0, 1 - age / 0.45);
      if (a <= 0) { boltRef.current = null; }
      else {
        ctx.save();
        ctx.strokeStyle = ink;
        ctx.shadowColor = ink;
        ctx.shadowBlur = 16;
        ctx.lineWidth = 2.2;
        ctx.globalAlpha = a;
        ctx.beginPath();
        b.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
        const [bx, by] = b.pts[(b.pts.length * 0.55) | 0];
        ctx.globalAlpha = a * 0.7;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + 34, by + 40);
        ctx.lineTo(bx + 22, by + 44);
        ctx.stroke();
        ctx.globalAlpha = a * 0.08;
        ctx.fillStyle = ink;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  });
  return <canvas ref={ref} style={{ width: 320, height: 220, display: 'block', borderRadius: 14 }} />;
};
export default Lightning;
