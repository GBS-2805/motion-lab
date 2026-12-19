/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import type { Artboard } from '../types';
import { DEVICE_FINISHES, deviceFrameFor, deviceFrameOptions } from '../services/deviceFrames';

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
const SECTION_LABEL: React.CSSProperties = {
  fontFamily: MONO,
  fontSize: 9,
  letterSpacing: '0.12em',
  color: '#A8A5AF',
  padding: '12px 0 8px',
};
const FINISH_CHOICES = [
  { id: '', name: 'Auto', swatch: '' },
  ...DEVICE_FINISHES.map((f) => ({ id: f.id, name: f.name, swatch: f.body })),
];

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

  const device = deviceFrameFor(artboard.device);
  const locked = device !== null;
  const maxR = Math.max(0, Math.floor(Math.min(artboard.width, artboard.height) / 2));
  const radius = Math.min(artboard.radius ?? 16, maxR);
  const label = (artboard.name.split(' ')[0] || 'AB').toUpperCase().slice(0, 6);

  const commitSize = (which: 'w' | 'h', raw: string) => {
    if (locked) {
      setWText(String(Math.round(artboard.width)));
      setHText(String(Math.round(artboard.height)));
      return;
    }
    const n = parseInt(raw, 10);
    if (!Number.isFinite(n)) {
      setWText(String(Math.round(artboard.width)));
      setHText(String(Math.round(artboard.height)));
      return;
    }
    const clamped = Math.max(40, Math.min(4000, n));
    onChange(which === 'w' ? { width: clamped } : { height: clamped });
  };

  const left = Math.max(8, Math.min(x, window.innerWidth - 254));
  const top = Math.max(70, Math.min(y, window.innerHeight - 470));
  const frame = deviceFrameFor(artboard.device, artboard.deviceFinish);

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
          width: 246,
          maxHeight: 'calc(100vh - 90px)',
          overflowY: 'auto',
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

        <div style={SECTION_LABEL}>BACKGROUND</div>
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

        <div style={SECTION_LABEL}>SIZE</div>
        <div style={{ display: 'flex', gap: 10, paddingBottom: 12 }}>
          {([
            { key: 'w' as const, tag: 'W (PX)', val: wText, set: setWText },
            { key: 'h' as const, tag: 'H (PX)', val: hText, set: setHText },
          ]).map((f) => (
            <label
              key={f.key}
              title={locked ? 'Device size is fixed to the real screen' : undefined}
              style={{
                flex: 1,
                display: 'block',
                height: 38,
                borderRadius: 10,
                background: '#1E1D22',
                border: '1px solid rgba(255,255,255,0.14)',
                padding: '5px 10px 4px',
                boxSizing: 'border-box',
                opacity: locked ? 0.55 : 1,
              }}
            >
              <span style={{ display: 'block', fontFamily: MONO, fontSize: 8, letterSpacing: '0.1em', color: '#A8A5AF' }}>{f.tag}</span>
              <input
                id={`ab-${f.key}-input`}
                type="text"
                inputMode="numeric"
                value={f.val}
                disabled={locked}
                onChange={(e) => { if (!locked) f.set(e.target.value.replace(/[^0-9]/g, '')); }}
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

        <div style={SECTION_LABEL}>DEVICE FRAME</div>
        <select
          id="ab-device"
          aria-label="Device frame"
          value={frame ? artboard.device ?? '' : ''}
          onChange={(e) => {
            const next = deviceFrameFor(e.target.value);
            onChange({
              device: next?.id,
              deviceFinish: next ? artboard.deviceFinish : undefined,
              ...(next ? { width: next.screenWidth, height: next.screenHeight } : {}),
            });
          }}
          style={{
            width: '100%',
            height: 36,
            borderRadius: 10,
            background: '#1E1D22',
            border: '1px solid rgba(255,255,255,0.14)',
            color: '#E8E8EB',
            fontFamily: MONO,
            fontSize: 11,
            padding: '0 8px',
            marginBottom: 10,
            pointerEvents: 'auto',
          }}
        >
          <option value="">No frame</option>
          {deviceFrameOptions().map((f) => (
            <option key={f.id} value={f.id}>{f.name}</option>
          ))}
        </select>
        {frame && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingBottom: 12 }}>
            {FINISH_CHOICES.map((f) => {
              const selected = (artboard.deviceFinish ?? '') === f.id;
              return (
                <button
                  key={f.id || 'auto'}
                  type="button"
                  aria-label={`${f.name} frame colour`}
                  aria-pressed={selected}
                  onClick={() => onChange({ deviceFinish: f.id || undefined })}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    height: 26,
                    padding: '0 8px',
                    borderRadius: 8,
                    background: selected ? 'rgba(255,255,255,0.14)' : '#1E1D22',
                    border: `1px solid ${selected ? accent : 'rgba(255,255,255,0.14)'}`,
                    color: '#E8E8EB',
                    fontFamily: MONO,
                    fontSize: 9,
                    letterSpacing: '0.04em',
                    cursor: 'pointer',
                  }}
                >
                  {f.swatch && (
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: f.swatch, display: 'inline-block' }} />
                  )}
                  {f.name}
                </button>
              );
            })}
          </div>
        )}
        <div style={{ height: 1, background: 'rgba(255,255,255,0.07)' }} />

        <div style={SECTION_LABEL}>CORNER RADIUS</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingBottom: 12 }}>
          <input
            id="ab-radius"
            type="range"
            min={0}
            max={Math.max(1, maxR)}
            value={device ? Math.round(device.screenRadius) : radius}
            disabled={locked}
            onChange={(e) => { if (!locked) onChange({ radius: parseInt(e.target.value, 10) }); }}
            style={{ flex: 1, accentColor: accent, height: 18, pointerEvents: 'auto', opacity: locked ? 0.55 : 1 }}
          />
          <span style={{ fontFamily: MONO, fontSize: 11, color: accent, minWidth: 24, textAlign: 'right' }}>
            {device ? Math.round(device.screenRadius) : radius}
          </span>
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
