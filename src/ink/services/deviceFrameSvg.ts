/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * SVG markup for one device frame. Shared by the live canvas overlay and the
 * poster/SVG exports, so an export never copies the live page DOM.
 */
import type { Artboard } from '../types';
import type { CornerRadii } from './deviceFrames';
import {
  DEVICE_BUTTON_OUT,
  deviceFrameFor,
  deviceRadii,
  homeIndicatorColorFor,
  roundRectPathD,
  screenFillFor,
} from './deviceFrames';

type FrameArtboard = Pick<
  Artboard,
  'x' | 'y' | 'width' | 'height' | 'background' | 'device' | 'deviceFinish'
>;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number | CornerRadii;
}

const n = (v: number) => String(Math.round(v * 1000) / 1000);

const ringPath = (outer: Box, inner: Box): string =>
  `${roundRectPathD(outer.x, outer.y, outer.w, outer.h, outer.r)} ${roundRectPathD(
    inner.x,
    inner.y,
    inner.w,
    inner.h,
    inner.r
  )}`;

const notchPath = (x: number, y: number, w: number, h: number, r: number): string => {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  return [
    `M ${n(x)} ${n(y)}`,
    `H ${n(x + w)}`,
    `V ${n(y + h - rr)}`,
    `A ${n(rr)} ${n(rr)} 0 0 1 ${n(x + w - rr)} ${n(y + h)}`,
    `H ${n(x + rr)}`,
    `A ${n(rr)} ${n(rr)} 0 0 1 ${n(x)} ${n(y + h - rr)}`,
    'Z',
  ].join(' ');
};

const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | CornerRadii,
  fill: string,
  stroke?: string,
  strokeWidth?: number
): string =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(
    typeof r === 'number' ? r : 0
  )}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${n(strokeWidth ?? 1)}"` : ''}/>`;

const circle = (
  cx: number,
  cy: number,
  r: number,
  fill: string,
  stroke?: string,
  strokeWidth?: number
): string =>
  `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${fill}"${
    stroke ? ` stroke="${stroke}" stroke-width="${n(strokeWidth ?? 1)}"` : ''
  }/>`;

/**
 * Inner SVG markup for the device frame around one artboard, in artboard
 * units. Returns an empty string when the artboard has no device frame.
 */
export function deviceFrameBodySvg(ab: FrameArtboard, themeDark: boolean): string {
  const frame = deviceFrameFor(ab.device, ab.deviceFinish);
  if (!frame) return '';
  const { x, y, width: w, height: h } = ab;
  const b = frame.bezel;
  const bb = frame.bezelBottom;
  const radii = deviceRadii(frame);
  const outer: Box = { x: x - b, y: y - b, w: w + 2 * b, h: h + b + bb, r: radii.outer };
  const glassOuter: Box = {
    x: outer.x + frame.rim,
    y: outer.y + frame.rim,
    w: outer.w - 2 * frame.rim,
    h: outer.h - 2 * frame.rim,
    r: radii.glass,
  };
  const screen: Box = { x, y, w, h, r: radii.screen };
  const screenFill = screenFillFor(ab.background, themeDark);
  const cut = frame.cutout;
  const cx = x + w / 2;
  const hinge = frame.hinge ?? 0;
  const parts: string[] = [];

  if (frame.base) {
    const base = frame.base;
    const lidBottom = y + h + bb;
    const deckY = lidBottom + base.thickness;
    const deckW = w + 2 * b + 2 * base.spread;
    const deckX = x - b - base.spread;
    const hingeW = (w + 2 * b) * 0.78;
    parts.push(
      rect(cx - hingeW / 2, lidBottom - 1, hingeW, base.thickness + 2, (base.thickness + 2) / 2, '#1B1C1F'),
      rect(deckX, deckY, deckW, base.height, 16, frame.body, frame.rimEdge, 1),
      rect(cx - 70, deckY - 1, 140, 9, 4.5, 'rgba(0,0,0,0.20)'),
      rect(
        cx - base.trackpadWidth / 2,
        deckY + (base.height - base.trackpadHeight) / 2 + 3,
        base.trackpadWidth,
        base.trackpadHeight,
        6,
        'rgba(0,0,0,0.10)',
        frame.rimEdge,
        0.8
      ),
      rect(deckX, deckY + base.height, deckW, 3, 1.5, 'rgba(0,0,0,0.30)')
    );
  }

  if (hinge > 0) {
    parts.push(
      rect(
        x - b - hinge + 0.5,
        y - b + 2,
        hinge + 1.5,
        h + b + bb - 4,
        Math.min(hinge / 2 + 1, 6),
        frame.body,
        frame.rimEdge,
        0.8
      )
    );
  }

  /* Metal rim and the black glass bezel between rim and screen. */
  parts.push(
    `<path d="${ringPath(outer, glassOuter)}" fill-rule="evenodd" fill="${frame.body}"/>`,
    `<path d="${roundRectPathD(outer.x, outer.y, outer.w, outer.h, outer.r)}" fill="none" stroke="${
      frame.rimEdge
    }" stroke-width="1.2"/>`,
    `<path d="${ringPath(glassOuter, screen)}" fill-rule="evenodd" fill="${frame.glass}"/>`
  );

  const out = DEVICE_BUTTON_OUT + 1.5;
  frame.buttons.forEach((btn) => {
    const vertical = btn.side !== 'top';
    const bx =
      btn.side === 'left'
        ? x - b - DEVICE_BUTTON_OUT - hinge + 1
        : btn.side === 'right'
        ? x + w + b - 1.5
        : x + btn.offset;
    const by = btn.side === 'top' ? y - b - DEVICE_BUTTON_OUT + 1 : y + btn.offset;
    parts.push(
      rect(
        bx,
        by,
        vertical ? out : btn.length,
        vertical ? btn.length : out,
        Math.min(2.4, btn.length / 2),
        frame.body,
        frame.rimEdge,
        0.8
      )
    );
  });

  if (cut.type === 'island') {
    parts.push(
      rect(cx - cut.width / 2, y + cut.top, cut.width, cut.height, cut.radius, '#000000'),
      circle(cx + cut.width * 0.28, y + cut.top + cut.height / 2, 5, '#12151C', '#262A33', 1)
    );
  }
  if (cut.type === 'notch') {
    parts.push(
      `<path d="${notchPath(cx - cut.width / 2, y - 0.5, cut.width, cut.height + 0.5, cut.radius)}" fill="#000000"/>`,
      circle(cx, y + cut.height * 0.52, 2.4, '#1B1E25', '#2C303A', 0.6)
    );
  }
  if (cut.type === 'punch') {
    parts.push(
      circle(cx, y + cut.top + cut.radius, cut.width / 2, '#000000'),
      circle(cx, y + cut.top + cut.radius, cut.radius * 0.55, '#101319', '#2B2F3A', 0.6)
    );
  }
  if (cut.type === 'flip-cover') {
    const fx = x + w - cut.width;
    const fy = y + h - cut.height;
    const cy = fy + cut.height / 2;
    parts.push(
      `<path d="${roundRectPathD(fx, fy, cut.width, cut.height, {
        tl: cut.radius,
        tr: 0,
        br: frame.screenRadius,
        bl: 0,
      })}" fill="#050506"/>`,
      /* Flash beside the two cameras. */
      circle(fx + 34, cy, 8, '#F2EEE6', '#6F747C', 1)
    );
    for (const dx of [104, 160]) {
      parts.push(
        circle(fx + dx, cy, 24, '#0E1014', '#5B6069', 2),
        circle(fx + dx, cy, 15, '#08090C', '#292D35', 1),
        `<circle cx="${n(fx + dx - 7)}" cy="${n(cy - 7)}" r="3.2" fill="#4B5D7A" opacity="0.75"/>`
      );
    }
  }
  if (frame.cameraDot) {
    const side = frame.cameraDotSide ?? 'top';
    if (side === 'right') {
      parts.push(
        circle(x + w + b / 2, y + h / 2, 2.6, '#101216', frame.rimEdge, 0.7),
        circle(x + w + b / 2 - 0.8, y + h / 2 - 0.8, 0.8, '#3A4A66')
      );
    } else if (side === 'left') {
      parts.push(
        circle(x - b / 2, y + h / 2, 2.6, '#101216', frame.rimEdge, 0.7),
        circle(x - b / 2 - 0.8, y + h / 2 - 0.8, 0.8, '#3A4A66')
      );
    } else {
      parts.push(
        circle(cx, y - b / 2, 2.6, '#101216', frame.rimEdge, 0.7),
        circle(cx - 0.8, y - b / 2 - 0.8, 0.8, '#3A4A66')
      );
    }
  }
  if (frame.homeIndicator) {
    const hi = frame.homeIndicator;
    parts.push(
      rect(
        cx + (hi.offsetX ?? 0) - hi.width / 2,
        y + h - hi.bottom - hi.height,
        hi.width,
        hi.height,
        hi.height / 2,
        homeIndicatorColorFor(screenFill)
      )
    );
  }

  return parts.join('');
}
