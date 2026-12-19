/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Real device mockup frames for artboard presets. Geometry is in the same
 * units as the artboard (CSS px on web, dp on Android): the artboard itself is
 * the screen, and the frame is drawn around it.
 */

export type DeviceKind = 'phone' | 'tablet' | 'laptop';

export interface DeviceCutout {
  type: 'island' | 'notch' | 'punch' | 'none' | 'flip-cover';
  width: number;
  height: number;
  /** Distance from the top edge of the screen. */
  top: number;
  radius: number;
}

export interface DeviceButton {
  side: 'left' | 'right' | 'top';
  /** From the screen top for left/right buttons, from the screen left for top buttons. */
  offset: number;
  length: number;
}

export interface DeviceHomeIndicator {
  width: number;
  height: number;
  /** Distance from the bottom edge of the screen. */
  bottom: number;
  /** Horizontal shift from the screen centre (Flip7 cover keeps it left of the cameras). */
  offsetX?: number;
}

export interface DeviceBase {
  /** Gap between the lid bottom and the deck (hinge). */
  thickness: number;
  height: number;
  /** Extra deck width on each side of the lid. */
  spread: number;
  trackpadWidth: number;
  trackpadHeight: number;
}

export interface DeviceFrame {
  id: string;
  name: string;
  kind: DeviceKind;
  bezel: number;
  bezelBottom: number;
  screenRadius: number;
  /** Top screen corner radius when it differs from the bottom (Flip7 cover). */
  screenRadiusTop?: number;
  /** Width of the fold hinge spine outside the left edge (0 when unfolded). */
  hinge?: number;
  /** Metal rim thickness outside the black glass bezel. */
  rim: number;
  body: string;
  rimEdge: string;
  glass: string;
  cutout: DeviceCutout;
  /** Small front camera dot in the bezel. */
  cameraDot: boolean;
  /** Bezel side that holds the camera dot; default top. */
  cameraDotSide?: 'top' | 'left' | 'right';
  homeIndicator: DeviceHomeIndicator | null;
  buttons: DeviceButton[];
  base: DeviceBase | null;
}

export interface DeviceMargins {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface CornerRadii {
  tl: number;
  tr: number;
  br: number;
  bl: number;
}

/** How far a side/top button sticks out past the metal frame. */
export const DEVICE_BUTTON_OUT = 4.5;

/** Frame colours a user can put on any device frame. */
export interface DeviceFinish {
  id: string;
  name: string;
  body: string;
  rimEdge: string;
}

export const DEVICE_FINISHES: DeviceFinish[] = [
  { id: 'silver', name: 'Silver', body: '#C9CDD3', rimEdge: '#F2F3F5' },
  { id: 'graphite', name: 'Graphite', body: '#3A3C40', rimEdge: '#8A8E95' },
  { id: 'gold', name: 'Gold', body: '#C7A56A', rimEdge: '#EAD3A2' },
  { id: 'blue', name: 'Blue', body: '#3D5A80', rimEdge: '#9AB7D8' },
];

const IPHONE_BODY = {
  bezel: 11,
  bezelBottom: 11,
  screenRadius: 55,
  rim: 4,
  body: '#9A958E',
  rimEdge: '#D6D0C7',
  glass: '#08080A',
  cutout: { type: 'island' as const, width: 126, height: 37, top: 11, radius: 18.5 },
  cameraDot: false,
  homeIndicator: { width: 134, height: 5, bottom: 8 },
  base: null,
};

const DEVICE_FRAME_LIST: DeviceFrame[] = [
  {
    ...IPHONE_BODY,
    id: 'iphone-15-pro',
    name: 'iPhone 15 Pro',
    kind: 'phone',
    buttons: [
      { side: 'left', offset: 110, length: 26 },
      { side: 'left', offset: 162, length: 52 },
      { side: 'left', offset: 226, length: 52 },
      { side: 'right', offset: 200, length: 86 },
    ],
  },
  {
    ...IPHONE_BODY,
    id: 'iphone-15-pro-max',
    name: 'iPhone 15 Pro Max',
    kind: 'phone',
    buttons: [
      { side: 'left', offset: 118, length: 28 },
      { side: 'left', offset: 174, length: 56 },
      { side: 'left', offset: 242, length: 56 },
      { side: 'right', offset: 216, length: 94 },
    ],
  },
  {
    id: 'pixel-8',
    name: 'Google Pixel 8',
    kind: 'phone',
    bezel: 10,
    bezelBottom: 10,
    screenRadius: 28,
    rim: 3.5,
    body: '#3C4043',
    rimEdge: '#8A9097',
    glass: '#08090A',
    cutout: { type: 'punch', width: 12, height: 12, top: 10, radius: 6 },
    cameraDot: false,
    homeIndicator: { width: 108, height: 4, bottom: 8 },
    buttons: [
      { side: 'right', offset: 150, length: 74 },
      { side: 'right', offset: 238, length: 44 },
    ],
    base: null,
  },
  {
    id: 'galaxy-s24',
    name: 'Samsung Galaxy S24',
    kind: 'phone',
    bezel: 9,
    bezelBottom: 9,
    screenRadius: 26,
    rim: 3,
    body: '#44464B',
    rimEdge: '#959AA1',
    glass: '#070708',
    cutout: { type: 'punch', width: 11, height: 11, top: 9, radius: 5.5 },
    cameraDot: false,
    homeIndicator: { width: 108, height: 4, bottom: 8 },
    buttons: [
      { side: 'right', offset: 120, length: 66 },
      { side: 'right', offset: 200, length: 44 },
    ],
    base: null,
  },
  {
    // Unfolded main screen: 1080 x 2520 px at 480 dpi (3x) = 360 x 840 dp.
    id: 'galaxy-z-flip7',
    name: 'Samsung Galaxy Z Flip7',
    kind: 'phone',
    bezel: 8,
    bezelBottom: 8,
    screenRadius: 22,
    rim: 3.5,
    body: '#3E4045',
    rimEdge: '#8E9298',
    glass: '#08080A',
    cutout: { type: 'punch', width: 24, height: 24, top: 10, radius: 12 },
    cameraDot: false,
    homeIndicator: { width: 108, height: 4, bottom: 8 },
    buttons: [
      { side: 'right', offset: 150, length: 64 },
      { side: 'right', offset: 240, length: 48 },
    ],
    base: null,
  },
  {
    // Folded cover screen: 948 x 1048 px at 420 dpi (2.625x) = 361.14 x 399.24 dp.
    // Sharp top corners (6.1 dp), large bottom corners (41.14 dp), and the
    // dual camera + flash island cut out of the bottom-right corner.
    id: 'galaxy-z-flip7-cover',
    name: 'Samsung Galaxy Z Flip7 Cover',
    kind: 'phone',
    bezel: 5,
    bezelBottom: 6,
    screenRadius: 41.14,
    screenRadiusTop: 6.14,
    hinge: 7,
    rim: 3,
    body: '#3E4045',
    rimEdge: '#8E9298',
    glass: '#08080A',
    cutout: { type: 'flip-cover', width: 198.1, height: 83.81, top: 315.43, radius: 28 },
    cameraDot: false,
    homeIndicator: { width: 96, height: 4, bottom: 8, offsetX: -98 },
    buttons: [
      { side: 'right', offset: 74, length: 46 },
      { side: 'right', offset: 136, length: 36 },
    ],
    base: null,
  },
  {
    ...IPHONE_BODY,
    id: 'iphone-16',
    name: 'iPhone 16',
    kind: 'phone',
    body: '#4C8E8A',
    rimEdge: '#9CC9C5',
    buttons: [
      { side: 'left', offset: 110, length: 26 },
      { side: 'left', offset: 162, length: 52 },
      { side: 'left', offset: 226, length: 52 },
      { side: 'right', offset: 258, length: 36 },
    ],
  },
  {
    ...IPHONE_BODY,
    id: 'iphone-16-pro',
    name: 'iPhone 16 Pro',
    kind: 'phone',
    screenRadius: 55,
    body: '#B49B7F',
    rimEdge: '#E0CDB4',
    buttons: [
      { side: 'left', offset: 112, length: 28 },
      { side: 'left', offset: 166, length: 56 },
      { side: 'left', offset: 232, length: 56 },
      { side: 'right', offset: 268, length: 38 },
    ],
  },
  {
    ...IPHONE_BODY,
    id: 'iphone-16-pro-max',
    name: 'iPhone 16 Pro Max',
    kind: 'phone',
    body: '#B49B7F',
    rimEdge: '#E0CDB4',
    buttons: [
      { side: 'left', offset: 120, length: 30 },
      { side: 'left', offset: 178, length: 60 },
      { side: 'left', offset: 248, length: 60 },
      { side: 'right', offset: 286, length: 42 },
    ],
  },
  {
    id: 'pixel-9',
    name: 'Google Pixel 9',
    kind: 'phone',
    bezel: 10,
    bezelBottom: 10,
    screenRadius: 28,
    rim: 3.5,
    body: '#43474C',
    rimEdge: '#9BA1A8',
    glass: '#08090A',
    cutout: { type: 'punch', width: 12, height: 12, top: 10, radius: 6 },
    cameraDot: false,
    homeIndicator: { width: 108, height: 4, bottom: 8 },
    buttons: [
      { side: 'right', offset: 150, length: 74 },
      { side: 'right', offset: 238, length: 44 },
    ],
    base: null,
  },
  {
    id: 'galaxy-s25',
    name: 'Samsung Galaxy S25',
    kind: 'phone',
    bezel: 9,
    bezelBottom: 9,
    screenRadius: 26,
    rim: 3,
    body: '#2C3A4D',
    rimEdge: '#7C8DA4',
    glass: '#070708',
    cutout: { type: 'punch', width: 11, height: 11, top: 9, radius: 5.5 },
    cameraDot: false,
    homeIndicator: { width: 108, height: 4, bottom: 8 },
    buttons: [
      { side: 'right', offset: 120, length: 66 },
      { side: 'right', offset: 200, length: 44 },
    ],
    base: null,
  },
  {
    id: 'ipad-pro-11-m4',
    name: 'iPad Pro 11-inch (M4)',
    kind: 'tablet',
    bezel: 18,
    bezelBottom: 18,
    screenRadius: 24,
    rim: 4,
    body: '#57585C',
    rimEdge: '#A2A4AA',
    glass: '#08080A',
    cutout: { type: 'none', width: 0, height: 0, top: 0, radius: 0 },
    cameraDot: true,
    homeIndicator: { width: 134, height: 5, bottom: 8 },
    buttons: [
      { side: 'top', offset: 600, length: 56 },
      { side: 'top', offset: 672, length: 36 },
      { side: 'top', offset: 720, length: 36 },
    ],
    base: null,
  },
  {
    id: 'galaxy-tab-s9',
    name: 'Samsung Galaxy Tab S9',
    kind: 'tablet',
    bezel: 16,
    bezelBottom: 16,
    screenRadius: 18,
    rim: 4,
    body: '#3E3F42',
    rimEdge: '#8E9298',
    glass: '#08080A',
    cutout: { type: 'none', width: 0, height: 0, top: 0, radius: 0 },
    cameraDot: true,
    homeIndicator: { width: 108, height: 4, bottom: 8 },
    buttons: [
      { side: 'right', offset: 92, length: 52 },
      { side: 'right', offset: 156, length: 76 },
    ],
    base: null,
  },
  {
    id: 'ipad-pro-11-m4-landscape',
    name: 'iPad Pro 11-inch (M4) Landscape',
    kind: 'tablet',
    bezel: 18,
    bezelBottom: 18,
    screenRadius: 24,
    rim: 4,
    body: '#57585C',
    rimEdge: '#A2A4AA',
    glass: '#08080A',
    cutout: { type: 'none', width: 0, height: 0, top: 0, radius: 0 },
    cameraDot: true,
    cameraDotSide: 'right',
    homeIndicator: { width: 134, height: 5, bottom: 8 },
    buttons: [
      { side: 'right', offset: 600, length: 56 },
      { side: 'right', offset: 672, length: 36 },
      { side: 'right', offset: 720, length: 36 },
    ],
    base: null,
  },
  {
    id: 'galaxy-tab-s9-landscape',
    name: 'Samsung Galaxy Tab S9 Landscape',
    kind: 'tablet',
    bezel: 16,
    bezelBottom: 16,
    screenRadius: 18,
    rim: 4,
    body: '#3E3F42',
    rimEdge: '#8E9298',
    glass: '#08080A',
    cutout: { type: 'none', width: 0, height: 0, top: 0, radius: 0 },
    cameraDot: true,
    cameraDotSide: 'right',
    homeIndicator: { width: 108, height: 4, bottom: 8 },
    buttons: [
      { side: 'top', offset: 92, length: 52 },
      { side: 'top', offset: 156, length: 76 },
    ],
    base: null,
  },
  {
    id: 'macbook-air-13-m3',
    name: 'MacBook Air 13-inch (M3)',
    kind: 'laptop',
    bezel: 16,
    bezelBottom: 18,
    screenRadius: 14,
    rim: 4,
    body: '#C7C1B7',
    rimEdge: '#EEE9DF',
    glass: '#08080A',
    cutout: { type: 'notch', width: 88, height: 22, top: 0, radius: 10 },
    cameraDot: false,
    homeIndicator: null,
    buttons: [],
    base: { thickness: 10, height: 44, spread: 110, trackpadWidth: 360, trackpadHeight: 22 },
  },
  {
    id: 'macbook-pro-14-m3',
    name: 'MacBook Pro 14-inch (M3)',
    kind: 'laptop',
    bezel: 15,
    bezelBottom: 17,
    screenRadius: 14,
    rim: 4,
    body: '#44464A',
    rimEdge: '#8D9096',
    glass: '#08080A',
    cutout: { type: 'notch', width: 88, height: 22, top: 0, radius: 10 },
    cameraDot: false,
    homeIndicator: null,
    buttons: [],
    base: { thickness: 12, height: 48, spread: 120, trackpadWidth: 380, trackpadHeight: 24 },
  },
];

const DEVICE_FRAMES: Record<string, DeviceFrame> = Object.fromEntries(
  DEVICE_FRAME_LIST.map((f) => [f.id, f])
);

export function deviceFrameFor(
  deviceId?: string | null,
  finishId?: string | null
): DeviceFrame | null {
  if (!deviceId) return null;
  const frame = DEVICE_FRAMES[deviceId];
  if (!frame) return null;
  const finish = finishId ? DEVICE_FINISHES.find((f) => f.id === finishId) : undefined;
  return finish ? { ...frame, body: finish.body, rimEdge: finish.rimEdge } : frame;
}

/** Every device frame in menu order, for the frame picker. */
export function deviceFrameOptions(): DeviceFrame[] {
  return DEVICE_FRAME_LIST;
}

export function deviceMargins(frame: DeviceFrame): DeviceMargins {
  const leftButton = frame.buttons.some((b) => b.side === 'left');
  const rightButton = frame.buttons.some((b) => b.side === 'right');
  const topButton = frame.buttons.some((b) => b.side === 'top');
  return {
    left: frame.bezel + (leftButton ? DEVICE_BUTTON_OUT : 0) + (frame.hinge ?? 0),
    right: frame.bezel + (rightButton ? DEVICE_BUTTON_OUT : 0),
    top: frame.bezel + (topButton ? DEVICE_BUTTON_OUT : 0),
    bottom:
      frame.bezelBottom +
      (frame.base ? frame.base.thickness + frame.base.height : 0),
  };
}

/** Corner radii for the screen, the glass bezel and the outer metal frame. */
export function deviceRadii(frame: DeviceFrame): {
  screen: CornerRadii;
  glass: CornerRadii;
  outer: CornerRadii;
} {
  const top = frame.screenRadiusTop ?? frame.screenRadius;
  const bottom = frame.screenRadius;
  const outerTop = top + frame.bezel;
  const outerBottom = bottom + frame.bezel;
  const glassTop = Math.max(1, outerTop - frame.rim);
  const glassBottom = Math.max(1, outerBottom - frame.rim);
  return {
    screen: { tl: top, tr: top, br: bottom, bl: bottom },
    glass: { tl: glassTop, tr: glassTop, br: glassBottom, bl: glassBottom },
    outer: { tl: outerTop, tr: outerTop, br: outerBottom, bl: outerBottom },
  };
}

/** SVG path for a rectangle with one radius or four per-corner radii. */
export function roundRectPathD(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | CornerRadii
): string {
  const c: CornerRadii =
    typeof r === 'number' ? { tl: r, tr: r, br: r, bl: r } : r;
  const cap = (v: number) => Math.max(0, Math.min(v, w / 2, h / 2));
  const tl = cap(c.tl);
  const tr = cap(c.tr);
  const br = cap(c.br);
  const bl = cap(c.bl);
  return [
    `M ${x + tl} ${y}`,
    `H ${x + w - tr}`,
    `A ${tr} ${tr} 0 0 1 ${x + w} ${y + tr}`,
    `V ${y + h - br}`,
    `A ${br} ${br} 0 0 1 ${x + w - br} ${y + h}`,
    `H ${x + bl}`,
    `A ${bl} ${bl} 0 0 1 ${x} ${y + h - bl}`,
    `V ${y + tl}`,
    `A ${tl} ${tl} 0 0 1 ${x + tl} ${y}`,
    'Z',
  ].join(' ');
}

/** Screen fill for a device artboard: its own background, else the canvas base. */
export function screenFillFor(
  background: string | undefined,
  themeDark: boolean
): string {
  if (background && background !== 'transparent') return background;
  return themeDark ? '#161616' : '#F7F7F8';
}

function hexLuminance(hex: string): number | null {
  const h = hex.replace('#', '');
  if (h.length !== 3 && h.length !== 6) return null;
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return null;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function homeIndicatorColorFor(screenFill: string): string {
  const lum = hexLuminance(screenFill);
  return lum !== null && lum < 130 ? 'rgba(255,255,255,0.62)' : 'rgba(17,17,20,0.5)';
}

/** Fit zoom and pan that frame the whole device (screen + bezel + buttons + deck). */
export function fitDeviceViewport(
  artboard: { width: number; height: number; device?: string },
  vw: number,
  vh: number
): { zoom: number; panX: number; panY: number } {
  const frame = deviceFrameFor(artboard.device);
  const m = frame
    ? deviceMargins(frame)
    : { left: 0, top: 0, right: 0, bottom: 0 };
  // Low floor so wide laptop mockups still fit whole on a phone-width canvas.
  const zoom = Math.max(
    0.15,
    Math.min(
      2.2,
      Math.min(
        (vw - 24) / Math.max(1, artboard.width + m.left + m.right),
        (vh - 40) / Math.max(1, artboard.height + m.top + m.bottom)
      )
    )
  );
  return {
    zoom,
    panX: -((m.right - m.left) / 2) * zoom,
    panY: -((m.bottom - m.top) / 2) * zoom,
  };
}
