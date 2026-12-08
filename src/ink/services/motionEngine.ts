/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { Artboard, EasingType, Keyframe, KeyframeProperty, PathAnchor, SceneNode } from '../types';
import { clamp, lerp, nodeToAnchors, uid } from './vectorMath';

/**
 * Bencho-grade non-linear easing library (never linear).
 */
export function evalEasing(type: EasingType, rawT: number): number {
  const t = clamp(rawT, 0, 1);
  if (t === 0) return 0;
  if (t === 1) return 1;

  switch (type) {
    case 'expo-out':
      return 1 - Math.pow(2, -10 * t);
    case 'quint-out':
      return 1 - Math.pow(1 - t, 5);
    case 'overshoot': {
      const c1 = 1.70158;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    }
    case 'spring': {
      // Underdamped harmonic spring: stiffness ~220, damping ~16
      const decay = Math.exp(-7.5 * t);
      const osc = Math.cos(14.5 * t);
      return 1 - decay * osc;
    }
    case 'elastic': {
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
    }
    default:
      return 1 - Math.pow(2, -10 * t);
  }
}

export interface EvaluatedTransform {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  opacity: number;
  anchors?: PathAnchor[];
}

function interpolateAnchors(a: PathAnchor[], b: PathAnchor[], t: number): PathAnchor[] {
  const len = Math.min(a.length, b.length);
  if (len === 0) return a;
  const out: PathAnchor[] = [];
  for (let i = 0; i < len; i++) {
    out.push({
      id: a[i].id,
      x: lerp(a[i].x, b[i].x, t),
      y: lerp(a[i].y, b[i].y, t),
      inX: lerp(a[i].inX, b[i].inX, t),
      inY: lerp(a[i].inY, b[i].inY, t),
      outX: lerp(a[i].outX, b[i].outX, t),
      outY: lerp(a[i].outY, b[i].outY, t),
      mode: a[i].mode,
    });
  }
  return out;
}

function sampleTrack(track: Keyframe[] | undefined, timeMs: number, fallback: number): number {
  if (!track || track.length === 0) return fallback;
  const sorted = [...track].sort((a, b) => a.timeMs - b.timeMs);
  if (timeMs <= sorted[0].timeMs) return sorted[0].value;
  if (timeMs >= sorted[sorted.length - 1].timeMs) return sorted[sorted.length - 1].value;

  for (let i = 0; i < sorted.length - 1; i++) {
    const k0 = sorted[i];
    const k1 = sorted[i + 1];
    if (timeMs >= k0.timeMs && timeMs <= k1.timeMs) {
      const span = Math.max(1, k1.timeMs - k0.timeMs);
      const rawT = (timeMs - k0.timeMs) / span;
      const eased = evalEasing(k1.easing || 'expo-out', rawT);
      return lerp(k0.value, k1.value, eased);
    }
  }
  return fallback;
}

/**
 * Evaluate a SceneNode's animated properties at a given timeline playhead time (ms).
 */
export function evaluateNodeAtTime(
  node: SceneNode,
  timeMs: number,
  indexInScene = 0
): EvaluatedTransform {
  const staggeredTime = Math.max(0, timeMs - (node.staggerMs || 0) * indexInScene);
  const tracks = node.keyframes || {};

  const x = sampleTrack(tracks.x, staggeredTime, node.x);
  const y = sampleTrack(tracks.y, staggeredTime, node.y);
  const scaleFactor = sampleTrack(tracks.scale, staggeredTime, 1);
  const rotation = sampleTrack(tracks.rotation, staggeredTime, node.rotation);
  const opacity = clamp(sampleTrack(tracks.opacity, staggeredTime, node.opacity), 0, 1);

  let anchors = node.anchors;
  const morphTrack = tracks.morph;
  if (morphTrack && morphTrack.length >= 2) {
    const sorted = [...morphTrack].sort((a, b) => a.timeMs - b.timeMs);
    const baseAnchors = sorted[0].morphAnchors || nodeToAnchors(node).anchors;
    if (staggeredTime <= sorted[0].timeMs) {
      anchors = baseAnchors;
    } else if (staggeredTime >= sorted[sorted.length - 1].timeMs) {
      anchors = sorted[sorted.length - 1].morphAnchors || baseAnchors;
    } else {
      for (let i = 0; i < sorted.length - 1; i++) {
        const k0 = sorted[i];
        const k1 = sorted[i + 1];
        if (staggeredTime >= k0.timeMs && staggeredTime <= k1.timeMs) {
          const rawT = (staggeredTime - k0.timeMs) / Math.max(1, k1.timeMs - k0.timeMs);
          const eased = evalEasing(k1.easing || 'spring', rawT);
          const a0 = k0.morphAnchors || baseAnchors;
          const a1 = k1.morphAnchors || baseAnchors;
          anchors = interpolateAnchors(a0, a1, eased);
          break;
        }
      }
    }
  }

  return {
    x,
    y,
    scaleX: (node.scaleX ?? 1) * scaleFactor,
    scaleY: (node.scaleY ?? 1) * scaleFactor,
    rotation,
    opacity,
    anchors,
  };
}

/**
 * Apply one-tap breathing spring / kinetic type presets to a node.
 */
export function applySpringBreathingPreset(node: SceneNode, easing: EasingType = 'spring'): SceneNode {
  return {
    ...node,
    keyframes: {
      ...node.keyframes,
      scale: [
        { id: uid('kf'), timeMs: 0, value: 1, easing },
        { id: uid('kf'), timeMs: 900, value: 1.12, easing },
        { id: uid('kf'), timeMs: 1800, value: 1, easing },
      ],
      opacity: [
        { id: uid('kf'), timeMs: 0, value: node.opacity, easing },
        { id: uid('kf'), timeMs: 900, value: Math.max(0.75, node.opacity), easing },
        { id: uid('kf'), timeMs: 1800, value: node.opacity, easing },
      ],
    },
  };
}

export type KineticPresetId = 'split-rise' | 'thermal-pulse' | 'elastic-pop' | 'wave-stagger';

export function applyKineticPreset(node: SceneNode, preset: KineticPresetId): SceneNode {
  switch (preset) {
    case 'split-rise':
      return {
        ...node,
        staggerMs: 45,
        keyframes: {
          ...node.keyframes,
          y: [
            { id: uid('kf'), timeMs: 0, value: node.y + 36, easing: 'expo-out' },
            { id: uid('kf'), timeMs: 650, value: node.y, easing: 'expo-out' },
          ],
          opacity: [
            { id: uid('kf'), timeMs: 0, value: 0, easing: 'quint-out' },
            { id: uid('kf'), timeMs: 480, value: 1, easing: 'quint-out' },
          ],
        },
      };
    case 'thermal-pulse':
      return {
        ...node,
        effects: node.effects.includes('thermal-heat') ? node.effects : [...node.effects, 'thermal-heat'],
        keyframes: {
          ...node.keyframes,
          scale: [
            { id: uid('kf'), timeMs: 0, value: 0.94, easing: 'spring' },
            { id: uid('kf'), timeMs: 800, value: 1.08, easing: 'spring' },
            { id: uid('kf'), timeMs: 1600, value: 0.94, easing: 'spring' },
          ],
        },
      };
    case 'elastic-pop':
      return {
        ...node,
        keyframes: {
          ...node.keyframes,
          scale: [
            { id: uid('kf'), timeMs: 0, value: 0.4, easing: 'overshoot' },
            { id: uid('kf'), timeMs: 750, value: 1, easing: 'overshoot' },
          ],
          rotation: [
            { id: uid('kf'), timeMs: 0, value: node.rotation - 12, easing: 'elastic' },
            { id: uid('kf'), timeMs: 850, value: node.rotation, easing: 'elastic' },
          ],
        },
      };
    case 'wave-stagger':
      return {
        ...node,
        staggerMs: 60,
        keyframes: {
          ...node.keyframes,
          y: [
            { id: uid('kf'), timeMs: 0, value: node.y, easing: 'quint-out' },
            { id: uid('kf'), timeMs: 500, value: node.y - 18, easing: 'quint-out' },
            { id: uid('kf'), timeMs: 1100, value: node.y, easing: 'spring' },
          ],
        },
      };
  }
}

function easingToGsap(easing: EasingType): string {
  switch (easing) {
    case 'expo-out':
      return 'expo.out';
    case 'quint-out':
      return 'power4.out';
    case 'overshoot':
      return 'back.out(1.7)';
    case 'elastic':
      return 'elastic.out(1, 0.45)';
    case 'spring':
      return 'elastic.out(1, 0.65)';
  }
}

/**
 * Export the current scene & keyframes as production-ready GSAP 3 code.
 */
export function exportGsapCode(nodes: SceneNode[], durationMs: number): string {
  const animatedNodes = nodes.filter(
    (n) => Object.values(n.keyframes || {}).some((arr) => arr && arr.length > 0) || n.effects.length > 0
  );
  const targets = animatedNodes.length > 0 ? animatedNodes : nodes;

  const lines: string[] = [
    `import gsap from "gsap";`,
    ``,
    `// Generated by Ink Studio Motion Engine (${(durationMs / 1000).toFixed(2)}s timeline)`,
    `export function createMotionTimeline() {`,
    `  const tl = gsap.timeline({ repeat: -1, defaults: { overwrite: "auto" } });`,
    ``,
  ];

  targets.forEach((node, idx) => {
    const selector = `#${node.id}`;
    const tracks = node.keyframes || {};
    const staggerSec = ((node.staggerMs || 0) * idx) / 1000;
    const props = Object.keys(tracks) as KeyframeProperty[];

    if (props.length === 0) {
      lines.push(
        `  // ${node.name} (${node.type})${node.effects.length ? ` · effects: ${node.effects.join(', ')}` : ''}`
      );
      lines.push(
        `  tl.to("${selector}", { scale: 1.05, duration: 0.8, ease: "elastic.out(1, 0.65)", yoyo: true, repeat: 1 }, ${staggerSec.toFixed(2)});`
      );
      return;
    }

    lines.push(
      `  // ${node.name}${node.effects.length ? ` · atoms: [${node.effects.join(', ')}]` : ''}`
    );

    const timeBuckets = new Set<number>();
    props.forEach((p) => tracks[p]?.forEach((k) => timeBuckets.add(k.timeMs)));
    const sortedTimes = Array.from(timeBuckets).sort((a, b) => a - b);

    for (let i = 1; i < sortedTimes.length; i++) {
      const prevT = sortedTimes[i - 1];
      const currT = sortedTimes[i];
      const dur = Math.max(0.05, (currT - prevT) / 1000);
      const startAt = prevT / 1000 + staggerSec;
      const gsapVars: Record<string, string | number> = {
        duration: Number(dur.toFixed(3)),
      };
      let chosenEase: EasingType = 'expo-out';

      props.forEach((p) => {
        const kf = tracks[p]?.find((k) => k.timeMs === currT);
        if (!kf) return;
        chosenEase = kf.easing;
        if (p === 'x') gsapVars.x = Number((kf.value - node.x).toFixed(2));
        if (p === 'y') gsapVars.y = Number((kf.value - node.y).toFixed(2));
        if (p === 'scale') gsapVars.scale = Number(kf.value.toFixed(3));
        if (p === 'rotation') gsapVars.rotation = Number(kf.value.toFixed(2));
        if (p === 'opacity') gsapVars.opacity = Number(kf.value.toFixed(2));
      });

      gsapVars.ease = easingToGsap(chosenEase);
      const varEntries = Object.entries(gsapVars)
        .map(([k, v]) => `${k}: ${typeof v === 'string' ? `"${v}"` : v}`)
        .join(', ');

      lines.push(`  tl.to("${selector}", { ${varEntries} }, ${startAt.toFixed(3)});`);
    }
    lines.push('');
  });

  lines.push(`  return tl;`);
  lines.push(`}`);
  return lines.join('\n');
}

/**
 * Export the current scene & keyframes as Lottie v5.7+ JSON.
 */
export function exportLottieJson(nodes: SceneNode[], artboard: Artboard, durationMs: number): string {
  const fps = 60;
  const totalFrames = Math.max(30, Math.round((durationMs / 1000) * fps));

  const layers = [...nodes].reverse().map((node, index) => {
    const tracks = node.keyframes || {};
    const toFrame = (ms: number) => Math.round((ms / 1000) * fps);

    const posKeyframes =
      tracks.x || tracks.y
        ? (tracks.x || [{ id: 'd', timeMs: 0, value: node.x, easing: 'expo-out' as EasingType }]).map((kx) => ({
            t: toFrame(kx.timeMs),
            s: [
              kx.value + node.width / 2,
              (tracks.y?.find((ky) => ky.timeMs === kx.timeMs)?.value ?? node.y) + node.height / 2,
              0,
            ],
            o: { x: [0.16], y: [1] },
            i: { x: [0.3], y: [1] },
          }))
        : undefined;

    const scaleKeyframes = tracks.scale
      ? tracks.scale.map((ks) => ({
          t: toFrame(ks.timeMs),
          s: [ks.value * 100, ks.value * 100, 100],
          o: { x: [0.16], y: [1] },
          i: { x: [0.3], y: [1] },
        }))
      : undefined;

    const rotKeyframes = tracks.rotation
      ? tracks.rotation.map((kr) => ({
          t: toFrame(kr.timeMs),
          s: [kr.value],
          o: { x: [0.16], y: [1] },
          i: { x: [0.3], y: [1] },
        }))
      : undefined;

    const opKeyframes = tracks.opacity
      ? tracks.opacity.map((ko) => ({
          t: toFrame(ko.timeMs),
          s: [ko.value * 100],
          o: { x: [0.16], y: [1] },
          i: { x: [0.3], y: [1] },
        }))
      : undefined;

    const hex = typeof node.fill === 'string' ? node.fill : node.fill.stops[0].color;
    const rgb = hexToNormalizedRgb(hex);

    return {
      ddd: 0,
      ind: index + 1,
      ty: 4,
      nm: node.name,
      sr: 1,
      ks: {
        o: opKeyframes ? { a: 1, k: opKeyframes } : { a: 0, k: Math.round(node.opacity * 100) },
        r: rotKeyframes ? { a: 1, k: rotKeyframes } : { a: 0, k: node.rotation },
        p: posKeyframes
          ? { a: 1, k: posKeyframes }
          : { a: 0, k: [node.x + node.width / 2, node.y + node.height / 2, 0] },
        a: { a: 0, k: [0, 0, 0] },
        s: scaleKeyframes
          ? { a: 1, k: scaleKeyframes }
          : { a: 0, k: [(node.scaleX || 1) * 100, (node.scaleY || 1) * 100, 100] },
      },
      ao: 0,
      shapes: [
        {
          ty: 'gr',
          nm: node.name,
          it: [
            node.type === 'ellipse'
              ? {
                  ty: 'el',
                  p: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [node.width, node.height] },
                  nm: 'Ellipse',
                }
              : {
                  ty: 'rc',
                  p: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [node.width, node.height] },
                  r: { a: 0, k: node.cornerRadius || 0 },
                  nm: 'Rect',
                },
            {
              ty: 'fl',
              c: { a: 0, k: [...rgb, 1] },
              o: { a: 0, k: 100 },
              nm: 'Fill',
            },
            {
              ty: 'tr',
              p: { a: 0, k: [0, 0] },
              a: { a: 0, k: [0, 0] },
              s: { a: 0, k: [100, 100] },
              r: { a: 0, k: 0 },
              o: { a: 0, k: 100 },
            },
          ],
        },
      ],
      ip: 0,
      op: totalFrames,
      st: Math.round(((node.staggerMs || 0) * index * fps) / 1000),
      bm: 0,
    };
  });

  const lottie = {
    v: '5.7.14',
    fr: fps,
    ip: 0,
    op: totalFrames,
    w: artboard.width,
    h: artboard.height,
    nm: artboard.name,
    ddd: 0,
    assets: [],
    layers,
  };

  return JSON.stringify(lottie, null, 2);
}

function hexToNormalizedRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [0.08, 0.09, 0.11];
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [Number(r.toFixed(3)), Number(g.toFixed(3)), Number(b.toFixed(3))];
}
