/**
 * Ink on dark: imported artwork is usually authored for white paper, so its
 * near-black inks sit ink-on-ink against the dark board. When the board theme
 * is dark, flip any ink color below the luminance threshold to its channel
 * inverse so it reads; on the light theme imports stay untouched.
 */
const DARK_LUM = 0.22;

export function isDarkTheme(): boolean {
  try {
    return localStorage.getItem('ink-studio-theme') !== 'light';
  } catch {
    return true;
  }
}

export function inkLuminance(r: number, g: number, b: number): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function parseColor(s: string): [number, number, number] | null {
  const c = s.trim();
  let hex = '';
  if (c.startsWith('#')) hex = c.slice(1);
  if (hex.length === 3) hex = hex.split('').map((ch) => ch + ch).join('');
  if (/^[0-9a-fA-F]{6}$/.test(hex)) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  const m = c.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const parts = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    if (parts.length >= 3 && parts.slice(0, 3).every((n) => !Number.isNaN(n))) {
      return [parts[0], parts[1], parts[2]];
    }
  }
  return null;
}

export function flipDarkInk(color: string | null | undefined, dark: boolean): string | null | undefined {
  if (color == null || !dark) return color;
  const rgb = parseColor(String(color));
  if (!rgb) return color;
  if (inkLuminance(rgb[0], rgb[1], rgb[2]) >= DARK_LUM) return color;
  const inv = rgb.map((v) => 255 - Math.min(255, Math.max(0, Math.round(v))));
  return '#' + inv.map((v) => v.toString(16).padStart(2, '0')).join('');
}

/** Flip an imported node's ink in place (skips image nodes; their fill is a placeholder). */
export function flipNodeInk(
  node: { type: string; fill?: string | { type: 'linear' }; stroke?: string; textColor?: string },
  dark: boolean
): void {
  if (!dark || node.type === 'image') return;
  /* Gradient fills are objects, not a hex string: leave them untouched. */
  if (typeof node.fill === 'string' && node.fill !== 'transparent') {
    const flipped = flipDarkInk(node.fill, true);
    if (typeof flipped === 'string') node.fill = flipped;
  }
  if (node.stroke && node.stroke !== 'transparent') node.stroke = flipDarkInk(node.stroke, true) as string;
  if (node.textColor) node.textColor = flipDarkInk(node.textColor, true) as string;
}
