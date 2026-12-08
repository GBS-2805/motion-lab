/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Card-node builder kept from Ink Studio's catalogue module. The LandingKit
 * data that used to live here is gone: those files are a paid DesignPrompts
 * product and were never ours to redistribute.
 */
import type { DesignTokens, SceneNode } from '../types';
import { uid } from './vectorMath';

const isDarkSurface = (hex: string): boolean => {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
};

export interface CardNodeSpec {
  kitId: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  action: string;
  w?: number;
  h?: number;
}

export function buildCardNodes(tokens: DesignTokens, c: { x: number; y: number }, spec: CardNodeSpec): SceneNode[] {
  const dark = isDarkSurface(tokens.surface);
  const borderCol = dark ? '#3F3F46' : '#D4D4D8';
  const w = spec.w ?? 190;
  const h = spec.h ?? 110;
  return [
    {
      id: uid('kit'),
      name: spec.title,
      type: 'card',
      kitId: spec.kitId,
      tokenBound: true,
      x: Math.round(c.x - w / 2),
      y: Math.round(c.y - h / 2),
      width: w,
      height: h,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      fill: tokens.surface,
      stroke: borderCol,
      strokeWidth: 1.25,
      opacity: 1,
      blendMode: 'normal',
      visible: true,
      locked: false,
      cornerRadius: Math.min(tokens.radius, 8),
      cardEyebrow: spec.eyebrow,
      cardTitle: spec.title,
      cardSubtitle: spec.subtitle,
      cardAction: spec.action,
      effects: [],
      keyframes: {},
      staggerMs: 0,
    } as unknown as SceneNode,
  ];
}

