/*
  The installed source, read on demand. Each entry imports the real file that
  landed from the registry as raw text, so the catalogue shows the code that is
  actually in this project rather than a description of it.
*/
export type Source = {
  path: string
  load: () => Promise<string>
}

const raw = (module: { default: string }) => module.default

/* Generated catalogue items have no hand-written entry; read the installed
   file straight from its path. The glob is lazy, so a source is only read
   when its View source button is used. */
const RAW = import.meta.glob('../components/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
}) as Record<string, () => Promise<string>>
const RAW_APP = import.meta.glob('../app/__blocks__/**/*.{ts,tsx,json}', {
  query: '?raw',
  import: 'default',
}) as Record<string, () => Promise<string>>
const RAW_VENDOR = import.meta.glob('../vendor/**/*.{ts,tsx,json}', {
  query: '?raw',
  import: 'default',
}) as Record<string, () => Promise<string>>

export function sourceFor(path: string): Source | undefined {
  if (!path.startsWith('src/')) return undefined
  const key = `../${path.slice(4)}`
  const load = RAW[key] ?? RAW_APP[key] ?? RAW_VENDOR[key]
  if (!load) return undefined
  return { path, load }
}

export const SOURCES: Record<string, Source> = {
  'beui-button-base': {
    path: 'src/components/motion/button/base.tsx',
    load: () => import('../components/motion/button/base.tsx?raw').then(raw),
  },
  'beui-tabs': {
    path: 'src/components/motion/tabs.tsx',
    load: () => import('../components/motion/tabs.tsx?raw').then(raw),
  },
  'beui-timeline': {
    path: 'src/components/motion/timeline.tsx',
    load: () => import('../components/motion/timeline.tsx?raw').then(raw),
  },
  'beui-command-palette': {
    path: 'src/components/motion/command-palette.tsx',
    load: () => import('../components/motion/command-palette.tsx?raw').then(raw),
  },
  'reactbits-split-text': {
    path: 'src/components/SplitText.tsx',
    load: () => import('../components/SplitText.tsx?raw').then(raw),
  },
  'reactbits-blur-text': {
    path: 'src/components/BlurText.tsx',
    load: () => import('../components/BlurText.tsx?raw').then(raw),
  },
  'reactbits-shiny-text': {
    path: 'src/components/ShinyText.tsx',
    load: () => import('../components/ShinyText.tsx?raw').then(raw),
  },
  'reactbits-dock': {
    path: 'src/components/Dock.tsx',
    load: () => import('../components/Dock.tsx?raw').then(raw),
  },
  'bencho-like': {
    path: 'src/components/bencho/like/Like.tsx',
    load: () => import('../components/bencho/like/Like.tsx?raw').then(raw),
  },
  'bencho-signature': {
    path: 'src/components/bencho/signature/Signature.tsx',
    load: () => import('../components/bencho/signature/Signature.tsx?raw').then(raw),
  },
  'bencho-liq-toggle': {
    path: 'src/components/bencho/liq-toggle/Toggle.tsx',
    load: () => import('../components/bencho/liq-toggle/Toggle.tsx?raw').then(raw),
  },
  'bencho-wake-slider': {
    path: 'src/components/bencho/wake-slider/WakeSlider.tsx',
    load: () => import('../components/bencho/wake-slider/WakeSlider.tsx?raw').then(raw),
  },
}
