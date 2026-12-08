/** Built-in color-prop defaults, read from each block's own source. Only props
 *  whose resting color resolves to a real hex are listed; props that are dead
 *  in the block (like's "color", signature's "ink") or that default to a name
 *  or palette get no entry, so the sheet shows them without a hex readout
 *  rather than guessing. A { swatch: key } entry resolves live from that
 *  block's swatch rows (override first, then the token default). */
export type BenchoColorDefault = string | { swatch: string };
export const BENCHO_COLOR_DEFAULTS: Record<string, Record<string, BenchoColorDefault>> = {
  'eye-tracker': { tint1: '#3b5bff', tint2: '#179c52', tint3: '#e0307f' },
  'wake-slider': { litColor: '#17181a' },
  'like': { heart: '#e5484d', btn: '#ffffff', btnOn: '#ffffff', ink: '#17181a', heartOff: '#17181a' },
  'liq-toggle': { trackOff: '#ffffff', trackOn: '#17181a', knobOff: '#d3d3d3', knobOn: '#ffffff' },
  'action-node': { cardBg: '#ffffff', ink: { swatch: 'ink' } },
  'card-swap': { cardBg: '#ffffff', ink: '#17181a' },
  'ascii-wake': { ink: '#17181a' },
};
