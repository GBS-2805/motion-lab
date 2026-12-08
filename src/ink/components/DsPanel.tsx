import React, { useMemo, useState } from 'react';
import dsData from '../data/dsAssets.json';

export interface DsEntry {
  id: string;
  name: string;
  type: string;
  brand: string;
  pack: string;
  ext: string;
  w: number | null;
  h: number | null;
  bytes: number;
  url: string;
  thumb: string | null;
}

const ITEMS = (dsData as { items: DsEntry[] }).items;
const TYPES = ['all', 'elements', 'textures', 'overlays'];
const BRANDS: Array<[string, string]> = [
  ['all', 'All'],
  ['design-syndrome', 'DS'],
  ['pixelbuddha', 'PB'],
  ['zuli', 'Züli'],
];
const EXTS = ['all', 'svg', 'png'];

const CHECKER: React.CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg,#1b1d23 25%,transparent 25%,transparent 75%,#1b1d23 75%),linear-gradient(45deg,#1b1d23 25%,#24262e 25%,#24262e 75%,#1b1d23 75%)',
  backgroundSize: '12px 12px',
  backgroundPosition: '0 0,6px 6px',
};

const fmtKb = (b: number) => (b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

export const DsPanel: React.FC<{
  open: boolean;
  onClose: () => void;
  onDrop: (e: DsEntry) => void;
}> = ({ open, onClose, onDrop }) => {
  const [type, setType] = useState('all');
  const [brand, setBrand] = useState('all');
  const [ext, setExt] = useState('all');
  const [q, setQ] = useState('');

  const items = useMemo(
    () =>
      ITEMS.filter(
        (i) =>
          (type === 'all' || i.type === type) &&
          (brand === 'all' || i.brand === brand) &&
          (ext === 'all' || i.ext === ext) &&
          (!q || i.name.toLowerCase().includes(q.trim().toLowerCase())),
      ),
    [type, brand, ext, q],
  );

  if (!open) return null;

  const chipCls = (active: boolean) =>
    `shrink-0 rounded-full px-2.5 py-1 text-[10px] tracking-wide transition-colors ${
      active
        ? 'bg-[#E3B4F5] font-semibold text-[#16161A]'
        : 'bg-[rgba(242,241,238,0.08)] text-[#f2f1ee]/70'
    }`;

  return (
    <div
      className="absolute inset-y-0 right-0 z-[60] flex w-[min(78vw,340px)] flex-col border-l bg-[rgba(12,13,16,0.84)] text-[#f2f1ee]"
      style={{
        borderColor: 'rgba(242,241,238,0.14)',
        backdropFilter: 'blur(18px) saturate(1.15)',
        WebkitBackdropFilter: 'blur(18px) saturate(1.15)',
      }}
    >
      <div className="flex items-center justify-between px-3 pb-0.5 pt-3">
        <div className="text-[10px] font-semibold tracking-[0.2em]">ASSET YARD // DS</div>
        <button
          onClick={onClose}
          aria-label="Close asset yard"
          className="flex h-7 w-7 items-center justify-center rounded-full bg-[rgba(242,241,238,0.08)] text-[#f2f1ee]/70 active:bg-[rgba(242,241,238,0.18)]"
        >
          ✕
        </button>
      </div>
      <div className="px-3 text-[9px] text-[#f2f1ee]/45">
        {items.length} of {ITEMS.length} free 2D assets · streams from ds-assets on tap
      </div>

      <div className="px-3 pt-2">
        <input
          type="search"
          value={q}
          onChange={(ev) => setQ(ev.target.value)}
          placeholder="Search assets"
          className="w-full rounded-lg border border-[rgba(242,241,238,0.14)] bg-[rgba(242,241,238,0.06)] px-2.5 py-1.5 text-[11px] text-[#f2f1ee] placeholder:text-[#f2f1ee]/35 focus:outline-none focus:ring-1 focus:ring-[#E3B4F5]/60"
        />
      </div>

      <div className="flex gap-1.5 overflow-x-auto px-3 pb-1 pt-2" style={{ scrollbarWidth: 'none' }}>
        {TYPES.map((t) => (
          <button key={t} onClick={() => setType(t)} className={chipCls(type === t)}>
            {t === 'all' ? 'All types' : t}
          </button>
        ))}
      </div>
      <div className="flex gap-1.5 overflow-x-auto px-3 pb-1" style={{ scrollbarWidth: 'none' }}>
        {BRANDS.map(([v, l]) => (
          <button key={v} onClick={() => setBrand(v)} className={chipCls(brand === v)}>
            {l === 'All' ? 'All brands' : l}
          </button>
        ))}
      </div>
      <div className="flex gap-1.5 overflow-x-auto px-3 pb-2" style={{ scrollbarWidth: 'none' }}>
        {EXTS.map((x) => (
          <button key={x} onClick={() => setExt(x)} className={chipCls(ext === x)}>
            {x === 'all' ? 'All formats' : x.toUpperCase()}
          </button>
        ))}
      </div>

      <div
        className="grid flex-1 grid-cols-2 content-start gap-2 overflow-y-auto overscroll-contain px-3 pb-8 pt-1"
        style={{ touchAction: 'pan-y' }}
      >
        {items.map((it) => (
          <button
            key={it.id}
            onClick={() => onDrop(it)}
            className="flex flex-col rounded-xl border border-[rgba(242,241,238,0.1)] bg-[rgba(242,241,238,0.04)] p-1.5 text-left transition-transform active:scale-[0.97]"
          >
            <div className="relative flex h-24 items-center justify-center overflow-hidden rounded-lg" style={CHECKER}>
              <img
                src={it.thumb || it.url}
                loading="lazy"
                alt={it.name}
                draggable={false}
                className="max-h-full max-w-full object-contain"
              />
              <span className="absolute right-1 top-1 rounded bg-[rgba(12,13,16,0.7)] px-1 py-px text-[8px] tracking-wider text-[#E3B4F5]">
                {it.ext.toUpperCase()}
              </span>
            </div>
            <div className="mt-1 truncate text-[9px] leading-tight text-[#f2f1ee]/85">{it.name}</div>
            <div className="text-[8px] text-[#f2f1ee]/45">
              {it.w && it.h ? `${it.w}×${it.h}` : 'vector'} · {fmtKb(it.bytes)}
            </div>
          </button>
        ))}
        {items.length === 0 && (
          <div className="col-span-2 py-10 text-center text-[10px] text-[#f2f1ee]/40">No assets match</div>
        )}
      </div>
    </div>
  );
};
