/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * SwapIconSheet: the icon swap picker. Two sources: the Ink catalog (205
 * lucide glyphs rebuilt as real path anchors, same geometry the editor edits)
 * and Brand search across the ten icon libraries the user's Icon DB indexes,
 * served live from the public Iconify API. Per-icon settings ride along like
 * the site has: stroke width, and a real .svg download for any glyph.
 * Kept out of the main bundle: the icon catalog loads lazily on first open.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { SceneNode } from '../types';
import {
  ensureCatalog,
  getCatalog,
  iconForLucideName,
  matchCatalogAnchors,
  anchorsToSvgD,
  type IconGeom,
} from '../services/blockIcons';
import {
  BRAND_LIBS,
  searchBrand,
  fetchBrandIcon,
  downloadBrandSvg,
  withStrokeWidth,
  type BrandIconData,
} from '../services/iconify';

/* mirror of iconCatalog's categories; duplicated so the sheet itself stays lazy */
const CATS = ['Currency', 'Interface', 'Marks', 'Media', 'Weather', 'Arrows', 'Communication', 'Files', 'Tech', 'Objects', 'Symbols'];

export type SwapTarget =
  | { kind: 'path'; nodeId: string }
  | { kind: 'block'; nodeId: string; iconName: string }
  | { kind: 'atom'; nodeId: string; atomId: string; iconName: string };

export type SwapPick = IconGeom & { brand?: BrandIconData };

const previewUrl = (ic: string, sel: boolean) => {
  const [prefix, name] = ic.split(':');
  return `https://api.iconify.design/${prefix}/${name}.svg?height=30&color=${encodeURIComponent(sel ? '#efe9ff' : '#e8e8ee')}`;
};

interface Props {
  target: SwapTarget | null;
  nodes: SceneNode[];
  onClose: () => void;
  onPick: (entry: SwapPick) => void;
}

export const SwapIconSheet: React.FC<Props> = ({ target, nodes, onClose, onPick }) => {
  const [list, setList] = useState<IconGeom[] | null>(() => (getCatalog() ? Array.from(getCatalog()!.values()) : null));
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>('All');
  const [src, setSrc] = useState<'ink' | 'brand'>('ink');
  const [lib, setLib] = useState<string>('all');
  const [brandIds, setBrandIds] = useState<string[] | null>(null);
  const [brandBusy, setBrandBusy] = useState(false);
  const [brandErr, setBrandErr] = useState(false);
  const [sw, setSw] = useState('');
  /* When the sheet opens from a block-icon tap, that same tap's trailing click
   * lands inside the freshly mounted sheet and would instantly pick an icon or
   * close it. Swallow clicks for a beat after the sheet opens. */
  const openedAt = useRef(0);
  const freshTap = () => performance.now() - openedAt.current < 450;

  useEffect(() => {
    let on = true;
    ensureCatalog().then((m) => { if (on) setList(Array.from(m.values())); });
    return () => { on = false; };
  }, []);

  useEffect(() => {
    if (target) { setQ(''); setCat('All'); setSrc('ink'); setLib('all'); setBrandIds(null); setBrandErr(false); openedAt.current = performance.now(); }
  }, [target]);

  /* Brand search: debounced, one query across the ten libraries (or the
   * chosen one), results grouped by library like the Icon DB grid. */
  useEffect(() => {
    if (src !== 'brand') return;
    const needle = q.trim();
    if (!needle) { setBrandIds(null); setBrandErr(false); return; }
    let on = true;
    setBrandBusy(true);
    const t = window.setTimeout(() => {
      searchBrand(needle, lib === 'all' ? undefined : lib)
        .then((ids) => { if (on) { setBrandIds(ids); setBrandErr(false); } })
        .catch(() => { if (on) setBrandErr(true); })
        .finally(() => { if (on) setBrandBusy(false); });
    }, 280);
    return () => { on = false; window.clearTimeout(t); };
  }, [src, q, lib]);

  const currentId = useMemo<string | null>(() => {
    if (!target) return null;
    if (target.kind === 'path') {
      const n = nodes.find((x) => x.id === target.nodeId);
      if (!n || n.type !== 'path') return null;
      const withIcon = n as { iconId?: string };
      if (withIcon.iconId) return withIcon.iconId;
      return matchCatalogAnchors(n.anchors)?.id ?? null;
    }
    const n = nodes.find((x) => x.id === target.nodeId);
    const cur = n ? (n as { iconOverrides?: Record<string, unknown> }).iconOverrides?.[target.iconName] : undefined;
    if (cur && typeof cur === 'object' && (cur as BrandIconData).ic) return (cur as BrandIconData).ic;
    if (typeof cur === 'string' && cur.startsWith('ic:')) return cur.slice(3);
    return iconForLucideName(target.iconName)?.id ?? null;
  }, [target, nodes]);

  const shown = useMemo(() => {
    if (!list) return [];
    const needle = q.trim().toLowerCase();
    return list.filter((e) => (cat === 'All' || e.category === cat) && (!needle || e.name.toLowerCase().includes(needle)));
  }, [list, q, cat]);

  const brandGroups = useMemo(() => {
    if (!brandIds) return [];
    const byLib = new Map<string, string[]>();
    for (const ic of brandIds) {
      const p = ic.split(':')[0];
      const arr = byLib.get(p) || [];
      arr.push(ic);
      byLib.set(p, arr);
    }
    return BRAND_LIBS.filter((l) => byLib.has(l.prefix)).map((l) => ({ lib: l, ids: byLib.get(l.prefix)! }));
  }, [brandIds]);

  const pickBrand = async (ic: string) => {
    const d = await fetchBrandIcon(ic);
    if (!d) return;
    const data = sw ? withStrokeWidth(d, sw) : d;
    onPick({ id: 'ic:' + ic, name: ic.split(':')[1] || ic, category: 'Brand', anchors: [], brand: data });
    onClose();
  };

  if (!target) return null;

  return (
    <div className="fixed inset-0 z-[90]" role="dialog" aria-label="Swap icon">
      <div className="absolute inset-0 bg-black/50" onClick={() => { if (!freshTap()) onClose(); }} />
      <div className="absolute inset-x-2 bottom-2 top-[14%] md:inset-y-2 md:left-auto md:right-2 md:w-[380px] rounded-3xl bg-surface/95 backdrop-blur-md border border-line-strong shadow-2xl flex flex-col overflow-hidden">
        <div className="pt-2 flex justify-center">
          <div className="w-9 h-1 rounded-full bg-line-strong" />
        </div>
        <div className="px-5 pt-3 pb-1 flex items-start justify-between">
          <div>
            <div className="text-[17px] font-bold text-ink leading-tight">Swap icon</div>
            <div className="text-[8.5px] tracking-widest text-ink-muted mt-0.5" style={{ fontFamily: 'ui-monospace, monospace' }}>
              KEEPS ITS SIZE, POSITION AND COLOR
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-surface-2 border border-line flex items-center justify-center text-ink-muted active:scale-95 transition"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M2 2 l10 10 M12 2 l-10 10" />
            </svg>
          </button>
        </div>
        <div className="px-5 pb-1 flex gap-1.5">
          {(['ink', 'brand'] as const).map((s) => {
            const active = src === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => { if (!freshTap()) setSrc(s); }}
                className={`px-2.5 h-[26px] rounded-full text-[9px] transition active:scale-95 border ${
                  active ? 'bg-[var(--color-select-soft)] border-[var(--color-select)] text-ink' : 'bg-surface-2 border-line text-ink-muted'
                }`}
                style={{ fontFamily: 'ui-monospace, monospace' }}
              >
                {s === 'ink' ? 'INK CATALOG' : 'BRAND LIBRARIES'}
              </button>
            );
          })}
        </div>
        {src === 'brand' && (
          <div className="px-5 pb-1 flex items-center gap-2">
            <span className="text-[9px] tracking-widest text-ink-muted" style={{ fontFamily: 'ui-monospace, monospace' }}>STROKE</span>
            <input
              type="range"
              min={0.5}
              max={4}
              step={0.25}
              value={sw || 2}
              onChange={(e) => setSw(e.target.value === '2' ? '' : e.target.value)}
              className="flex-1 h-1 accent-[#a78bfa]"
            />
            <span className="text-[9px] font-mono-tabular text-ink-muted w-7 text-right">{sw || '2'}</span>
          </div>
        )}
        <div className="px-5 py-2">
          <div className="h-9 rounded-xl bg-surface-2 border border-line flex items-center px-3 gap-2">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1.4" strokeLinecap="round">
              <circle cx="6" cy="6" r="4.2" />
              <path d="M9.2 9.2 L12 12" />
            </svg>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={src === 'ink' ? (list ? `Search ${list.length} icons` : 'Loading icons…') : `Search ${BRAND_LIBS.length} libraries`}
              className="bg-transparent outline-none focus-visible:outline-2 focus-visible:outline-offset-2 text-[12px] text-ink placeholder:text-ink-muted flex-1 min-w-0"
            />
          </div>
        </div>
        {src === 'ink' && list && (
          <div className="px-5 pb-2 flex flex-wrap gap-1.5">
            {['All', ...CATS].map((c) => {
              const active = c === cat;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCat(c)}
                  className={`px-2.5 h-[26px] rounded-full text-[9px] transition active:scale-95 border ${
                    active
                      ? 'bg-[var(--color-select-soft)] border-[var(--color-select)] text-ink'
                      : 'bg-surface-2 border-line text-ink-muted'
                  }`}
                  style={{ fontFamily: 'ui-monospace, monospace' }}
                >
                  {c}
                </button>
              );
            })}
          </div>
        )}
        {src === 'brand' && (
          <div className="px-5 pb-2 flex flex-wrap gap-1.5">
            {[{ prefix: 'all', name: 'All' }, ...BRAND_LIBS].map((l) => {
              const active = lib === l.prefix;
              return (
                <button
                  key={l.prefix}
                  type="button"
                  onClick={() => setLib(l.prefix)}
                  className={`px-2.5 h-[26px] rounded-full text-[9px] transition active:scale-95 border ${
                    active ? 'bg-[var(--color-select-soft)] border-[var(--color-select)] text-ink' : 'bg-surface-2 border-line text-ink-muted'
                  }`}
                  style={{ fontFamily: 'ui-monospace, monospace' }}
                >
                  {l.name}
                </button>
              );
            })}
          </div>
        )}
        <div className="flex-1 overflow-y-auto px-5 pb-5">
          {src === 'ink' && (
            !list ? (
              <div className="text-[11px] text-ink-muted py-6 text-center">Loading icons…</div>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {shown.map((e) => {
                  const cur = e.id === currentId;
                  return (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => { if (freshTap()) return; onPick(e); onClose(); }}
                      className={`rounded-xl p-2 pt-2.5 flex flex-col items-center gap-1.5 transition active:scale-95 border ${
                        cur ? 'bg-[var(--color-select-soft)] border-[var(--color-select)]' : 'bg-surface-2 border-line hover:border-line-strong'
                      }`}
                    >
                      <svg viewBox="0 0 96 96" className="w-8 h-8" aria-hidden="true">
                        <path
                          d={anchorsToSvgD(e.anchors, !!e.anchors[e.anchors.length - 1]?.close)}
                          fill="none"
                          stroke={cur ? '#efe9ff' : '#e8e8ee'}
                          strokeWidth={8}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span
                        className={`text-[7px] leading-none truncate max-w-full ${cur ? 'text-select' : 'text-ink-muted'}`}
                        style={{ fontFamily: 'ui-monospace, monospace' }}
                      >
                        {cur ? 'CURRENT' : e.name.toUpperCase()}
                      </span>
                    </button>
                  );
                })}
                {shown.length === 0 && (
                  <div className="col-span-4 text-[11px] text-ink-muted py-6 text-center">No icon matches “{q}”.</div>
                )}
              </div>
            )
          )}
          {src === 'brand' && (
            !q.trim() ? (
              <div className="text-[11px] text-ink-muted py-6 text-center leading-relaxed">
                Search ten icon libraries — {BRAND_LIBS.map((l) => l.name).join(', ')}.
                <br />Pick a glyph, set its stroke, download the .svg.
              </div>
            ) : brandBusy && !brandIds ? (
              <div className="text-[11px] text-ink-muted py-6 text-center">Searching…</div>
            ) : brandErr ? (
              <div className="text-[11px] text-ink-muted py-6 text-center">Search failed — try again.</div>
            ) : (
              <div className="space-y-3">
                {brandGroups.map(({ lib: l, ids }) => (
                  <div key={l.prefix}>
                    <div className="text-[8.5px] tracking-widest text-ink-muted mb-1" style={{ fontFamily: 'ui-monospace, monospace' }}>
                      {l.name.toUpperCase()} · {ids.length}
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {ids.map((ic) => {
                        const cur = currentId === ic;
                        return (
                          <div
                            key={ic}
                            className={`relative rounded-xl p-2 pt-2.5 flex flex-col items-center gap-1.5 transition active:scale-95 border ${
                              cur ? 'bg-[var(--color-select-soft)] border-[var(--color-select)]' : 'bg-surface-2 border-line'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => { if (freshTap()) return; void pickBrand(ic); }}
                              className="flex flex-col items-center gap-1.5 w-full"
                            >
                              <img src={previewUrl(ic, cur)} alt="" className="w-[30px] h-[30px]" loading="lazy" />
                              <span
                                className={`text-[7px] leading-none truncate max-w-full ${cur ? 'text-select' : 'text-ink-muted'}`}
                                style={{ fontFamily: 'ui-monospace, monospace' }}
                              >
                                {cur ? 'CURRENT' : (ic.split(':')[1] || '').toUpperCase()}
                              </span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Download ${ic} as svg`}
                              onClick={(ev) => { ev.stopPropagation(); void downloadBrandSvg(ic, { strokeWidth: sw || undefined }); }}
                              className="absolute top-1 right-1 w-4 h-4 rounded-md bg-surface-2 border border-line flex items-center justify-center text-ink-muted active:scale-90"
                            >
                              <svg width="8" height="8" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M5 1v5M2.6 3.8 5 6.2l2.4-2.4M1.5 8.5h7" />
                              </svg>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {brandIds && brandGroups.length === 0 && (
                  <div className="text-[11px] text-ink-muted py-6 text-center">No matches in the ten libraries.</div>
                )}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};
