/**
 * @license
 * SPDX-License-Identifier: MIT
 *
 * Beams (reactbits.dev, MIT + Commons Clause) — translucent light beams sweep
 * across the dark. Self-contained canvas port.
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

const Beams: React.FC<{ pace?: number; ink?: string }> = ({ pace = 1, ink = '#c9b8ff' }) => {
  const ref = useRbCanvas((ctx, w, h, t) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0e0d12';
    ctx.fillRect(0, 0, w, h);
    const sp = Math.max(0.2, pace || 1);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate((-26 * Math.PI) / 180);
    ctx.globalCompositeOperation = 'lighter';
    const cols = [ink, '#e78bd6', '#7fd8d0', '#F4EFE6'];
    for (let i = 0; i < 6; i++) {
      const off = ((t * 40 * sp + i * 137) % (w + 300)) - 150;
      const bw = 26 + (i % 3) * 22;
      const g = ctx.createLinearGradient(off, -h, off, h);
      const c = cols[i % cols.length];
      g.addColorStop(0, 'transparent');
      g.addColorStop(0.5, c);
      g.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.10 + 0.10 * Math.abs(Math.sin(t * 0.7 + i));
      ctx.fillStyle = g;
      ctx.fillRect(off, -h, bw, h * 2);
    }
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  });
  return <canvas ref={ref} style={{ width: 320, height: 220, display: 'block', borderRadius: 14 }} />;
};
export default Beams;
