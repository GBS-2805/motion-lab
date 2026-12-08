/**
 * @license
 * SPDX-License-Identifier: MIT
 *
 * Split Text (reactbits.dev, MIT + Commons Clause) — characters rise in with a
 * staggered settle, then hold. Self-contained DOM port, replays on a loop.
 */
import React, { useEffect, useState } from 'react';

const RB_CSS = `
.rb-split-ch{display:inline-block;opacity:0;transform:translateY(0.9em);animation:rb-split-in .7s cubic-bezier(.2,.7,.3,1) forwards}
.rb-split-sp{display:inline-block;width:.35em}
@keyframes rb-split-in{to{opacity:1;transform:translateY(0)}}
`;

const SplitText: React.FC<{ text?: string; stagger?: number; ink?: string }> = ({ text = 'Ink Studio', stagger = 40, ink = '#17181A' }) => {
  const [k, setK] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setK((v) => v + 1), Math.max(2400, text.length * (stagger || 40) + 1800));
    return () => clearInterval(t);
  }, [text, stagger]);
  return (
    <div style={{ display: 'inline-block', padding: '6px 2px' }}>
      <style>{RB_CSS}</style>
      <div key={k} style={{ fontSize: 34, fontWeight: 800, letterSpacing: '-0.02em', whiteSpace: 'pre', color: ink }}>
        {text.split('').map((ch, i) =>
          ch === ' ' ? (
            <span key={i} className="rb-split-sp" />
          ) : (
            <span key={i} className="rb-split-ch" style={{ animationDelay: `${i * (stagger || 40)}ms` }}>{ch}</span>
          ),
        )}
      </div>
    </div>
  );
};
export default SplitText;
