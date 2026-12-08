/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * TesterOverlay: the accessibility tester for the bencho block ecosystem.
 * A floating eye tab sits flush on the left screen edge, right above the
 * left wheel, and only
 * exists while the current board carries at least one bencho block (the
 * ecosystem the tester belongs to). Opening it slides a frosted panel over
 * the board: color-blind simulation modes applied to the SELECTED bencho
 * block only, a live preview of that block under the chosen mode, and real
 * WCAG contrast readouts computed from the block's own rendered colors.
 */
import type { SceneNode } from '../types';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

interface TesterOverlayProps {
  nodes: SceneNode[];
  selectedIds: string[];
  underSheet?: boolean;
}

type ModeId = 'none' | 'prot' | 'deut' | 'trit' | 'achro';

/* Viénot-style simulation matrices, applied in linear RGB (same math the
   mock preview ran). feColorMatrix with colorInterpolationFilters="linearRGB"
   reproduces them exactly in the browser. */
const MODES: { id: ModeId; label: string; matrix?: string }[] = [
  { id: 'none', label: 'NONE' },
  { id: 'prot', label: 'PROT', matrix: '0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0' },
  { id: 'deut', label: 'DEUT', matrix: '0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0' },
  { id: 'trit', label: 'TRIT', matrix: '0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0' },
  { id: 'achro', label: 'ACHRO', matrix: '0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0' },
];

const CREAM = '#F4EFE6';
const MUTED = '#A89EC4';
const SEL = 'rgba(185,167,242,0.9)';

const relLum = (r: number, g: number, b: number): number => {
  const f = (v: number) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const parseColor = (s: string): [number, number, number, number] | null => {
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const p = m[1].split(/[,/\s]+/).filter(Boolean).map(Number);
  return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
};
const ratioOf = (a: string, b: string): number | null => {
  const ca = parseColor(a);
  const cb = parseColor(b);
  if (!ca || !cb) return null;
  const la = relLum(ca[0], ca[1], ca[2]);
  const lb = relLum(cb[0], cb[1], cb[2]);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
};

/* Walk the block's real DOM: for every element that renders text, take its
   computed text color and the nearest opaque ancestor background, and score
   that pair. Worst pairs first, deduped. */
const readContrastPairs = (root: Element): { name: string; ratio: number }[] => {
  const pairs = new Map<string, number>();
  const els = root.querySelectorAll('*');
  els.forEach((el) => {
    const cs = getComputedStyle(el);
    const text = (el.textContent || '').trim();
    if (!text || cs.color === 'rgba(0, 0, 0, 0)') return;
    let bg: string | null = null;
    let hop: Element | null = el;
    /* `ownerElement` only exists on a ShadowRoot. When root is an element the
       original code compared against undefined and walked to the document, so
       resolve it once to the same value without reading a property Element
       does not have. */
    const stopAt = (root as unknown as { ownerElement?: Element | null }).ownerElement ?? null;
    while (hop && hop !== stopAt) {
      const bc = getComputedStyle(hop).backgroundColor;
      const c = parseColor(bc);
      if (c && c[3] > 0.85) {
        bg = bc;
        break;
      }
      hop = hop.parentElement;
    }
    if (!bg) bg = 'rgb(22, 22, 22)';
    const r = ratioOf(cs.color, bg);
    if (r == null) return;
    const key = `${cs.color}|${bg}`;
    const prev = pairs.get(key);
    if (prev == null || r < prev) pairs.set(key, r);
  });
  return [...pairs.entries()]
    .map(([key, r]) => {
      const [fg, bg] = key.split('|');
      const fmt = (c: string) => {
        const p = parseColor(c);
        if (!p) return c;
        return '#' + p.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
      };
      return { name: `${fmt(fg)} / ${fmt(bg)}`, ratio: r };
    })
    .sort((a, b) => a.ratio - b.ratio)
    .slice(0, 4);
};

const badgeFor = (r: number): { label: string; color: string } =>
  r >= 7 ? { label: 'AAA', color: '#6EB478' } : r >= 4.5 ? { label: 'AA', color: '#6EB478' } : r >= 3 ? { label: 'AA-L', color: '#D9A94A' } : { label: 'FAIL', color: '#EB6E6E' };

export const TesterOverlay: React.FC<TesterOverlayProps> = ({ nodes, selectedIds, underSheet }) => {
  const hasBencho = nodes.some((n) => !!n.benchoBlock);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<ModeId>('none');
  const [pairs, setPairs] = useState<{ name: string; ratio: number }[]>([]);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const selId = selectedIds[0];
  const selIsBencho = !!selId && nodes.some((n) => n.id === selId && !!n.benchoBlock);

  /* apply / clear the CVD filter on the selected block's real DOM */
  useEffect(() => {
    const all = document.querySelectorAll<HTMLElement>('[data-bencho-node]');
    all.forEach((el) => {
      el.style.filter = '';
    });
    if (mode !== 'none' && selIsBencho && selId) {
      const el = document.querySelector<HTMLElement>(`[data-bencho-node="${selId}"]`);
      if (el) el.style.filter = `url(#cvd-${mode})`;
    }
    return () => {
      document.querySelectorAll<HTMLElement>('[data-bencho-node]').forEach((el) => {
        el.style.filter = '';
      });
    };
  }, [mode, selId, selIsBencho]);

  /* rebuild the preview clone + contrast rows when the panel opens, the
     selection moves, or the mode flips */
  const rebuild = useCallback(() => {
    const host = previewRef.current;
    if (!host) return;
    host.innerHTML = '';
    setPairs([]);
    if (!open || !selIsBencho || !selId) return;
    const src = document.querySelector<HTMLElement>(`[data-bencho-node="${selId}"]`);
    if (!src) return;
    const rect = src.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return;
    const clone = src.cloneNode(true) as HTMLElement;
    clone.style.pointerEvents = 'none';
    /* the mount wrapper carries absolute board coordinates; neutralise them so
       the clone sits at the preview box origin */
    clone.style.position = 'absolute';
    clone.style.left = '0';
    clone.style.top = '0';
    clone.style.margin = '0';
    const m = MODES.find((x) => x.id === modeRef.current);
    if (m?.matrix) clone.style.filter = `url(#cvd-${m.id})`;
    const boxW = Math.min(280, host.clientWidth || 280);
    const s = boxW / rect.width;
    const wrap = document.createElement('div');
    wrap.style.cssText = `position:relative;width:${boxW}px;height:${Math.round(rect.height * s)}px;overflow:hidden;border-radius:12px;`;
    const inner = document.createElement('div');
    inner.style.cssText = `position:absolute;left:0;top:0;transform-origin:0 0;transform:scale(${s});width:${rect.width}px;height:${rect.height}px;`;
    inner.appendChild(clone);
    wrap.appendChild(inner);
    host.appendChild(wrap);
    const t = window.setTimeout(() => {
      if (src.isConnected) setPairs(readContrastPairs(src));
    }, 60);
    return () => window.clearTimeout(t);
  }, [open, selId, selIsBencho, mode]);

  useLayoutEffect(() => {
    const cleanup = rebuild();
    return typeof cleanup === 'function' ? cleanup : undefined;
  }, [rebuild]);

  if (!hasBencho) {
    /* leave the ecosystem: nothing of the tester survives */
    return null;
  }

  const activeMode = MODES.find((m) => m.id === mode)!;

  return (
    <>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          {MODES.filter((m) => m.matrix).map((m) => (
            <filter key={m.id} id={`cvd-${m.id}`} colorInterpolationFilters="linearRGB">
              <feColorMatrix type="matrix" values={m.matrix} />
            </filter>
          ))}
        </defs>
      </svg>

      {open && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 63 }}
          onPointerDown={() => setOpen(false)}
          aria-label="Close tester"
        />
      )}

      {/* eye tab: flush left, right above the left wheel */}
      <button
        type="button"
        aria-label="Open accessibility tester"
        onPointerDown={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        style={{
          position: 'fixed',
          left: 0,
          bottom: 148,
          width: 44,
          height: 64,
          borderTopRightRadius: 16,
          borderBottomRightRadius: 16,
          background: 'rgba(24,24,26,0.94)',
          border: `3px solid ${SEL}`,
          borderLeft: 'none',
          zIndex: underSheet ? 30 : 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          touchAction: 'none',
        }}
      >
        <svg width="24" height="24" viewBox="0 0 30 30" aria-hidden="true">
          <ellipse cx="15" cy="15" rx="11" ry="6.8" fill="none" stroke={CREAM} strokeWidth="2.4" />
          <circle cx="15" cy="15" r="3.6" fill={CREAM} />
        </svg>
      </button>

      {open && (
        <div
          style={{
            position: 'fixed',
            left: 0,
            top: 76,
            bottom: 'auto',
            maxHeight: 'calc(100vh - 168px)',
            width: 310,
            maxWidth: '84vw',
            overflowY: 'auto',
            background: 'rgba(22,22,24,0.9)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            border: '1px solid rgba(90,80,120,0.9)',
            borderLeft: 'none',
            borderTopRightRadius: 14,
            borderBottomRightRadius: 14,
            zIndex: 65,
            padding: '22px 22px 18px',
            color: CREAM,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="font-mono-tabular" style={{ fontSize: 20, letterSpacing: 1 }}>
              TESTER
            </span>
            <button
              type="button"
              aria-label="Close tester"
              onPointerDown={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
              style={{ color: CREAM, fontSize: 22, lineHeight: 1, padding: 4 }}
            >
              ×
            </button>
          </div>
          <div style={{ height: 1, background: 'rgba(255,255,255,0.12)', margin: '14px -22px 0' }} />

          <div className="font-mono-tabular" style={{ fontSize: 11, color: MUTED, marginTop: 16, letterSpacing: 1 }}>
            COLOR BLIND
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10, opacity: selIsBencho ? 1 : 0.4, pointerEvents: selIsBencho ? 'auto' : 'none' }}>
            {MODES.map((m) => {
              const on = m.id === mode;
              return (
                <button
                  key={m.id}
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setMode(m.id)}
                  className="font-mono-tabular"
                  style={{
                    fontSize: 12,
                    padding: '6px 12px',
                    borderRadius: 17,
                    border: on ? 'none' : '1px solid rgba(255,255,255,0.22)',
                    background: on ? CREAM : 'transparent',
                    color: on ? '#1E1C22' : 'rgba(244,239,230,0.8)',
                  }}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {selIsBencho ? (
            <>
              <div ref={previewRef} style={{ marginTop: 14 }} />
              <div className="font-mono-tabular" style={{ fontSize: 11, color: MUTED, marginTop: 18, letterSpacing: 1 }}>
                CONTRAST
              </div>
              <div style={{ marginTop: 8 }}>
                {pairs.length === 0 && (
                  <div className="font-mono-tabular" style={{ fontSize: 11, color: 'rgba(244,239,230,0.5)' }}>
                    READING THE BLOCK…
                  </div>
                )}
                {pairs.map((p) => {
                  const b = badgeFor(p.ratio);
                  return (
                    <div key={p.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 0' }}>
                      <span className="font-mono-tabular" style={{ fontSize: 11, color: 'rgba(244,239,230,0.85)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginRight: 8 }}>
                        {p.name}
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                        <span className="font-mono-tabular" style={{ fontSize: 12 }}>
                          {p.ratio.toFixed(1)}:1
                        </span>
                        <span
                          className="font-mono-tabular"
                          style={{ fontSize: 10, padding: '2px 8px', borderRadius: 10, border: `1px solid ${b.color}`, color: b.color }}
                        >
                          {b.label}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="font-mono-tabular" style={{ fontSize: 12, color: 'rgba(244,239,230,0.55)', marginTop: 20, lineHeight: 1.7 }}>
              TAP A BENCHO BLOCK TO TEST IT
            </div>
          )}

          <div className="font-mono-tabular" style={{ fontSize: 10, color: 'rgba(244,239,230,0.4)', marginTop: 18, letterSpacing: 0.5 }}>
            APPLIES TO THE SELECTED BLOCK ONLY · {activeMode.label}
          </div>
        </div>
      )}
    </>
  );
};
