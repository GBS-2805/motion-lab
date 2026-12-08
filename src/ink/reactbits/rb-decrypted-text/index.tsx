/**
 * @license
 * SPDX-License-Identifier: MIT
 *
 * Decrypted Text (reactbits.dev, MIT + Commons Clause) — a line resolves out
 * of noise; tap it to re-encrypt. Self-contained rAF port.
 */
import React, { useEffect, useRef, useState } from 'react';

const GLYPHS = '!<>-_\\/[]{}=+*^?#';

const DecryptedText: React.FC<{ text?: string; pace?: number; ink?: string }> = ({ text = 'Access granted', pace = 2, ink = '#17181A' }) => {
  const [out, setOut] = useState('');
  const nonce = useRef(0);
  useEffect(() => {
    let raf = 0;
    let t0 = 0;
    let last = -1;
    const span = Math.max(600, (pace || 2) * 600);
    const step = (ts: number) => {
      if (!t0) t0 = ts;
      const el = ts - t0 + nonce.current * 0;
      const n = Math.min(text.length, Math.floor((el / span) * text.length));
      if (n !== last) {
        last = n;
        let s = '';
        for (let i = 0; i < text.length; i++) {
          s += i < n || text[i] === ' ' ? text[i] : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
        setOut(s);
      }
      if (el > span + 1800) { t0 = ts; last = -1; }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [text, pace, nonce.current]);
  return (
    <span
      onPointerDown={() => { nonce.current++; }}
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
export default DecryptedText;
