/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface GoogleFontOption {
  family: string;
  category: 'sans-serif' | 'serif' | 'monospace' | 'display';
}

export const CURATED_GOOGLE_FONTS: GoogleFontOption[] = [
  { family: 'Plus Jakarta Sans', category: 'sans-serif' },
  { family: 'JetBrains Mono', category: 'monospace' },
  { family: 'DM Sans', category: 'sans-serif' },
  { family: 'Oswald', category: 'display' },
  { family: 'Fraunces', category: 'serif' },
  { family: 'Syne', category: 'display' },
  { family: 'Playfair Display', category: 'serif' },
  { family: 'Bricolage Grotesque', category: 'sans-serif' },
  { family: 'Space Mono', category: 'monospace' },
  { family: 'Instrument Serif', category: 'serif' },
  // Curated Free Fonts additions (are.na channel, Dec 4, 2026)
  { family: 'Onest', category: 'sans-serif' },
  { family: 'Montserrat', category: 'sans-serif' },
  { family: 'Work Sans', category: 'sans-serif' },
  { family: 'Cabin', category: 'sans-serif' },
  { family: 'Questrial', category: 'sans-serif' },
  { family: 'Athiti', category: 'sans-serif' },
  { family: 'Sora', category: 'sans-serif' },
  { family: 'Rethink Sans', category: 'sans-serif' },
  { family: 'Young Serif', category: 'serif' },
  { family: 'Courier Prime', category: 'monospace' },
  { family: 'Xanh Mono', category: 'monospace' },
  { family: 'Sometype Mono', category: 'monospace' },
  { family: 'Kode Mono', category: 'monospace' },
  { family: 'Pixelify Sans', category: 'display' },
  { family: 'Caprasimo', category: 'display' },
  { family: 'Jacquarda Bastarda 9', category: 'display' },
  { family: 'Ojuju', category: 'display' },
  { family: 'Madimi One', category: 'display' },
  { family: 'UnifrakturMaguntia', category: 'display' },
];

const loadedFamilies = new Set<string>([
  'Plus Jakarta Sans',
  'JetBrains Mono',
  'DM Sans',
  'Oswald',
  'Fraunces',
]);

export function sanitizeGoogleFontFamily(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9 \-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 64);
}

import { inApp } from '../../lib/shell';

/**
 * Dynamically injects a Google Fonts CSS2 stylesheet into <head> so any Google Font
 * entered by the user renders live on the SVG canvas and cards.
 */
export function ensureGoogleFontLoaded(family?: string): string {
  if (!family) return 'Plus Jakarta Sans';
  const clean = sanitizeGoogleFontFamily(family);
  if (!clean) return 'Plus Jakarta Sans';
  /* The APK has no network. */
  if (inApp()) return clean;

  if (typeof document !== 'undefined' && !loadedFamilies.has(clean)) {
    loadedFamilies.add(clean);
    const id = `gf-${clean.toLowerCase().replace(/\s+/g, '-')}`;
    if (!document.getElementById(id)) {
      const link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(clean).replace(
        /%20/g,
        '+'
      )}:wght@400;500;600;700&display=swap`;
      document.head.appendChild(link);
    }
  }
  return clean;
}

export function getFontCssStack(family?: string, fallback: 'sans' | 'mono' = 'sans'): string {
  const clean = family ? sanitizeGoogleFontFamily(family) : '';
  if (!clean) {
    return fallback === 'mono'
      ? "'JetBrains Mono', ui-monospace, monospace"
      : "'Plus Jakarta Sans', -apple-system, sans-serif";
  }
  const curated = CURATED_GOOGLE_FONTS.find((f) => f.family.toLowerCase() === clean.toLowerCase());
  const generic = curated?.category || (fallback === 'mono' ? 'monospace' : 'sans-serif');
  return `'${clean}', ${generic}`;
}
