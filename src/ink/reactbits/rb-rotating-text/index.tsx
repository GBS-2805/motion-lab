/**
 * @license
 * SPDX-License-Identifier: MIT
 *
 * Rotating Text (reactbits.dev, MIT + Commons Clause) — words swap in from
 * below on a drum. Self-contained DOM port.
 */
import React, { useEffect, useState } from 'react';

const RB_CSS = `
@keyframes rb-rot-in{from{transform:translateY(105%);opacity:0}to{transform:translateY(0);opacity:1}}
@keyframes rb-rot-out{from{transform:translateY(0);opacity:1}to{transform:translateY(-105%);opacity:0}}
`;

const RotatingText: React.FC<{ text?: string; every?: number; ink?: string }> = ({
  text = 'design, motion, shaders, kit',
  every = 1.8,
  ink = '#17181A',
}) => {
  const words = (text || 'design').split(',').map((w) => w.trim()).filter(Boolean);
  const [i, setI] = useState(0);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const t = setInterval(() => {
      setLeaving(true);
      setTimeout(() => { setI((v) => v + 1); setLeaving(false); }, 420);
    }, Math.max(900, (every || 1.8) * 1000));
    return () => clearInterval(t);
  }, [every, words.length]);
  return (
    <span style={{ display: 'inline-block', overflow: 'hidden', padding: '4px 2px', height: '1.45em' }}>
      <style>{RB_CSS}</style>
      <span
        key={`${i}-${leaving}`}
        style={{
          display: 'inline-block',
          fontSize: 34,
          fontWeight: 800,
          color: ink,
          whiteSpace: 'pre',
          animation: `${leaving ? 'rb-rot-out' : 'rb-rot-in'} .42s cubic-bezier(.2,.7,.3,1)`,
        }}
      >
        {words[i % words.length]}
      </span>
    </span>
  );
};
export default RotatingText;
