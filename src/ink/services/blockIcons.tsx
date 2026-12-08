/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * blockIcons: the icon-swap runtime. Every stock catalog icon is real path
 * geometry (PathAnchor atoms), so a swapped icon keeps its size, position and
 * color and stays fully editable in direct select. Bencho blocks read lucide
 * icons through the lucideShim, which consults the per-node override map held
 * on the block's SceneNode (node.iconOverrides) and renders the chosen
 * catalog icon's real path data in place of the lucide glyph.
 */
import React, { createContext, useContext, useEffect, useState } from 'react';
import type { PathAnchor } from '../types';
import type { IconOverride } from './iconify';

export interface IconGeom {
  id: string;
  name: string;
  category: string;
  anchors: PathAnchor[];
}

let cache: Map<string, IconGeom> | null = null;
let pending: Promise<Map<string, IconGeom>> | null = null;
const listeners = new Set<() => void>();

function ingest(m: { ICON_CATALOG: { id: string; name: string; anchors: PathAnchor[] }[] }) {
  const map = new Map<string, IconGeom>();
  for (const e of m.ICON_CATALOG as { id: string; name: string; category: string; anchors: PathAnchor[] }[]) map.set(e.id, { id: e.id, name: e.name, category: e.category, anchors: e.anchors });
  cache = map;
  for (const l of listeners) l();
  return map;
}

/** Loads the (lazy) icon catalog once and answers every later call from cache. */
export function ensureCatalog(): Promise<Map<string, IconGeom>> {
  if (cache) return Promise.resolve(cache);
  if (!pending) pending = import('./iconCatalog').then(ingest);
  return pending;
}

/** Synchronous read; null until ensureCatalog has resolved at least once. */
export function getCatalog(): Map<string, IconGeom> | null {
  return cache;
}

/** lucide component name -> catalog id ("CircleCheck" -> "circle-check"). */
export function lucideToCatalogId(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .toLowerCase();
}

export function iconForLucideName(name: string): IconGeom | null {
  if (!cache) return null;
  return cache.get(lucideToCatalogId(name)) || null;
}

/** True when a path node's anchors are a catalog icon (old boards dropped icons before iconId existed). */
export function matchCatalogAnchors(anchors: PathAnchor[] | undefined): IconGeom | null {
  if (!cache || !anchors || anchors.length === 0) return null;
  const a0 = anchors[0];
  for (const e of cache.values()) {
    const b0 = e.anchors[0];
    if (e.anchors.length === anchors.length && Math.abs(b0.x - a0.x) < 0.01 && Math.abs(b0.y - a0.y) < 0.01) return e;
  }
  return null;
}

export interface BlockIconCtxValue {
  overrides: Record<string, IconOverride> | undefined;
  /** The bencho dir of the block currently rendering, for icon registration. */
  dir?: string;
}

/** dir -> lucide icon names that block rendered (drives the inspector's Icons list). */
const blockIconRegistry = new Map<string, Set<string>>();
export function registerBlockIcon(dir: string, name: string) {
  let s = blockIconRegistry.get(dir);
  if (!s) { s = new Set(); blockIconRegistry.set(dir, s); }
  s.add(name);
}
export function getBlockIcons(dir: string | undefined): string[] {
  if (!dir) return [];
  return Array.from(blockIconRegistry.get(dir) ?? []);
}

export const BlockIconCtx = createContext<BlockIconCtxValue>({ overrides: undefined });

export function anchorsToSvgD(anchors: PathAnchor[], closed: boolean): string {
  const n = anchors.length;
  if (n === 0) return '';
  const P = (i: number) => anchors[i % n];
  const segs = [`M ${P(0).x.toFixed(3)} ${P(0).y.toFixed(3)}`];
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const cur = P(i);
    const nxt = P(i + 1);
    segs.push(`C ${cur.outX.toFixed(3)} ${cur.outY.toFixed(3)} ${nxt.inX.toFixed(3)} ${nxt.inY.toFixed(3)} ${nxt.x.toFixed(3)} ${nxt.y.toFixed(3)}`);
  }
  if (closed) segs.push('Z');
  return segs.join(' ');
}

/** Wraps a lucide icon component so it renders catalog path data when overridden. Touch behavior stays the block's own; swaps are driven from the inspector only. */
export function wrapLucide(name: string, C: React.ComponentType<any>): React.ComponentType<any> {
  const Wrapped: React.FC<any> = (props) => {
    const ctx = useContext(BlockIconCtx);
    const overrideRaw = ctx.overrides?.[name];
    const brand = overrideRaw && typeof overrideRaw === 'object' ? overrideRaw : null;
    const overrideId = brand ? null : (overrideRaw as string | undefined);
    const [geom, setGeom] = useState<IconGeom | null>(overrideId ? (cache?.get(overrideId) ?? null) : null);
    useEffect(() => {
      if (!overrideId) { if (!brand) setGeom(null); return; }
      const hit = cache?.get(overrideId) ?? null;
      if (hit) { setGeom(hit); return; }
      let on = true;
      const bump = () => { if (on) setGeom(cache?.get(overrideId) ?? null); };
      listeners.add(bump);
      ensureCatalog();
      return () => { on = false; listeners.delete(bump); };
    }, [overrideId]);
    useEffect(() => {
      if (ctx.dir) registerBlockIcon(ctx.dir, name);
    }, [ctx.dir]);
    if (brand) {
      const { size, width, height, className, style, ...rest } = props;
      const wpx = size ?? width ?? 24;
      const hpx = height ?? wpx;
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          {...rest}
          width={wpx}
          height={hpx}
          viewBox={brand.vb}
          fill="none"
          stroke="currentColor"
          className={className}
          style={style}
          dangerouslySetInnerHTML={{ __html: brand.body }}
        />
      );
    }
    if (geom) {
      const { size, width, height, strokeWidth = 2, color, fill, className, style, ...rest } = props;
      const wpx = size ?? width ?? 24;
      const hpx = height ?? wpx;
      return (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          {...rest}
          width={wpx}
          height={hpx}
          viewBox="0 0 96 96"
          fill={fill ?? 'none'}
          stroke={color ?? 'currentColor'}
          strokeWidth={strokeWidth * 4}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          style={style}
        >
          <path d={anchorsToSvgD(geom.anchors, !!geom.anchors[geom.anchors.length - 1]?.close)} />
        </svg>
      );
    }
    return <C {...props} />;
  };
  Wrapped.displayName = `IconSwap(${name})`;
  return Wrapped;
}
