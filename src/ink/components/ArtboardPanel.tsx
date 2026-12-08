/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import type { Artboard } from '../types';

interface ArtboardPanelProps {
  artboard: Artboard;
  accent: string;
  canDelete: boolean;
  x: number;
  y: number;
  onChange: (patch: Partial<Artboard>) => void;
  onDelete: () => void;
  onClose: () => void;
}

const SWATCHES: { label: string; value: string }[] = [
  { label: 'Ink', value: 'transparent' },
  { label: 'Cream', value: '#F2EDE4' },
  { label: 'Paper', value: '#E7E0CF' },
  { label: 'Peri', value: '#B9B4E6' },
  { label: 'Olive', value: '#8E9B6F' },
  { label: 'Pink', value: '#EBA8CB' },
];

const MONO = "'JetBrains Mono', monospace";

export const ArtboardPanel: React.FC<ArtboardPanelProps> = ({
  artboard,
  accent,
  canDelete,
  x,
  y,
  onChange,
  onDelete,
  onClose,
}) => {
  const [wText, setWText] = useState(String(Math.round(artboard.width)));
  const [hText, setHText] = useState(String(Math.round(artboard.height)));
  useEffect(() => { setWText(String(Math.round(artboard.width))); }, [artboard.width]);
  useEffect(() => { setHText(String(Math.round(artboard.height))); }, [artboard.height]);

  const maxR = Math.max(0, Math.floor(Math.min(artboard.width, artboard.height) / 2));
  const radius = Math.min(artboard.radius ?? 16, maxR);
  const label = (artboard.name.split(' ')[0] || 'AB').toUpperCase().slice(0, 6);

  const commitSize = (which: 'w' | 'h', raw: string) => {
    const n = parseInt(raw, 10);
    if (!Number.isFinite(n)) {
      setWText(String(Math.round(artboard.width)));
      setHText(String(Math.round(artboard.height)));
      return;
    }
    const clamped = Math.max(40, Math.min(4000, n));
    onChange(which === 'w' ? { width: clamped } : { height: clamped });
  };

  const left = Math.max(8, Math.min(x, window.innerWidth - 238));
  const top = Math.max(70, Math.min(y, window.innerHeight - 330));

  return (
    <>
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 70 }}
        onPointerDown={onClose}
      />
      <div
        id="artboard-panel"
        role="dialog"
        aria-label={`${artboard.name} options`}
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          left,
          top,
          width: 230,
          zIndex: 71,
          borderRadius: 16,
          background: 'rgba(24,23,26,0.88)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          border: '1px solid rgba(255,255,255,0.10)',
          boxShadow: '0 18px 48px rgba(0,0,0,0.45)',
          padding: '12px 16px 4px',
          color: '#E8E8EB',
          userSelect: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 8 }}>
          <span style={{ fontFamily: MONO, fontSize: 11, letterSpacing: '0.08em', color: accent, fontWeight: 600 }}>{label}</span>
          <button
            type="button"
            aria-label="Close artboard options"
            onClick={onClose}
            style={{ background: 'none', border: 'none', padding: 4, cursor: 'pointer', display: 'flex' }}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" stroke="#A8A5AF" strokeWidth="1.8" strokeLinecap="round">
              <path d="M2 2L10 10M10 2L2 10" fill="none" />
            </svg>
          </button>
        </div>
        <div style={{ height: 1, background: 'rgba(255,255,255,0.07)' }} />

        <div style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.12em', color: '#A8A5AF', padding: '12px 0 8px' }}>BACKGROUND</div>
        <div style={{ display: 'flex', gap: 10, paddingBottom: 12 }}>
          {SWATCHES.map((sw) => {
            const selected = (artboard.background || 'transparent') === sw.value;
            return (
              <button
                key={sw.value}
                type="button"
                data-swatch={sw.value}
                aria-label={`${sw.label} background`}
                onClick={() => onChange({ background: sw.value })}
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: '50%',
                  flex: 'none',
                  cursor: 'pointer',
                  background: sw.value === 'transparent' ? '#1A191E' : sw.value,
                  border: sw.value === 'transparent' ? '1px solid rgba(255,255,255,0.28)' : '1px solid rgba(255,255,255,0.10)',
                  outline: selected ? `2px solid ${accent}` : 'none',
                  outlineOffset: 2,
                  padding: 0,
                }}
              />
            );
          })}
        </div>
        <div style={{ height: 1, background: 'rgba(255,255,255,0.07)' }} />

        <div style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.12em', color: '#A8A5AF', padding: '12px 0 8px' }}>SIZE</div>
        <div style={{ display: 'flex', gap: 10, paddingBottom: 12 }}>
          {([
            { key: 'w' as const, tag: 'W (PX)', val: wText, set: setWText },
            { key: 'h' as const, tag: 'H (PX)', val: hText, set: setHText },
          ]).map((f) => (
            <label
              key={f.key}
              style={{
                flex: 1,
                display: 'block',
                height: 38,
                borderRadius: 10,
                background: '#1E1D22',
                border: '1px solid rgba(255,255,255,0.14)',
                padding: '5px 10px 4px',
                boxSizing: 'border-box',
              }}
            >
              <span style={{ display: 'block', fontFamily: MONO, fontSize: 8, letterSpacing: '0.1em', color: '#A8A5AF' }}>{f.tag}</span>
              <input
                id={`ab-${f.key}-input`}
                type="text"
                inputMode="numeric"
                value={f.val}
                onChange={(e) => f.set(e.target.value.replace(/[^0-9]/g, ''))}
                onBlur={(e) => commitSize(f.key, e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') commitSize(f.key, (e.target as HTMLInputElement).value); }}
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#E8E8EB',
                  fontFamily: "Space Grotesk, sans-serif",
                  fontWeight: 600,
                  fontSize: 14,
                  padding: 0,
                  pointerEvents: 'auto',
                }}
              />
            </label>
          ))}
        </div>
        <div style={{ height: 1, background: 'rgba(255,255,255,0.07)' }} />

        <div style={{ fontFamily: MONO, fontSize: 9, letterSpacing: '0.12em', color: '#A8A5AF', padding: '12px 0 8px' }}>CORNER RADIUS</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingBottom: 12 }}>
          <input
            id="ab-radius"
            type="range"
            min={0}
            max={Math.max(1, maxR)}
            value={radius}
            onChange={(e) => onChange({ radius: parseInt(e.target.value, 10) })}
            style={{ flex: 1, accentColor: accent, height: 18, pointerEvents: 'auto' }}
          />
          <span style={{ fontFamily: MONO, fontSize: 11, color: accent, minWidth: 24, textAlign: 'right' }}>{radius}</span>
        </div>
        <div style={{ height: 1, background: 'rgba(255,255,255,0.07)' }} />

        <button
          type="button"
          id="ab-delete"
          disabled={!canDelete}
          onClick={() => { if (canDelete) onDelete(); }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            width: 'calc(100% + 32px)',
            margin: '4px -16px 0',
            padding: '12px 26px 14px',
            background: 'none',
            border: 'none',
            borderBottomLeftRadius: 16,
            borderBottomRightRadius: 16,
            cursor: canDelete ? 'pointer' : 'default',
            opacity: canDelete ? 1 : 0.35,
          }}
        >
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#E07A6E" strokeWidth="1.3" strokeLinecap="round">
            <rect x="3.2" y="4.2" width="9.6" height="10" rx="1.6" />
            <path d="M1.8 4.2h12.4M6 4.2V2.6a.8.8 0 0 1 .8-.8h2.4a.8.8 0 0 1 .8.8v1.6M6.6 7v4.6M9.4 7v4.6" />
          </svg>
          <span style={{ fontFamily: MONO, fontSize: 10, letterSpacing: '0.06em', color: '#E07A6E' }}>DELETE ARTBOARD</span>
        </button>
      </div>
    </>
  );
};
