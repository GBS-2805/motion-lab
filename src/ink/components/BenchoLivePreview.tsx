/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * TRUE kit-card preview: the real bencho block component, mounted live in
 * the card and scaled to fit the preview window. Not a drawing — what the
 * card shows is the same component that drops on the board, at its natural
 * size fitted into the window. Non-interactive (pointer-events none) so the
 * card tap stays a "drop" tap; blocks render their resting state.
 */
import React, { Suspense, useEffect, useRef, useState } from 'react';
import { BENCHO_DIRS, getKitComponent } from '../services/benchoRegistry';

export const BenchoLivePreview: React.FC<{ id: string; name: string }> = ({ id, name }) => {
  const Comp = getKitComponent(BENCHO_DIRS[id] || id);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [k, setK] = useState(0);
  const [inView, setInView] = useState(false);

  /* mount the real chunk only when the card is near the viewport */
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (es) => { if (es.some((e) => e.isIntersecting)) { setInView(true); io.disconnect(); } },
      { rootMargin: '240px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /* scale the natural-size block to fit the window, centered, never magnified */
  useEffect(() => {
    if (!inView) return;
    const wrap = wrapRef.current;
    const inner = innerRef.current;
    if (!wrap || !inner) return;
    const measure = () => {
      const w = inner.offsetWidth;
      const h = inner.offsetHeight;
      const cw = wrap.clientWidth;
      const ch = wrap.clientHeight;
      if (w > 8 && h > 8 && cw > 8 && ch > 8) {
        setK(Math.min(1, cw / w, ch / h));
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(inner);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [inView, id]);

  return (
    <div
      ref={wrapRef}
      role="img"
      aria-label={`${name} preview`}
      style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', pointerEvents: 'none' }}
    >
      {inView && Comp && (
        <div
          ref={innerRef}
          className="bencho-scope"
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: 'fit-content',
            height: 'fit-content',
            transform: `translate(-50%, -50%) scale(${k})`,
            transformOrigin: '50% 50%',
            opacity: k > 0 ? 1 : 0,
          }}
        >
          <Suspense fallback={null}>
            <Comp />
          </Suspense>
        </div>
      )}
    </div>
  );
};
