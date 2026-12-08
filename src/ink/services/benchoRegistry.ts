/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Live loader for the real bencho blocks (github.com/cabralorenzo/bencho, MIT).
 * Each catalogue id maps to its upstream block directory; components are
 * lazy-loaded so a dropped block mounts as the real interactive component.
 */
import { lazy, type ComponentType } from 'react';

/* block styles ship as separate css files upstream; inject them all (small, prefixed per block) */
import.meta.glob('../bencho/blocks/*/*.css', { eager: true }) as Record<string, unknown>;


export const BENCHO_DIRS: Record<string, string> = {"huddle": "huddle", "asset-swap": "asset-swap", "like": "like", "voice-note": "voice-note", "generate": "generate", "step-player": "step-player", "todo-tower": "todo-tower", "checklist": "checklist", "palette": "palette", "liquid-toggle": "liq-toggle", "now-playing": "sound", "search": "seek", "create-menu": "liq-create", "card-swap": "card-swap", "carousel": "carousel", "stacked-bars": "stacked-bars", "ascii-wake": "ascii-wake", "context-meter": "context-meter", "toast-stack": "toast-stack", "emoji-reactions": "emoji-reactions", "heat-map": "heat-word", "eye-tracker": "eye-tracker", "particles": "particles", "image-accordion": "image-accordion", "action-node": "action-node", "magnifying-dock": "dock", "tilt-card": "tilt", "wake-slider": "wake-slider", "time-scrubber": "time-scrubber", "slingshot": "slingshot", "rolling-counter": "rolling-counter", "folding-bill": "folding-bill", "image-compare": "image-compare", "signature-pad": "signature", "glass-bubble": "glass-bubble", "slide-to-confirm": "slide-confirm", "pull-to-refresh": "pull", "dragging-ball": "drag-ball", "label-input": "label-input", "one-time-code": "one-time-code", "magnetic-select": "magnet-select", "assignees": "picker", "aspect-ratio": "aspect"};

/* each block's primary visible text; the inspector Title field drives it via the `text` prop */
export const BENCHO_TEXT: Record<string, string> = {
  like: '1,300',
  'emoji-reactions': 'Shipped the new onboarding flow',
  huddle: 'Huddle',
  generate: 'Generate',
  'create-menu': 'Create',
  assignees: 'Unassigned',
  'signature-pad': 'Sign here',
  'slide-to-confirm': 'Slide to confirm',
  'context-meter': 'Context',
  'stacked-bars': 'Traffic',
  'now-playing': 'Cabra Field',
  'voice-note': 'Hold to record',
  sound: 'Cabra Field',
  'label-input': 'Email',
  'rb-split-text': 'Ink Studio',
  'rb-blur-text': 'Comes into focus',
  'rb-shiny-text': 'Shiny text',
  'rb-gradient-text': 'Gradient text',
  'rb-scramble-text': 'Decrypting the kit',
  'rb-rotating-text': 'design, motion, shaders, kit',
  'rb-true-focus': 'Focus on what matters',
  'rb-circular-text': 'INK STUDIO',
  'rb-decrypted-text': 'Access granted',
};

const BENCHO_EXPORT: Record<string, string> = {"action-node": "ActionNode", "ascii-wake": "AsciiWake", "aspect": "Aspect", "asset-swap": "Swap", "card-swap": "CardSwap", "carousel": "Carousel", "checklist": "Checklist", "context-meter": "ContextMeter", "dock": "GlassDock", "drag-ball": "Ball", "emoji-reactions": "Reactions", "eye-tracker": "Watcher", "folding-bill": "FoldingBill", "generate": "Generate", "glass-bubble": "LiquidGlass", "heat-word": "HeatWord", "huddle": "Huddle", "image-accordion": "Accordion", "image-compare": "Compare", "label-input": "LabelInput", "like": "Like", "liq-create": "Create", "liq-toggle": "Toggle", "magnet-select": "MagneticSelect", "one-time-code": "Otp", "palette": "Palette", "particles": "Particles", "picker": "Picker", "pull": "Balance", "rolling-counter": "Counter", "seek": "Seek", "signature": "Signature", "slide-confirm": "SlideConfirm", "slingshot": "Slingshot", "sound": "Sound", "stacked-bars": "StackedBars", "step-player": "StepPlayer", "tilt": "Tilt", "time-scrubber": "Scrub", "toast-stack": "ToastStack", "todo-tower": "Tower", "voice-note": "VoiceNote", "wake-slider": "WakeSlider"};

const glob = import.meta.glob('../bencho/blocks/*/*.tsx') as Record<string, () => Promise<Record<string, unknown>>>;

const filesByDir: Record<string, string[]> = {};
for (const path of Object.keys(glob)) {
  const m = path.match(/\/blocks\/([^/]+)\//);
  if (!m) continue;
  (filesByDir[m[1]] ||= []).push(path);
}

const cache = new Map<string, ComponentType<any>>();

export function getBenchoComponent(dir: string): ComponentType<any> | null {
  const hit = cache.get(dir);
  if (hit) return hit;
  const files = filesByDir[dir];
  if (!files || files.length === 0) return null;
  const Comp = lazy(async () => {
    for (const p of files) {
      try {
        const mod = (await glob[p]()) as Record<string, unknown>;
        const name = BENCHO_EXPORT[dir];
        const C =
          (name && (mod as any)[name]) ||
          Object.values(mod).find((v) => typeof v === 'function');
        if (typeof C === 'function' || (C && typeof (C as any).render === 'function')) {
          return { default: C as ComponentType<any> };
        }
      } catch {
        /* try the next file in the block folder */
      }
    }
    return { default: (() => null) as ComponentType<any> };
  });
  cache.set(dir, Comp as unknown as ComponentType<any>);
  return Comp as unknown as ComponentType<any>;
}

/* reactbits.dev first wave (MIT + Commons Clause): same lazy pattern, own glob */
const rbGlob = import.meta.glob('../reactbits/*/*.tsx') as Record<string, () => Promise<Record<string, unknown>>>;
const kitCache = new Map<string, ComponentType<any>>();

export function getKitComponent(dir: string): ComponentType<any> | null {
  const bencho = getBenchoComponent(dir);
  if (bencho) return bencho;
  const hit = kitCache.get(dir);
  if (hit) return hit;
  const rbPath = Object.keys(rbGlob).find((p) => p.includes(`/${dir}/`));
  if (!rbPath) return null;
  const Comp = lazy(async () => {
    const mod = (await rbGlob[rbPath]()) as Record<string, unknown>;
    const C = mod.default || Object.values(mod).find((v) => typeof v === 'function') || (() => null);
    return { default: C as ComponentType<any> };
  });
  kitCache.set(dir, Comp);
  return Comp;
}
