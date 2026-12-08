/**
 * @license
 * SPDX-License-Identifier: MIT
 *
 * Blur Text (reactbits.dev, MIT + Commons Clause) — characters arrive out of
 * focus and sharpen one after another. Self-contained DOM port.
 */
import React, { useEffect, useState } from 'react';

const RB_CSS = `
.rb-blur-ch{display:inline-block;opacity:0;filter:blur(10px);transform:translateY(8px);animation:rb-blur-in .8s cubic-bezier(.2,.7,.3,1) forwards}
.rb-blur-sp{display:inline-block;width:.35em}
@keyframes rb-blur-in{to{opacity:1;filter:blur(0);transform:translateY(0)}}
`;

const BlurText: React.FC<{ text?: string; stagger?: number; ink?: string }> = ({ text = 'Comes into focus', stagger = 30, ink = '#17181A' }) => {
  const [k, setK] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setK((v) => v + 1), Math.max(2600, text.length * (stagger || 30) + 2000));
    return () => clearInterval(t);
  }, [text, stagger]);
  return (
    <div style={{ display: 'inline-block', padding: '6px 2px' }}>
      <style>{RB_CSS}</style>
      <div key={k} style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-0.01em', whiteSpace: 'pre', color: ink }}>
        {text.split('').map((ch, i) =>
          ch === ' ' ? (
            <span key={i} className="rb-blur-sp" />
          ) : (
            <span key={i} className="rb-blur-ch" style={{ animationDelay: `${i * (stagger || 30)}ms` }}>{ch}</span>
          ),
        )}
      </div>
    </div>
  );
};
export default BlurText;
