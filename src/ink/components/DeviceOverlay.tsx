/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * SVG device chrome drawn above the live block layers and below selection
 * handles: metal rim, black glass bezel, side/top buttons, notch or island,
 * bezel camera, home indicator, fold hinge, the Flip7 cover camera island,
 * and the laptop hinge + deck. The markup comes from deviceFrameBodySvg so
 * the exports draw the same frame without copying the page DOM.
 */
import React from 'react';
import type { Artboard, CanvasViewport } from '../types';
import { deviceFrameFor } from '../services/deviceFrames';
import { deviceFrameBodySvg } from '../services/deviceFrameSvg';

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
          return (
            <g
              key={ab.id}
              data-device-overlay={ab.id}
              data-device={frame.id}
              opacity={ab.id === activeArtboardId ? 1 : 0.55}
              dangerouslySetInnerHTML={{ __html: deviceFrameBodySvg(ab, themeDark) }}
            />
          );
        })}
      </g>
    </svg>
  );
};
