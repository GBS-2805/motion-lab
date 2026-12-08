/**
 * @license
 * SPDX-License-Identifier: MIT
 *
 * Scramble Text (reactbits.dev, MIT + Commons Clause) — glyphs shuffle in from
 * noise and resolve left to right, then loop. Self-contained rAF port.
 */
import React, { useEffect, useRef, useState } from 'react';

const GLYPHS = '!<>-_\\/[]{}=+*^?#';

const ScrambleText: React.FC<{ text?: string; speed?: number; ink?: string }> = ({ text = 'Decrypting the kit', speed = 2, ink = '#17181A' }) => {
  const [out, setOut] = useState('');
  const restartRef = useRef(0);
  useEffect(() => {
    let raf = 0;
    let t0 = 0;
    let last = -1;
    const span = Math.max(500, (speed || 2) * 550);
    const step = (ts: number) => {
      if (!t0) t0 = ts;
      const el = ts - t0;
      const n = Math.min(text.length, Math.floor((el / span) * text.length));
      if (n !== last) {
        last = n;
        let s = text.slice(0, n);
        for (let i = n; i < text.length; i++) s += text[i] === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        setOut(s);
      }
      if (el > span + 1700) { t0 = ts; last = -1; }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [text, speed, restartRef.current]);
  return (
    <span
      onPointerDown={() => { restartRef.current++; }}
      style={{
        display: 'inline-block',
        padding: '4px 2px',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 22,
        fontWeight: 700,
        whiteSpace: 'pre',
        color: ink,
        cursor: 'default',
        userSelect: 'none',
      }}
    >
      {out}
    </span>
  );
};
export default ScrambleText;
