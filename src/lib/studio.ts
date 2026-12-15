import type { BrandId, StudioItem } from '../studio'

/*
  The bench edits a block through this style: the tokens the four ecosystems
  actually use — colour, type, shape, an icon and an image — with one set of
  defaults per brand so a block starts in its own ecosystem's voice.
*/

export type IconName = 'sparkles' | 'zap' | 'layers' | 'arrow' | 'play' | 'heart' | 'star' | 'pointer'

export type BlockStyle = {
  title: string
  body: string
  bg: string
  surface: string
  ink: string
  accent: string
  font: 'sans' | 'serif' | 'mono'
  size: number
  weight: number
  /** Hundredths of an em: -4 = -0.04em. */
  tracking: number
  radius: number
  border: number
  shadow: 'none' | 'soft' | 'lift'
  icon: IconName
  showIcon: boolean
  /** A poster path, or empty for no image. */
  image: string
}

export type StudioBlock = { id: string; item: string; style: BlockStyle; props?: Record<string, unknown> }

/*
  The width each ecosystem's components are designed at. The bench renders a
  block inside a frame of this width, never scaled: at phone size the frame is
  wider than the card, so the stage scrolls instead of shrinking or cropping
  the block.
*/
export const PREVIEW_WIDTH: Record<BrandId, number> = {
  beui: 640,
  reactbits: 720,
  blocksso: 600,
  bencho: 520,
}

export const ICON_NAMES: { id: IconName; label: string }[] = [
  { id: 'sparkles', label: 'Sparkles' },
  { id: 'zap', label: 'Zap' },
  { id: 'layers', label: 'Layers' },
  { id: 'arrow', label: 'Arrow' },
  { id: 'play', label: 'Play' },
  { id: 'heart', label: 'Heart' },
  { id: 'star', label: 'Star' },
  { id: 'pointer', label: 'Pointer' },
]

export const FONTS: { id: BlockStyle['font']; label: string; stack: string }[] = [
  { id: 'sans', label: 'Sans', stack: "'Google Sans', ui-sans-serif, system-ui, sans-serif" },
  { id: 'serif', label: 'Serif', stack: "Georgia, 'Times New Roman', serif" },
  { id: 'mono', label: 'Mono', stack: "ui-monospace, SFMono-Regular, Menlo, monospace" },
]

export const POSTERS = [
  { id: '', label: 'No image' },
  { id: '/images/lab/11812293.webp', label: 'Harley Turan' },
  { id: '/images/lab/32043589.webp', label: 'Stagger' },
  { id: '/images/lab/3359637.webp', label: 'Type' },
  { id: '/images/lab/13960439.webp', label: 'Spring' },
  { id: '/images/lab/5889649.webp', label: 'Grid' },
  { id: '/images/lab/4631090.webp', label: 'Menu' },
]

export const SHADOW_VALUE: Record<BlockStyle['shadow'], string> = {
  none: 'none',
  soft: '0 1px 2px rgb(0 0 0 / 0.06), 0 10px 24px -14px rgb(0 0 0 / 0.25)',
  lift: '0 2px 6px rgb(0 0 0 / 0.1), 0 24px 48px -18px rgb(0 0 0 / 0.35)',
}

export const DEFAULT_STYLE: Record<BrandId, BlockStyle> = {
  beui: {
    title: 'Base Button',
    body: 'A button with a subtle spring press, variants and sizes.',
    bg: '#f5f5f4',
    surface: '#ffffff',
    ink: '#18181b',
    accent: '#18181b',
    font: 'sans',
    size: 16,
    weight: 500,
    tracking: -2,
    radius: 16,
    border: 1,
    shadow: 'soft',
    icon: 'sparkles',
    showIcon: true,
    image: '',
  },
  reactbits: {
    title: 'Split Text',
    body: 'Splits text into characters for a staggered entrance.',
    bg: '#08080f',
    surface: '#151521',
    ink: '#f5f3ff',
    accent: '#8b5cf6',
    font: 'sans',
    size: 16,
    weight: 600,
    tracking: -3,
    radius: 16,
    border: 0,
    shadow: 'lift',
    icon: 'zap',
    showIcon: true,
    image: '',
  },
  blocksso: {
    title: 'Stats',
    body: 'Four headline numbers with a quiet trend row.',
    bg: '#f7f7f8',
    surface: '#ffffff',
    ink: '#0a0a0a',
    accent: '#2563eb',
    font: 'sans',
    size: 16,
    weight: 500,
    tracking: -1,
    radius: 12,
    border: 1,
    shadow: 'soft',
    icon: 'layers',
    showIcon: true,
    image: '',
  },
  bencho: {
    title: 'Elastic Slider',
    body: 'A slider that stretches and settles under the thumb.',
    bg: '#1c1b19',
    surface: '#26241f',
    ink: '#f4f0e8',
    accent: '#ff5c39',
    font: 'sans',
    size: 16,
    weight: 500,
    tracking: 0,
    radius: 14,
    border: 1,
    shadow: 'soft',
    icon: 'pointer',
    showIcon: true,
    image: '',
  },
}

export const styleFor = (item: StudioItem): BlockStyle => ({
  ...DEFAULT_STYLE[item.brand],
  title: item.name,
  body: item.description,
})

export const newBlock = (item: StudioItem, index: number): StudioBlock => ({
  id: `${item.id}-${Date.now().toString(36)}-${index}`,
  item: item.id,
  style: styleFor(item),
})
