/**
 * @license
 * SPDX-License-Identifier: MIT
 *
 * Animated List (reactbits.dev, MIT + Commons Clause) — notice rows slide in
 * on top, older ones ease out. Self-contained DOM port.
 */
import React, { useEffect, useState } from 'react';

const RB_CSS = `
@keyframes rb-list-in{from{transform:translateY(-18px);opacity:0}to{transform:translateY(0);opacity:1}}
`;

const POOL: Array<[string, string, string]> = [
  ['Shipped the goo wheel', 'heat ramp verified', '🫧'],
  ['Tuned the riso grain', 'overlay + ink bleed', '�'],
  ['New pack landed', 'ds-assets hub', '�'],
  ['Cover screen proofed', 'Flip 7, looks right', '�'],
  ['Shader lesson 3 draft', 'frosted + grain', '🧊'],
  ['Palette locked', 'periwinkle / olive', '�'],
  ['Pocket CAD sync', 'web install passes', '�'],
];

const AnimatedList: React.FC<{ every?: number; corner?: number }> = ({ every = 1.9, corner = 12 }) => {
  const [rows, setRows] = useState(() => POOL.slice(0, 5).map((e, i) => ({ e, key: i })));
  const [n, setN] = useState(5);
  useEffect(() => {
    const t = setInterval(() => {
      setN((v) => v + 1);
      setRows((rs) => [{ e: POOL[n % POOL.length], key: n }, ...rs].slice(0, 5));
    }, Math.max(800, (every || 1.9) * 1000));
    return () => clearInterval(t);
  }, [every, n]);
  return (
    <div style={{ width: 300, padding: '4px 2px' }}>
      <style>{RB_CSS}</style>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        {rows.map((r, idx) => (
          <div
            key={r.key}
            style={{
              display: 'flex', alignItems: 'center', gap: 9, padding: '9px 11px',
              background: '#ffffff', border: '1px solid rgba(0,0,0,0.08)', borderRadius: corner || 12,
              boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
              opacity: 1 - idx * 0.13,
              animation: 'rb-list-in .5s cubic-bezier(.2,.7,.3,1)',
            }}
          >
            <span style={{ fontSize: 16 }}>{r.e[2]}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#17181A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.e[0]}</span>
              <span style={{ display: 'block', fontSize: 10.5, color: '#71717a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.e[1]}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
export default AnimatedList;
