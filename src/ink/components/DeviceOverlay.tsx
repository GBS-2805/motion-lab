/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * SVG device chrome drawn above the live block layers and below selection
 * handles: metal rim, black glass bezel, side/top buttons, notch or island,
 * bezel camera, home indicator, fold hinge, the Flip7 cover camera island,
 * and the laptop hinge + deck.
 */
import React from 'react';
import type { Artboard, CanvasViewport } from '../types';
import type { CornerRadii } from '../services/deviceFrames';
import {
  DEVICE_BUTTON_OUT,
  deviceFrameFor,
  deviceRadii,
  homeIndicatorColorFor,
  roundRectPathD,
  screenFillFor,
} from '../services/deviceFrames';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number | CornerRadii;
}

const ringPath = (outer: Box, inner: Box): string =>
  `${roundRectPathD(outer.x, outer.y, outer.w, outer.h, outer.r)} ${roundRectPathD(
    inner.x,
    inner.y,
    inner.w,
    inner.h,
    inner.r
  )}`;

const notchPath = (
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): string => {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  return [
    `M ${x} ${y}`,
    `H ${x + w}`,
    `V ${y + h - rr}`,
    `A ${rr} ${rr} 0 0 1 ${x + w - rr} ${y + h}`,
    `H ${x + rr}`,
    `A ${rr} ${rr} 0 0 1 ${x} ${y + h - rr}`,
    'Z',
  ].join(' ');
};

interface DeviceOverlayProps {
  artboards: Artboard[];
  activeArtboardId: string;
  artboard: Artboard;
  viewport: CanvasViewport;
  canvasSize: { w: number; h: number };
  theme: 'dark' | 'light';
}

export const DeviceOverlay: React.FC<DeviceOverlayProps> = ({
  artboards,
  activeArtboardId,
  artboard,
  viewport,
  canvasSize,
  theme,
}) => {
  if (!artboards.some((ab) => deviceFrameFor(ab.device))) return null;
  const themeDark = theme === 'dark';

  return (
    <svg
      className="absolute inset-0 w-full h-full"
      style={{ zIndex: 29, pointerEvents: 'none' }}
      aria-hidden="true"
      data-device-overlay-svg="true"
    >
      <g
        transform={`translate(${canvasSize.w / 2 + viewport.panX}, ${
          canvasSize.h / 2 + viewport.panY
        }) scale(${viewport.zoom}) translate(${-(artboard.x + artboard.width / 2)}, ${-(
          artboard.y + artboard.height / 2
        )})`}
      >
        {artboards.map((ab) => {
          const frame = deviceFrameFor(ab.device);
          if (!frame) return null;
          const { x, y, width: w, height: h } = ab;
          const b = frame.bezel;
          const bb = frame.bezelBottom;
          const radii = deviceRadii(frame);
          const outer = {
            x: x - b,
            y: y - b,
            w: w + 2 * b,
            h: h + b + bb,
            r: radii.outer,
          };
          const glassOuter = {
            x: outer.x + frame.rim,
            y: outer.y + frame.rim,
            w: outer.w - 2 * frame.rim,
            h: outer.h - 2 * frame.rim,
            r: radii.glass,
          };
          const screen = { x, y, w, h, r: radii.screen };
          const screenFill = screenFillFor(ab.background, themeDark);
          const cut = frame.cutout;
          const cx = x + w / 2;
          const active = ab.id === activeArtboardId;
          const hinge = frame.hinge ?? 0;

          return (
            <g
              key={ab.id}
              data-device-overlay={ab.id}
              data-device={frame.id}
              opacity={active ? 1 : 0.55}
            >
              {frame.base && (
                <g>
                  {(() => {
                    const base = frame.base;
                    const lidBottom = y + h + bb;
                    const deckY = lidBottom + base.thickness;
                    const deckW = w + 2 * b + 2 * base.spread;
                    const deckX = x - b - base.spread;
                    const hingeW = (w + 2 * b) * 0.78;
                    return (
                      <>
                        <rect
                          x={cx - hingeW / 2}
                          y={lidBottom - 1}
                          width={hingeW}
                          height={base.thickness + 2}
                          rx={(base.thickness + 2) / 2}
                          fill="#1B1C1F"
                        />
                        <rect
                          x={deckX}
                          y={deckY}
                          width={deckW}
                          height={base.height}
                          rx={16}
                          fill={frame.body}
                          stroke={frame.rimEdge}
                          strokeWidth={1}
                        />
                        <rect
                          x={cx - 70}
                          y={deckY - 1}
                          width={140}
                          height={9}
                          rx={4.5}
                          fill="rgba(0,0,0,0.20)"
                        />
                        <rect
                          x={cx - base.trackpadWidth / 2}
                          y={deckY + (base.height - base.trackpadHeight) / 2 + 3}
                          width={base.trackpadWidth}
                          height={base.trackpadHeight}
                          rx={6}
                          fill="rgba(0,0,0,0.10)"
                          stroke={frame.rimEdge}
                          strokeWidth={0.8}
                        />
                        <rect
                          x={deckX}
                          y={deckY + base.height}
                          width={deckW}
                          height={3}
                          rx={1.5}
                          fill="rgba(0,0,0,0.30)"
                        />
                      </>
                    );
                  })()}
                </g>
              )}

              {hinge > 0 && (
                <rect
                  x={x - b - hinge + 0.5}
                  y={y - b + 2}
                  width={hinge + 1.5}
                  height={h + b + bb - 4}
                  rx={Math.min(hinge / 2 + 1, 6)}
                  fill={frame.body}
                  stroke={frame.rimEdge}
                  strokeWidth={0.8}
                />
              )}

              {/* Metal rim and the black glass bezel between rim and screen. */}
              <path
                d={ringPath(outer, glassOuter)}
                fillRule="evenodd"
                fill={frame.body}
              />
              <path
                d={roundRectPathD(outer.x, outer.y, outer.w, outer.h, outer.r)}
                fill="none"
                stroke={frame.rimEdge}
                strokeWidth={1.2}
              />
              <path
                d={ringPath(glassOuter, screen)}
                fillRule="evenodd"
                fill={frame.glass}
              />

              {frame.buttons.map((btn, i) => {
                const out = DEVICE_BUTTON_OUT + 1.5;
                const vertical = btn.side !== 'top';
                const bx = btn.side === 'left'
                  ? x - b - DEVICE_BUTTON_OUT - hinge + 1
                  : btn.side === 'right'
                  ? x + w + b - 1.5
                  : x + btn.offset;
                const by = btn.side === 'top' ? y - b - DEVICE_BUTTON_OUT + 1 : y + btn.offset;
                return (
                  <rect
                    key={`btn-${i}`}
                    x={bx}
                    y={by}
                    width={vertical ? out : btn.length}
                    height={vertical ? btn.length : out}
                    rx={Math.min(2.4, btn.length / 2)}
                    fill={frame.body}
                    stroke={frame.rimEdge}
                    strokeWidth={0.8}
                  />
                );
              })}

              {cut.type === 'island' && (
                <>
                  <rect
                    x={cx - cut.width / 2}
                    y={y + cut.top}
                    width={cut.width}
                    height={cut.height}
                    rx={cut.radius}
                    fill="#000000"
                  />
                  <circle
                    cx={cx + cut.width * 0.28}
                    cy={y + cut.top + cut.height / 2}
                    r={5}
                    fill="#12151C"
                    stroke="#262A33"
                    strokeWidth={1}
                  />
                </>
              )}
              {cut.type === 'notch' && (
                <>
                  <path
                    d={notchPath(cx - cut.width / 2, y - 0.5, cut.width, cut.height + 0.5, cut.radius)}
                    fill="#000000"
                  />
                  <circle
                    cx={cx}
                    cy={y + cut.height * 0.52}
                    r={2.4}
                    fill="#1B1E25"
                    stroke="#2C303A"
                    strokeWidth={0.6}
                  />
                </>
              )}
              {cut.type === 'punch' && (
                <>
                  <circle
                    cx={cx}
                    cy={y + cut.top + cut.radius}
                    r={cut.width / 2}
                    fill="#000000"
                  />
                  <circle
                    cx={cx}
                    cy={y + cut.top + cut.radius}
                    r={cut.radius * 0.55}
                    fill="#101319"
                    stroke="#2B2F3A"
                    strokeWidth={0.6}
                  />
                </>
              )}
              {cut.type === 'flip-cover' && (() => {
                const fx = x + w - cut.width;
                const fy = y + h - cut.height;
                const cy = fy + cut.height / 2;
                return (
                  <>
                    <path
                      d={roundRectPathD(fx, fy, cut.width, cut.height, {
                        tl: cut.radius,
                        tr: 0,
                        br: frame.screenRadius,
                        bl: 0,
                      })}
                      fill="#050506"
                    />
                    {/* Flash beside the two cameras */}
                    <circle
                      cx={fx + 34}
                      cy={cy}
                      r={8}
                      fill="#F2EEE6"
                      stroke="#6F747C"
                      strokeWidth={1}
                    />
                    {[104, 160].map((dx) => (
                      <g key={`cam-${dx}`}>
                        <circle
                          cx={fx + dx}
                          cy={cy}
                          r={24}
                          fill="#0E1014"
                          stroke="#5B6069"
                          strokeWidth={2}
                        />
                        <circle
                          cx={fx + dx}
                          cy={cy}
                          r={15}
                          fill="#08090C"
                          stroke="#292D35"
                          strokeWidth={1}
                        />
                        <circle
                          cx={fx + dx - 7}
                          cy={cy - 7}
                          r={3.2}
                          fill="#4B5D7A"
                          opacity={0.75}
                        />
                      </g>
                    ))}
                  </>
                );
              })()}
              {frame.cameraDot && (
                <>
                  <circle
                    cx={cx}
                    cy={y - b / 2}
                    r={2.6}
                    fill="#101216"
                    stroke={frame.rimEdge}
                    strokeWidth={0.7}
                  />
                  <circle
                    cx={cx - 0.8}
                    cy={y - b / 2 - 0.8}
                    r={0.8}
                    fill="#3A4A66"
                  />
                </>
              )}
              {frame.homeIndicator && (
                <rect
                  x={
                    cx +
                    (frame.homeIndicator.offsetX ?? 0) -
                    frame.homeIndicator.width / 2
                  }
                  y={y + h - frame.homeIndicator.bottom - frame.homeIndicator.height}
                  width={frame.homeIndicator.width}
                  height={frame.homeIndicator.height}
                  rx={frame.homeIndicator.height / 2}
                  fill={homeIndicatorColorFor(screenFill)}
                />
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
};
