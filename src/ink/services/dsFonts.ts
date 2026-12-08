/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DsTypeface {
  id: string;
  label: string;
  family: string;
  file: string;
  source: string;
}

/**
 * Typefaces pulled from the user's ds-assets stash (züli packs), served locally
 * from /fonts so they load as real webfonts with no network dependency.
 */
export const DS_TYPEFACES: DsTypeface[] = [
  { id: 'luter', label: 'Luter', family: 'Luter', file: 'fonts/luter.ttf', source: 'ds-assets · züli' },
  { id: 'tunr-bold', label: 'TÜNR Bold', family: 'TUNR Bold', file: 'fonts/tunr-bold.ttf', source: 'ds-assets · züli' },
  { id: 'tunr-light', label: 'TÜNR Light', family: 'TUNR Light', file: 'fonts/tunr-light.ttf', source: 'ds-assets · züli' },
  { id: 'tunr-outline', label: 'TÜNR Outline', family: 'TUNR Outline', file: 'fonts/tunr-outline.ttf', source: 'ds-assets · züli' },
  { id: 'wixu', label: 'Wixu', family: 'Wixu', file: 'fonts/wixu.ttf', source: 'ds-assets · züli' },
  { id: 'wixu-default', label: 'Wixu Default', family: 'Wixu Default', file: 'fonts/wixu-default.ttf', source: 'ds-assets · züli' },
  { id: 'kilo', label: 'Kilo', family: 'Kilo', file: 'fonts/kilo.otf', source: 'ds-assets · züli' },
  { id: 'roadam', label: 'Roadam', family: 'Roadam', file: 'fonts/roadam.otf', source: 'ds-assets · züli' },
  { id: 'vanosky', label: 'Vanosky', family: 'Vanosky', file: 'fonts/vanosky.otf', source: 'ds-assets · züli' },
];

const loadedDsFonts = new Set<string>();

/**
 * Loads a ds-assets typeface via the FontFace API and registers it with
 * document.fonts so SVG text, chips and the specimen row can render it.
 * Returns the CSS family name to store on the node.
 */
export function ensureDsFontLoaded(id: string): string {
  const face = DS_TYPEFACES.find((f) => f.id === id);
  if (!face) return 'Plus Jakarta Sans';
  if (typeof document !== 'undefined' && typeof FontFace !== 'undefined' && !loadedDsFonts.has(face.family)) {
    loadedDsFonts.add(face.family);
    const url = `${import.meta.env.BASE_URL}${face.file}`;
    const ff = new FontFace(face.family, `url(${url})`);
    ff.load()
      .then((loaded) => {
        document.fonts.add(loaded);
      })
      .catch(() => {
        loadedDsFonts.delete(face.family);
      });
  }
  return face.family;
}

export function isDsTypefaceFamily(family?: string): boolean {
  if (!family) return false;
  return DS_TYPEFACES.some((f) => f.family === family);
}
