/**
 * @license
 * SPDX-License-Identifier: MIT
 *
 * Waves (reactbits.dev, MIT + Commons Clause) — layered sine lines drift and
 * cross. Self-contained canvas port.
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

const Waves: React.FC<{ pace?: number; ink?: string }> = ({ pace = 1, ink = '#c9b8ff' }) => {
  const ref = useRbCanvas((ctx, w, h, t) => {
    ctx.clearRect(0, 0, w, h);
    const sp = Math.max(0.2, pace || 1);
    const lines: Array<[string, number, number, number]> = [
      [ink, 16, 0.9, 0], ['#e78bd6', 12, 1.4, 2.1], ['#7fd8d0', 9, 1.1, 4.2],
    ];
    lines.forEach(([col, amp, _lam, ph], k) => {
      ctx.beginPath();
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.75 - k * 0.18;
      ctx.lineWidth = 2;
      for (let x = 0; x <= w; x += 4) {
        const env = Math.sin((x / w) * Math.PI);
        const y = h / 2 + Math.sin(x / (28 + k * 14) + t * sp * (0.9 + k * 0.3) + ph) * amp * env;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  });
  return <canvas ref={ref} style={{ width: 320, height: 220, display: 'block', borderRadius: 14, background: '#101014' }} />;
};
export default Waves;
