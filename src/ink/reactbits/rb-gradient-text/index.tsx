/**
 * @license
 * SPDX-License-Identifier: MIT
 *
 * Gradient Text (reactbits.dev, MIT + Commons Clause) — a four-stop gradient
 * drifts through the letters. Self-contained background-clip port.
 */
import React from 'react';

const RB_CSS = `
@keyframes rb-grad-slide{from{background-position:0% 50%}to{background-position:300% 50%}}
`;

const GradientText: React.FC<{ text?: string; speed?: number; tint1?: string; tint2?: string; tint3?: string }> = ({
  text = 'Gradient text',
  speed = 3,
  tint1 = '#8b7ff0',
  tint2 = '#e78bd6',
  tint3 = '#7fd8d0',
}) => (
  <span style={{ display: 'inline-block', padding: '4px 2px' }}>
    <style>{RB_CSS}</style>
    <span
      style={{
        fontSize: 32,
        fontWeight: 800,
        letterSpacing: '-0.01em',
        backgroundImage: `linear-gradient(90deg, ${tint1}, ${tint2}, ${tint3}, ${tint1})`,
        backgroundSize: '300% 100%',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        animation: `rb-grad-slide ${Math.max(1, speed || 3)}s linear infinite`,
        whiteSpace: 'pre',
      }}
    >
      {text}
    </span>
  </span>
);
export default GradientText;
