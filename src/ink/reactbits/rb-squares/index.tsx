/**
 * @license
 * SPDX-License-Identifier: MIT
 *
 * Squares (reactbits.dev, MIT + Commons Clause) — a grid whose cells pulse in
 * a travelling diagonal wave. Self-contained canvas port.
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

const Squares: React.FC<{ pace?: number; ink?: string }> = ({ pace = 1, ink = '#F4EFE6' }) => {
  const ref = useRbCanvas((ctx, w, h, t) => {
    ctx.clearRect(0, 0, w, h);
    const cell = 36;
    const sp = Math.max(0.2, pace || 1);
    for (let j = 0; j < Math.ceil(h / cell); j++) {
      for (let i = 0; i < Math.ceil(w / cell); i++) {
        const p = (t * 0.45 * sp + (i + j) * 0.38) % 2;
        const wave = p < 1 ? p : 2 - p;
        const inset = 7 + wave * 8;
        ctx.strokeStyle = ink;
        ctx.globalAlpha = 0.10 + wave * 0.38;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(i * cell + inset, j * cell + inset, cell - inset * 2, cell - inset * 2, 6);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  });
  return <canvas ref={ref} style={{ width: 320, height: 220, display: 'block', borderRadius: 14, background: '#101014' }} />;
};
export default Squares;
