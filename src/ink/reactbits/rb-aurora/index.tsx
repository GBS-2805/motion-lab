/**
 * @license
 * SPDX-License-Identifier: MIT
 *
 * Aurora (reactbits.dev, MIT + Commons Clause) — blurred colour fields drift
 * and breathe behind a dark base. Self-contained CSS port.
 */
import React from 'react';

const RB_CSS = `
@keyframes rb-aur-1{from{transform:translate(-12%,-8%) scale(1)}to{transform:translate(18%,12%) scale(1.35)}}
@keyframes rb-aur-2{from{transform:translate(10%,-4%) scale(1.2)}to{transform:translate(-16%,14%) scale(.9)}}
@keyframes rb-aur-3{from{transform:translate(-6%,18%) scale(.95)}to{transform:translate(12%,-10%) scale(1.3)}}
`;

const Aurora: React.FC<{ pace?: number; tint1?: string; tint2?: string; tint3?: string }> = ({
  pace = 9,
  tint1 = '#8b7ff0',
  tint2 = '#e78bd6',
  tint3 = '#7fd8d0',
}) => {
  const s = Math.max(3, pace || 9);
  const blob = (bg: string, anim: string, style: React.CSSProperties) => (
    <div style={{ position: 'absolute', width: 240, height: 170, borderRadius: '50%', filter: 'blur(34px)', opacity: 0.8, background: `radial-gradient(closest-side, ${bg}, transparent 70%)`, animation: `${anim} ${s}s ease-in-out infinite alternate`, ...style }} />
  );
  return (
    <div style={{ width: 320, height: 220, position: 'relative', overflow: 'hidden', borderRadius: 14, background: 'radial-gradient(130% 130% at 50% 0%, #1a1721 0%, #0e0d12 65%)' }}>
      <style>{RB_CSS}</style>
      {blob(tint1, 'rb-aur-1', { left: -50, top: -40 })}
      {blob(tint2, 'rb-aur-2', { right: -60, top: -20 })}
      {blob(tint3, 'rb-aur-3', { left: 30, bottom: -70 })}
    </div>
  );
};
export default Aurora;
