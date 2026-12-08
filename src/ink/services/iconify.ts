/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Brand icon libraries: the ten icon families the user's Icon DB indexes,
 * served live from the public Iconify API (CORS open, no key). A picked icon
 * is stored as its real SVG body plus the root viewBox, so every renderer
 * (bencho shim, source harness, atom edits) applies it verbatim while keeping
 * the block's own color, size and stroke.
 */
export interface BrandIconData {
  /** Iconify id, e.g. 'tabler:home'. */
  ic: string;
  /** The source svg's viewBox, e.g. '0 0 256 256'. */
  vb: string;
  /** Inner svg markup (paths, groups) with its own stroke/fill attrs. */
  body: string;
}

export const BRAND_LIBS: { prefix: string; name: string }[] = [
  { prefix: 'lucide', name: 'Lucide' },
  { prefix: 'tabler', name: 'Tabler' },
  { prefix: 'ph', name: 'Phosphor' },
  { prefix: 'ri', name: 'Remix' },
  { prefix: 'heroicons', name: 'Heroicons' },
  { prefix: 'hugeicons', name: 'Hugeicons' },
  { prefix: 'iconoir', name: 'Iconoir' },
  { prefix: 'solar', name: 'Solar' },
  { prefix: 'bi', name: 'Bootstrap' },
  { prefix: 'material-symbols', name: 'Material Symbols' },
];

const searchCache = new Map<string, string[]>();

export async function searchBrand(q: string, prefixes?: string): Promise<string[]> {
  const needle = q.trim().toLowerCase();
  if (!needle) return [];
  const key = (prefixes || 'all') + '|' + needle;
  const hit = searchCache.get(key);
  if (hit) return hit;
  const url = new URL('https://api.iconify.design/search');
  url.searchParams.set('query', needle);
  url.searchParams.set('limit', '48');
  if (prefixes) url.searchParams.set('prefixes', prefixes);
  const r = await fetch(url.href);
  if (!r.ok) throw new Error('iconify search failed');
  const j = (await r.json()) as { icons?: string[] };
  const icons = j.icons || [];
  searchCache.set(key, icons);
  return icons;
}

const svgCache = new Map<string, BrandIconData>();

export function parseBrandSvg(svg: string, ic: string): BrandIconData | null {
  const open = svg.indexOf('<svg');
  if (open < 0) return null;
  const gt = svg.indexOf('>', open);
  if (gt < 0) return null;
  const root = svg.slice(open + 5, gt);
  const vb = /viewBox\s*=\s*"([^"]+)"/.exec(root)?.[1] || '0 0 24 24';
  const end = svg.lastIndexOf('</svg>');
  if (end < 0) return null;
  return { ic, vb, body: svg.slice(gt + 1, end) };
}

export async function fetchBrandIcon(ic: string): Promise<BrandIconData | null> {
  const hit = svgCache.get(ic);
  if (hit) return hit;
  const [prefix, name] = ic.split(':');
  if (!prefix || !name) return null;
  const r = await fetch(`https://api.iconify.design/${prefix}/${name}.svg`);
  if (!r.ok) return null;
  const data = parseBrandSvg(await r.text(), ic);
  if (data) svgCache.set(ic, data);
  return data;
}

/** Bake a stroke-width override into an icon body (site-style per-icon stroke). */
export function withStrokeWidth(d: BrandIconData, sw: string): BrandIconData {
  if (!/^[0-9.]+$/.test(sw)) return d;
  return { ...d, body: d.body.replace(/stroke-width="[^"]*"/g, `stroke-width="${sw}"`) };
}

/** Download the icon's real .svg file, optionally with stroke and color set. */
export async function downloadBrandSvg(ic: string, opts?: { strokeWidth?: string; color?: string }): Promise<void> {
  const [prefix, name] = ic.split(':');
  if (!prefix || !name) return;
  const url = new URL(`https://api.iconify.design/${prefix}/${name}.svg`);
  if (opts?.color) url.searchParams.set('color', opts.color);
  const r = await fetch(url.href);
  if (!r.ok) return;
  let svg = await r.text();
  if (opts?.strokeWidth && /^[0-9.]+$/.test(opts.strokeWidth)) {
    svg = svg.replace(/stroke-width="[^"]*"/g, `stroke-width="${opts.strokeWidth}"`);
  }
  const blob = new Blob([svg], { type: 'image/svg+xml' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${name}.svg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export type IconOverride = string | BrandIconData;
