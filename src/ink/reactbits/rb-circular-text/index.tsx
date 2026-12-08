/**
 * @license
 * SPDX-License-Identifier: MIT
 *
 * Circular Text (reactbits.dev, MIT + Commons Clause) — a phrase rides a ring
 * forever. Self-contained SVG textPath port.
 */
import React from 'react';

const RB_CSS = `
@keyframes rb-circ-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
`;

const CircularText: React.FC<{ text?: string; spin?: number; ink?: string }> = ({ text = 'INK STUDIO', spin = 14, ink = '#17181A' }) => {
  const phrase = `${(text || 'INK STUDIO').toUpperCase()} · `;
  return (
    <span style={{ display: 'inline-block', padding: 6 }}>
      <style>{RB_CSS}</style>
      <svg width={170} height={170} viewBox="0 0 170 170" style={{ display: 'block' }}>
        <defs>
          <path id="rb-circ-path" d="M85,85 m-64,0 a64,64 0 1,1 128,0 a64,64 0 1,1 -128,0" />
        </defs>
        <g style={{ transformOrigin: '85px 85px', animation: `rb-circ-spin ${Math.max(4, spin || 14)}s linear infinite` }}>
          <text fontSize={14} fontWeight={700} letterSpacing={2.5} fill={ink}>
            <textPath href="#rb-circ-path">{phrase.repeat(5).slice(0, 120)}</textPath>
          </text>
        </g>
        <circle cx={85} cy={85} r={7} fill={ink} />
      </svg>
    </span>
  );
};
export default CircularText;
