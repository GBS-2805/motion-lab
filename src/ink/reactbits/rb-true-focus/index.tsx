/**
 * @license
 * SPDX-License-Identifier: MIT
 *
 * True Focus (reactbits.dev, MIT + Commons Clause) — a focus frame hops word
 * to word through a sentence. Self-contained DOM port.
 */
import React, { useEffect, useState } from 'react';

const TrueFocus: React.FC<{ text?: string; pace?: number; accent?: string; ink?: string }> = ({
  text = 'Focus on what matters',
  pace = 520,
  accent = '#8b7ff0',
  ink = '#17181A',
}) => {
  const words = (text || 'focus').split(' ').filter(Boolean);
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % words.length), Math.max(180, pace || 520));
    return () => clearInterval(t);
  }, [pace, words.length]);
  return (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '0.45em', padding: '4px 2px', maxWidth: 320 }}>
      {words.map((w, k) => (
        <span key={k} style={{ position: 'relative', display: 'inline-block', fontSize: 26, fontWeight: 800, color: ink, opacity: k === i ? 1 : 0.28, transition: 'opacity .25s' }}>
          {w}
          {k === i && (
            <span
              style={{
                position: 'absolute', inset: '-4px -7px', pointerEvents: 'none',
                border: `1.5px solid ${accent}`, borderRadius: 7,
                boxShadow: `0 0 10px ${accent}55`,
              }}
            />
          )}
        </span>
      ))}
    </span>
  );
};
export default TrueFocus;
