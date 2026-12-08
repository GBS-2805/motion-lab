/**
 * @license
 * SPDX-License-Identifier: MIT
 *
 * Shiny Text (reactbits.dev, MIT + Commons Clause) — a sheen sweeps across the
 * letters forever. Self-contained background-clip port.
 */
import React from 'react';

const RB_CSS = `
@keyframes rb-shiny-sweep{from{background-position:250% 0}to{background-position:-250% 0}}
`;

const ShinyText: React.FC<{ text?: string; speed?: number; ink?: string }> = ({ text = 'Shiny text', speed = 2, ink = '#52525b' }) => (
  <span style={{ display: 'inline-block', padding: '4px 2px' }}>
    <style>{RB_CSS}</style>
    <span
      style={{
        fontSize: 32,
        fontWeight: 800,
        letterSpacing: '-0.01em',
        backgroundImage: `linear-gradient(110deg, ${ink} 42%, #ffffff 50%, ${ink} 58%)`,
        backgroundSize: '250% 100%',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        animation: `rb-shiny-sweep ${Math.max(0.8, speed || 2)}s linear infinite`,
        whiteSpace: 'pre',
      }}
    >
      {text}
    </span>
  </span>
);
export default ShinyText;
