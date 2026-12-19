/*
  Four copy-paste ecosystems installed as real source in this project through
  their registries. Every entry below is a block that landed in src/components,
  with the exact command that installed it, its real dependencies, and the file
  its source lives in. The catalogue copies the command and shows the installed
  file; the editor drops the real component onto the bench.
*/
import { BEUI_ITEMS } from './studio/beui'
import { BENCHO_ITEMS } from './studio/bencho'
import { BLOCKSSO_ITEMS } from './studio/blocksso'
import { REACTBITS_ITEMS } from './studio/reactbits'

export type BrandId = 'beui' | 'reactbits' | 'blocksso' | 'bencho'

export type Brand = {
  id: BrandId
  name: string
  url: string
  tagline: string
  read: string
  stack: string[]
  licence: string
  install: string
  registry: string | null
  atoms: {
    colour: string[]
    type: string
    radius: string
    motion: string
  }
  counts: { atoms: number; blocks: number }
}

export type StudioItem = {
  id: string
  brand: BrandId
  name: string
  kind: 'atom' | 'block'
  category: string
  description: string
  install: string
  deps: string[]
  source: string
  /** A declared design width, when the brand default is not the right one. */
  frame?: number
  /** Where the stage starts when the block is wider than its card. */
  align?: 'start' | 'center'
  /** Whether the installed component reads the bench's title and body. */
  acceptsContent: boolean
  /** False when the installed source needs demo props before it can render. */
  preview?: boolean
}

export const BRANDS: Brand[] = [
  {
    id: 'beui',
    name: 'beUI',
    url: 'https://beui.dev',
    tagline: 'Animated components for React and React Native.',
    read: '238 items installed through the shadcn registry. Built with Motion and Tailwind, from buttons and tabs to timelines and command palettes.',
    stack: ['React', 'TypeScript', 'Tailwind CSS 4', 'Motion'],
    licence: 'Open source · Pro for the full set',
    install: 'npx shadcn@latest add @beui/<name>',
    registry: 'https://beui.dev/r/registry.json',
    atoms: {
      colour: ['#18181b', '#fafafa', '#71717a', '#e4e4e7', '#4f46e5'],
      type: 'Medium weight, tight tracking, tight leading',
      radius: '8 / 12 / 16px',
      motion: 'Springs, shared layout, press feedback',
    },
    counts: { atoms: 238, blocks: 26 },
  },
  {
    id: 'reactbits',
    name: 'React Bits',
    url: 'https://reactbits.dev',
    tagline: 'Animated text, backgrounds and components to copy.',
    read: '1,294 registry files — every component in JS or TS and CSS or Tailwind, about 323 components across five categories. The free registry installed Split Text, Blur Text, Shiny Text and Dock.',
    stack: ['React', 'TypeScript', 'Tailwind CSS', 'GSAP · Motion · Three.js · OGL'],
    licence: 'MIT + Commons Clause',
    install: 'npx shadcn@latest add @react-bits/<Name>-TS-TW',
    registry: 'https://reactbits.dev/r/registry.json',
    atoms: {
      colour: ['#050510', '#8b5cf6', '#22d3ee', '#f472b6', '#f5f3ff'],
      type: 'Display sizes, wide tracking on chips, tight leading',
      radius: 'Pills on controls, 12 / 16px panels',
      motion: 'Staggered reveals, pointer effects, shaders',
    },
    counts: { atoms: 323, blocks: 48 },
  },
  {
    id: 'blocksso',
    name: 'blocks.so',
    url: 'https://blocks.so',
    tagline: 'App screens as copy-paste shadcn blocks.',
    read: '82 installed blocks in 13 categories — stats, dialogs, login, uploads, sidebar, forms, tables and more. Built on shadcn/ui and Radix, with Tabler and Lucide icons.',
    stack: ['React', 'TypeScript', 'Tailwind CSS', 'shadcn/ui · Radix'],
    licence: 'MIT',
    install: 'npx shadcn@latest add @blocks-so/<block>',
    registry: 'https://blocks.so/r/registry.json',
    atoms: {
      colour: ['#0a0a0a', '#ffffff', '#f4f4f5', '#e4e4e7', '#2563eb'],
      type: '14–30px, medium weight, tight tracking',
      radius: '8 / 12px, pill on tags',
      motion: 'Quiet: durations, no decorative loops',
    },
    counts: { atoms: 82, blocks: 82 },
  },
  {
    id: 'bencho',
    name: 'Bencho',
    url: 'https://bencho.dev',
    tagline: 'Live micro-interactions you can tune and take.',
    read: '44 items in the registry, free and MIT licensed: likes, signatures, toggles, sliders and more, built with React, TypeScript and framer-motion on their own --bencho- tokens.',
    stack: ['React', 'TypeScript', 'framer-motion', 'lucide-react'],
    licence: 'MIT for the free blocks · Pro for all',
    install: 'npx shadcn@latest add @bencho/<name>',
    registry: 'https://bencho.dev/r/registry.json',
    atoms: {
      colour: ['#1c1b19', '#f4f0e8', '#ff5c39', '#c7c2b7', '#26241f'],
      type: 'Small labels, one strong number, mono for values',
      radius: '12 / 16px, full rounds on sliders',
      motion: 'Drags, holds, swipes and meaningful springs',
    },
    counts: { atoms: 44, blocks: 44 },
  },
]

const HAND_TUNED = new Set([
  'beui-button-base',
  'beui-tabs',
  'beui-timeline',
  'beui-command-palette',
  'bencho-like',
  'bencho-signature',
  'bencho-liq-toggle',
  'bencho-wake-slider',
])

export const ITEMS: StudioItem[] = [
  {
    id: 'beui-button-base',
    brand: 'beui',
    name: 'Button',
    kind: 'atom',
    category: 'Buttons',
    description: 'A button with a subtle spring press, variants and sizes.',
    install: 'npx shadcn@latest add @beui/button-base',
    deps: ['clsx', 'motion', 'tailwind-merge'],
    source: 'src/components/motion/button/base.tsx',
    acceptsContent: true,
  },
  {
    id: 'beui-tabs',
    brand: 'beui',
    name: 'Tabs',
    kind: 'atom',
    category: 'Navigation',
    description: 'Tabs with a spring-driven indicator and shared layout.',
    install: 'npx shadcn@latest add @beui/tabs',
    deps: ['clsx', 'lucide-react', 'motion', 'tailwind-merge'],
    source: 'src/components/motion/tabs.tsx',
    acceptsContent: true,
  },
  {
    id: 'beui-timeline',
    brand: 'beui',
    name: 'Timeline',
    kind: 'atom',
    category: 'Display',
    description: 'A draggable timeline of dated events around a card.',
    install: 'npx shadcn@latest add @beui/timeline',
    deps: ['clsx', 'motion', 'tailwind-merge'],
    source: 'src/components/motion/timeline.tsx',
    /* The focused card is centred in its 640px stage; start there. */
    align: 'center',
    acceptsContent: true,
  },
  {
    id: 'beui-command-palette',
    brand: 'beui',
    name: 'Command Palette',
    kind: 'block',
    category: 'Blocks',
    description: 'A command palette with grouped results and motion.',
    install: 'npx shadcn@latest add @beui/command-palette',
    deps: ['@tanstack/react-virtual', 'clsx', 'lucide-react', 'motion', 'tailwind-merge'],
    source: 'src/components/motion/command-palette.tsx',
    acceptsContent: true,
  },

  {
    id: 'reactbits-split-text',
    brand: 'reactbits',
    name: 'Split Text',
    kind: 'atom',
    category: 'Text animations',
    description: 'Splits text into characters for a staggered entrance.',
    install: 'npx shadcn@latest add @react-bits/SplitText-TS-TW',
    deps: ['gsap', '@gsap/react'],
    source: 'src/components/SplitText.tsx',
    acceptsContent: true,
  },
  {
    id: 'reactbits-blur-text',
    brand: 'reactbits',
    name: 'Blur Text',
    kind: 'atom',
    category: 'Text animations',
    description: 'Text starts blurred and crisply resolves in place.',
    install: 'npx shadcn@latest add @react-bits/BlurText-TS-TW',
    deps: ['motion'],
    source: 'src/components/BlurText.tsx',
    acceptsContent: true,
  },
  {
    id: 'reactbits-shiny-text',
    brand: 'reactbits',
    name: 'Shiny Text',
    kind: 'atom',
    category: 'Text animations',
    description: 'A sheen of light that sweeps across the words.',
    install: 'npx shadcn@latest add @react-bits/ShinyText-TS-TW',
    deps: [],
    source: 'src/components/ShinyText.tsx',
    acceptsContent: true,
  },
  {
    id: 'reactbits-dock',
    brand: 'reactbits',
    name: 'Dock',
    kind: 'block',
    category: 'Components',
    description: 'A dock that magnifies its items as the pointer approaches.',
    install: 'npx shadcn@latest add @react-bits/Dock-TS-TW',
    deps: ['react-dom'],
    source: 'src/components/Dock.tsx',
    acceptsContent: true,
  },

  /* Every registry block, generated by its installer script. Four beUI and
     four Bencho blocks are hand-tuned below; keep those and drop the generated
     duplicates so item ids stay unique. */
  /* The 404 designs are whole pages, and five in a row at the top of the
     catalogue read as this site failing. They stay in, at the end of their
     brand, with a browser frame around the preview. */
  ...BEUI_ITEMS.filter((item) => !HAND_TUNED.has(item.id))
    .slice()
    .sort((a, b) => Number(a.id.startsWith('beui-not-found-')) - Number(b.id.startsWith('beui-not-found-'))),
  ...REACTBITS_ITEMS,
  ...BLOCKSSO_ITEMS,
  ...BENCHO_ITEMS.filter((item) => !HAND_TUNED.has(item.id)),

  {
    id: 'bencho-like',
    brand: 'bencho',
    name: 'Like',
    kind: 'atom',
    category: 'Press',
    description: 'A like button that bursts into confetti when pressed.',
    install: 'npx shadcn@latest add @bencho/like',
    deps: ['framer-motion', 'lucide-react'],
    source: 'src/components/bencho/like/Like.tsx',
    acceptsContent: false,
  },
  {
    id: 'bencho-signature',
    brand: 'bencho',
    name: 'Signature',
    kind: 'atom',
    category: 'Draw',
    description: 'A signature pad that smooths the drawn line.',
    install: 'npx shadcn@latest add @bencho/signature',
    deps: ['framer-motion'],
    source: 'src/components/bencho/signature/Signature.tsx',
    acceptsContent: false,
  },
  {
    id: 'bencho-liq-toggle',
    brand: 'bencho',
    name: 'Liquid Toggle',
    kind: 'atom',
    category: 'Press',
    description: 'A toggle whose thumb stretches like a droplet.',
    install: 'npx shadcn@latest add @bencho/liq-toggle',
    deps: ['framer-motion'],
    source: 'src/components/bencho/liq-toggle/Toggle.tsx',
    acceptsContent: false,
  },
  {
    id: 'bencho-wake-slider',
    brand: 'bencho',
    name: 'Wake Slider',
    kind: 'atom',
    category: 'Drag',
    description: 'A slider that leaves a wake of bars behind the thumb.',
    install: 'npx shadcn@latest add @bencho/wake-slider',
    deps: ['framer-motion'],
    source: 'src/components/bencho/wake-slider/WakeSlider.tsx',
    acceptsContent: false,
  },
]

export const TOTALS = {
  installed: ITEMS.length,
  beui: BRANDS[0]!.counts.atoms,
  reactbits: 1294,
  blocksso: BRANDS[2]!.counts.atoms,
  bencho: BRANDS[3]!.counts.atoms,
}

export const brandOf = (id: BrandId) => BRANDS.find((b) => b.id === id)!
export const itemOf = (id: string) => ITEMS.find((i) => i.id === id)

/* The Button bench draws only its label, so a Body field would change
   nothing. Both inspectors hide it for these items. */
const NO_BODY_COPY = new Set(['beui-button-base'])
export const usesBodyCopy = (id: string | undefined) => !id || !NO_BODY_COPY.has(id)
