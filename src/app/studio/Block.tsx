import { Component, Suspense, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react'

import { itemOf } from '../../studio'
import { BeuiPreview } from '../../studio/beui'
import { BenchoPreview } from '../../studio/bencho'
import { INSTALLED, InstalledBlock } from '../../studio/blocksso'
import { ReactBitsPreview } from '../../studio/reactbits'
import { PortalContainerContext } from '../../components/ui/portal-container'
import { CommandMenuCard } from './CommandMenuCard'
import { FONTS, PREVIEW_WIDTH, SHADOW_VALUE, type BlockStyle, type StudioBlock } from '../../lib/studio'
import { Button } from '../../components/motion/button/base'
import { CommandPalette } from '../../components/motion/command-palette'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/motion/tabs'
import { fitTimelineItemWidth, Timeline } from '../../components/motion/timeline'
import SplitText from '../../components/SplitText'
import BlurText from '../../components/BlurText'
import ShinyText from '../../components/ShinyText'
import Dock from '../../components/Dock'
import Stats01 from '../../components/stats-01'
import Login01 from '../../components/login-01'
import Dialog01 from '../../components/dialog-01'
import FileUpload01 from '../../components/file-upload-01'
import Table01 from '../../components/table-01'
import { ProjectFolder } from '../../components/beui/components/motion/project-folder'
import { Like } from '../../components/bencho/like/Like'
import { Signature } from '../../components/bencho/signature/Signature'
import { Toggle } from '../../components/bencho/liq-toggle/Toggle'
import { WakeSlider } from '../../components/bencho/wake-slider/WakeSlider'
import { StudioIcon } from './Icon'
import { SOUND_BY_ID, SoundDemo, SoundKitDemo } from './sounds'
import { CHART_DEMOS_A } from './demos-charts-a'
import { CHART_DEMOS_B } from './demos-charts-b'
import { DEMOS_C } from './demos-charts-c'
import { DATA_DEMOS } from './demos-data'
import { PICKER_DEMOS } from './demos-pickers'
import { EXTRA_DEMOS_1 } from './demos-extra-1'
import { EXTRA_DEMOS_2 } from './demos-extra-2'
import { EXTRA_DEMOS_3 } from './demos-extra-3'
import { EXTRA_DEMOS_4 } from './demos-extra-4'
import { EXTRA_DEMOS_5 } from './demos-extra-5'
import { OTHER_DEMOS } from './demos-other'
import { EXTRA_DEMOS_6 } from './demos-extra-6'
import { BEUI_USAGE_DEMOS } from './demos-beui'

/*
  Every block here is the component that was installed from its registry, not a
  reconstruction. The bench passes the block's tokens into that component's own
  CSS variables (beUI and blocks.so read the shadcn names, Bencho reads its
  --bencho- names) and into the props the component exposes, so editing a
  colour, a type stack, a radius, an icon or an image changes the real thing.
*/

/* Data blocks that cannot render without their own sample data. Each demo
   feeds the installed component real rows, so the card shows the block
   working rather than a placeholder. */
const REGISTRY_DEMOS: Record<string, ComponentType> = {
  ...CHART_DEMOS_A,
  ...CHART_DEMOS_B,
  ...DEMOS_C,
  ...DATA_DEMOS,
  ...PICKER_DEMOS,
  ...EXTRA_DEMOS_1,
  ...EXTRA_DEMOS_2,
  ...EXTRA_DEMOS_3,
  ...EXTRA_DEMOS_4,
  ...EXTRA_DEMOS_5,
  ...OTHER_DEMOS,
  ...EXTRA_DEMOS_6,
  ...BEUI_USAGE_DEMOS,
}

/*
  A lazy demo is a separate module. If that module fails to arrive (the dev
  server is restarting, or HMR replaced a chunk mid-scroll) the card would sit
  on the Suspense fallback for ever, which reads as an empty band. React caches
  the rejected import, so the fix is a one-time reload, guarded so a genuinely
  broken module cannot reload the page in a loop.
*/
class DemoBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    const message = String((error as { message?: string })?.message ?? error)
    const chunk = /dynamically imported module|Importing a module script failed|Failed to fetch/i.test(message)
    if (!chunk) return
    try {
      const last = Number(sessionStorage.getItem('lab:chunk-reload') ?? 0)
      if (Date.now() - last < 10000) return
      sessionStorage.setItem('lab:chunk-reload', String(Date.now()))
    } catch {
      return
    }
    location.reload()
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

function isDark(style: BlockStyle) {
  const hex = style.bg.replace('#', '')
  if (hex.length !== 6) return false
  const r = Number.parseInt(hex.slice(0, 2), 16)
  const g = Number.parseInt(hex.slice(2, 4), 16)
  const b = Number.parseInt(hex.slice(4, 6), 16)
  return (r * 299 + g * 587 + b * 114) / 1000 < 128
}

function relativeLum(hex: string): number | null {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null
  const n = Number.parseInt(full, 16)
  const channel = (v: number) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}

/* Text on an accent fill. This used the page background, so a pale accent (a
   pastel tab pill, a soft button) got a near-white label at about 1.1:1. Keep
   the background while it reads; otherwise use the ink. */
function onFill(fill: string, ink: string, bg: string): string {
  const f = relativeLum(fill)
  const i = relativeLum(ink)
  const b = relativeLum(bg)
  if (f === null || i === null || b === null) return bg
  const ratio = (a: number) => (Math.max(a, f) + 0.05) / (Math.min(a, f) + 0.05)
  const onBg = ratio(b)
  const onInk = ratio(i)
  return onBg >= 4.5 || onInk <= onBg ? bg : ink
}

function canvas(style: BlockStyle): CSSProperties {
  const font = FONTS.find((entry) => entry.id === style.font)!
  const accentInk = onFill(style.accent, style.ink, style.bg)
  return {
    '--background': style.bg,
    '--foreground': style.ink,
    '--card': style.surface,
    '--card-foreground': style.ink,
    '--popover': style.surface,
    '--popover-foreground': style.ink,
    '--primary': style.accent,
    '--primary-foreground': accentInk,
    '--secondary': style.surface,
    '--secondary-foreground': style.ink,
    '--muted': style.surface,
    '--muted-foreground': style.ink,
    '--accent': style.accent,
    '--accent-foreground': accentInk,
    '--border': `${style.ink}22`,
    '--input': `${style.ink}22`,
    '--ring': style.accent,
    '--radius': `${style.radius}px`,
    '--bencho-font-ui': font.stack,
    '--bencho-bg': style.bg,
    '--bencho-board': style.bg,
    '--bencho-card': style.surface,
    '--bencho-surface': style.surface,
    '--bencho-surface-2': style.surface,
    '--bencho-surface-3': style.surface,
    '--bencho-ink': style.ink,
    '--bencho-ink-2': style.ink,
    '--bencho-ink-3': style.ink,
    '--bencho-on-ink': style.bg,
    '--bencho-fill-slab': `color-mix(in srgb, ${style.ink} 9%, ${style.bg})`,
    '--bencho-slab': style.ink,
    '--bencho-slab-dark': style.bg,
    '--bencho-on-slab': style.bg,
    '--bencho-fill-on': style.accent,
    '--bencho-pick': style.accent,
    '--bencho-signal': style.accent,
    '--bencho-focus': style.accent,
    background: style.bg,
    color: style.ink,
    fontFamily: font.stack,
    fontSize: `${style.size}px`,
    fontWeight: style.weight,
    letterSpacing: `${style.tracking / 100}em`,
    borderRadius: style.radius,
    boxShadow: SHADOW_VALUE[style.shadow],
  } as CSSProperties
}

/* Overlays render into a portal, outside the card that opened them. The card
   used last owns the open overlay, so the mount hold stays card-scoped. */
const OVERLAY_SELECTOR = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]'
let overlayOwner: Element | null = null

export function StudioBlockView({
  block,
  preview = false,
  frameWidth,
}: {
  block: StudioBlock
  preview?: boolean
  /** The editor's chosen stage width; the catalogue uses the block's own. */
  frameWidth?: number
}) {
  const item = itemOf(block.item)
  const host = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(true)
  const [held, setHeld] = useState<number | null>(null)

  /*
    A live block stays mounted only while its card is near the viewport. The
    catalogue renders hundreds of cards; leaving every mounted block alive
    piles up three.js scenes, GSAP timelines and rAF loops until a phone's
    renderer is killed, which is what made the list look like it never loaded.
  */
  useEffect(() => {
    const node = host.current
    if (!node) return
    /* A portal puts an overlay outside the card, so remember which card was
       used last: only that card is exempt while the overlay is open. */
    const claim = () => {
      overlayOwner = node
    }
    node.addEventListener('pointerdown', claim, true)
    node.addEventListener('focusin', claim)
    const observer = new IntersectionObserver((records) => {
      const entry = records[0]
      if (!entry) return
      if (!entry.isIntersecting) {
        /* Do not tear down the card that owns an open overlay even when the
           page scrolls it away (a dialog moves focus into its field). */
        const overlayOpen = overlayOwner === node && Boolean(document.querySelector(OVERLAY_SELECTOR))
        const focusInside = Boolean(document.activeElement && node.contains(document.activeElement))
        if (overlayOpen || focusInside) return
        const height = node.offsetHeight
        setHeld((current) => current ?? (height > 0 ? height : null))
      } else {
        setHeld(null)
      }
      setNear(entry.isIntersecting)
    }, { rootMargin: '800px 0px' })
    observer.observe(node)
    return () => {
      observer.disconnect()
      node.removeEventListener('pointerdown', claim, true)
      node.removeEventListener('focusin', claim)
      if (overlayOwner === node) overlayOwner = null
    }
  }, [])

  if (!item) return null

  return (
    <div
      style={canvas(block.style)}
      className={preview ? 'relative overflow-hidden p-3' : 'relative overflow-hidden p-5'}
      data-brand={item.brand}
    >
      {block.style.image && (
        <img
          src={block.style.image}
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
        />
      )}
      <div ref={host} className="relative">
        {/* The stage (and its frame marker) always stays mounted; only the live
            block is released, so the card keeps its measured width and the
            heavy component is the only thing dropped. */}
        <Stage width={frameWidth ?? item.frame ?? PREVIEW_WIDTH[item.brand]} align={item.align}>
          {near ? <Bench item={item.id} style={block.style} props={block.props} /> : <div aria-hidden style={{ minHeight: held ?? undefined }} />}
        </Stage>
      </div>
    </div>
  )
}

function Bench({ item, style, props }: { item: string; style: BlockStyle; props?: Record<string, unknown> }) {
  switch (item) {
    case 'beui-button-base':
      return (
        <div className="flex flex-col items-start gap-3 py-1">
          <Button
            variant="primary"
            size="md"
            ripple
            className="!rounded-[var(--radius)]"
            style={{ fontSize: style.size }}
          >
            {style.showIcon && <StudioIcon name={style.icon} size={16} />}
            {style.title}
          </Button>
          <p className="max-w-[40ch] text-[11.5px] leading-[1.45] opacity-70">{style.body}</p>
        </div>
      )

    case 'beui-tabs':
      return (
        <div className="py-1">
          <Tabs defaultValue="one" variant="pill">
            <TabsList>
              <TabsTrigger value="one">{style.title}</TabsTrigger>
              <TabsTrigger value="two">Details</TabsTrigger>
            </TabsList>
            <TabsContent value="one">
              <p className="px-1 py-3 text-[12.5px] leading-[1.5] opacity-75">{style.body}</p>
            </TabsContent>
            <TabsContent value="two">
              <p className="px-1 py-3 text-[12.5px] leading-[1.5] opacity-75">
                The installed Tabs component: the pill glides between these panels.
              </p>
            </TabsContent>
          </Tabs>
        </div>
      )

    case 'beui-timeline':
      return <TimelineBench style={style} />

    case 'beui-command-palette':
      return <Palette style={style} />

    /* The folder only opens its overlay when it has cards to show, so the
       bench gives it three. */
    case 'beui-project-folder':
      return (
        <ProjectFolder
          title="Motion Lab"
          description="Updated 4 minutes ago"
          previews={[
            { id: 'folder-one', content: <div className="h-full w-full bg-gradient-to-br from-amber-300 to-rose-500" /> },
            { id: 'folder-two', content: <div className="h-full w-full bg-gradient-to-br from-sky-400 to-indigo-600" /> },
            { id: 'folder-three', content: <div className="h-full w-full bg-gradient-to-br from-emerald-300 to-teal-600" /> },
          ]}
        />
      )

    case 'reactbits-split-text':
      return (
        <SplitText
          text={style.title}
          color={style.ink}
          accentColor={style.accent}
          className="block font-semibold"
          effect="rise"
          trigger="load"
        />
      )

    case 'reactbits-blur-text':
      return (
        <BlurText
          text={style.title}
          color={style.ink}
          fromColor={style.accent}
          className="block font-semibold"
          effect="blur"
          trigger="load"
        />
      )

    case 'reactbits-shiny-text':
      return (
        <ShinyText
          text={style.title}
          color={style.ink}
          shineColor={style.accent}
          className="block font-semibold"
        />
      )

    case 'reactbits-dock':
      return <DockBench style={style} />

    case 'blocksso-stats-01':
      return <Stats01 />

    case 'blocksso-login-01':
      return <LoginBench />

    case 'blocksso-command-menu-04':
      /* The block is a search dialog that opens on mount. Left to itself the
         dialog portals to <body> and covers the whole catalogue, so this card
         gives it a container of its own and the height the palette needs. */
      return <CommandMenuCard />

    case 'blocksso-dialog-01':
      return (
        <div className="flex flex-col items-start gap-2 py-2">
          <Dialog01 />
          <p className="text-[11px] opacity-60">The installed dialog, closed until its trigger is used.</p>
        </div>
      )

    case 'blocksso-file-upload-01':
      return <FileUpload01 />

    case 'blocksso-table-01':
      return <Table01 />

    case 'bencho-like':
      return (
        <div className="flex w-full justify-center py-1">
          <Like
            start={128}
            effect="Bloom"
            burst={style.showIcon ? 70 : 30}
            color={isDark(style) ? 'Ink' : 'Red'}
          />
        </div>
      )

    case 'bencho-signature':
      return (
        <div className="flex justify-center">
          <Signature
            pen={Math.min(90, Math.max(20, style.weight))}
            smooth={Math.min(90, Math.max(20, 50 + style.tracking * 4))}
            ink={isDark(style) ? 'White' : 'Black'}
            corner={style.showIcon ? 20 : 8}
          />
        </div>
      )

    case 'bencho-liq-toggle':
      return (
        <div className="flex justify-center py-3">
          <Toggle stretch={Math.round(style.radius * 1.6)} speed={Math.round(50 + style.tracking * 4)} />
        </div>
      )

    /* The ball moves in a fixed 300px well, which is wider than a phone
       card: the card scrolls sideways to it rather than cutting the edge
       off the play area. */
    case 'bencho-drag-ball':
      return (
        <div className="w-full max-w-full overflow-x-auto">
          <BenchoPreview id={item} />
        </div>
      )

    case 'bencho-wake-slider':
      return (
        <div className="py-2">
          <WakeSlider bars={36} wake={Math.round(60 + style.tracking * 5)} />
        </div>
      )

    default:
      /* Every generated catalogue entry renders its installed registry file.
         The curated cases above win for the blocks that need a small wrapper. */
      if (INSTALLED[item]) return <InstalledBlock id={item} />
      /* The beUI sounds are audio modules; their preview plays the recipe. */
      if (item === 'beui-sound-kit') return <SoundKitDemo />
      if (SOUND_BY_ID[item]) return <SoundDemo id={item} />
      /* Charts and data blocks, rendered with their own demo rows. A demo
         that is wider than a phone card scrolls inside the frame instead of
         pushing its content past the card's edge. */
      const Demo = REGISTRY_DEMOS[item]
      if (Demo) {
        return (
          <div className="w-full max-w-full overflow-x-auto">
            <DemoBoundary>
              <Suspense fallback={<div aria-hidden style={{ minHeight: 120 }} />}>
                <Demo {...(props ?? {})} />
              </Suspense>
            </DemoBoundary>
          </div>
        )
      }
      /* The not-found blocks are whole 404 page designs, not widgets. Frame
         them as a page so the card reads as a demo, not as this app failing. */
      if (item.startsWith('beui-not-found-')) {
        return (
          <PageSpecimen href="beui.dev/404">
            <BeuiPreview id={item} />
          </PageSpecimen>
        )
      }
      if (item.startsWith('beui-')) return <BeuiPreview id={item} />
      if (item.startsWith('reactbits-')) return <ReactBitsPreview id={item} overrides={props} />
      if (item.startsWith('bencho-')) return <BenchoPreview id={item} />
      return null
  }
}

/* A page-level demo (a whole 404 design) shown the way a browser would show
   it: a small chrome bar names the page, so the card cannot be mistaken for
   this app's own error page. */
function PageSpecimen({ href, children }: { href: string; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-[10px] ring-1 ring-line">
      <div aria-hidden className="flex items-center gap-1.5 border-b border-line bg-surface-2 px-2.5 py-1.5">
        <span className="size-1.5 rounded-full bg-ink/20" />
        <span className="size-1.5 rounded-full bg-ink/20" />
        <span className="size-1.5 rounded-full bg-ink/20" />
        <span className="ml-1 truncate text-[10px] text-ink-muted">{href}</span>
      </div>
      {children}
    </div>
  )
}

function LoginBench() {
  const [signed, setSigned] = useState(false)
  return (
    <div
      className="overflow-hidden"
      onSubmitCapture={(event) => {
        event.preventDefault()
        setSigned(true)
      }}
    >
      <Login01 />
      {signed && (
        <p role="status" className="pb-2 text-[11px] opacity-70">Signed in</p>
      )}
    </div>
  )
}

/*
  The block is drawn at its own width, never scaled, but the frame never
  exceeds the space the card gives it: on a phone the block lays out at the
  card's width, so the whole preview fits on screen instead of being a wider
  strip that has to be scrolled sideways. A block with content that cannot
  reflow still gets a scrolling stage, so nothing is cropped either way.
*/
function Stage({
  width,
  align = 'start',
  children,
}: {
  width: number
  align?: 'start' | 'center'
  children: ReactNode
}) {
  const host = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const [frame, setFrame] = useState(width)
  const [more, setMore] = useState(false)
  const [container, setContainer] = useState<HTMLDivElement | null>(null)

  useLayoutEffect(() => {
    const el = host.current
    if (!el) return
    const fit = () => {
      const available = el.clientWidth
      setFrame(available > 0 ? Math.min(width, available) : width)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    return () => observer.disconnect()
  }, [width])

  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const update = () => {
      setMore(el.scrollWidth - el.clientWidth - el.scrollLeft > 1)
    }
    /* A centred block (a coverflow with its focus in the middle) starts in
       the middle, so its first visible state is its actual focus. */
    el.scrollLeft = align === 'center' ? (el.scrollWidth - el.clientWidth) / 2 : 0
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    el.addEventListener('scroll', update, { passive: true })
    return () => {
      observer.disconnect()
      el.removeEventListener('scroll', update)
    }
  }, [width, align, frame])

  return (
    <div ref={host} className="relative">
      <div
        ref={scroller}
        data-preview-stage
        data-preview-fit={frame < width ? '' : undefined}
        aria-label="The installed block at its own size. Scroll sideways to reach all of it."
        className="overflow-x-auto overscroll-x-contain"
      >
        <div
          ref={setContainer}
          data-preview-frame
          data-preview-width={frame}
          /* A block that opens a dialog, sheet or menu on mount would portal it
             to <body> and pin a modal, full-viewport overlay over the whole
             catalogue: body scroll locks, the page dims, and the card's own
             preview is painted over. Making the frame a containing block and
             the portal target keeps every overlay inside its card. */
          style={{ width: frame, contain: 'paint' }}
        >
          {container && (
            <PortalContainerContext.Provider value={container}>{children}</PortalContainerContext.Provider>
          )}
        </div>
      </div>
      {more && (
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[var(--background)] to-transparent"
          />
          <p aria-hidden className="mt-2 text-[10.5px] opacity-60">
            Scroll sideways to see the whole block →
          </p>
        </>
      )}
    </div>
  )
}

/*
  The timeline is a coverflow stage: one focused card with a gap beside it and
  a smaller card either side. The preview asks the timeline for the widest
  cards whose row still fits the card it sits in, so its size follows the
  timeline's own gap and side scale instead of repeating them here.
*/
function TimelineBench({ style }: { style: BlockStyle }) {
  const host = useRef<HTMLDivElement>(null)
  const [itemWidth, setItemWidth] = useState(190)

  useLayoutEffect(() => {
    const el = host.current
    if (!el) return
    const measure = () => {
      const stage = el.clientWidth
      if (!stage) return
      setItemWidth(fitTimelineItemWidth(stage))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={host}>
      <Timeline
        events={[
          { id: 'one', date: '2025-01-04', title: style.title, meta: style.body },
          { id: 'two', date: '2025-03-12', title: 'Second chapter', meta: 'A card with its own meta line.' },
          { id: 'three', date: '2025-06-20', title: 'Third chapter', meta: 'Drag, or use the arrow keys.' },
        ]}
        height={340}
        itemWidth={itemWidth}
      />
    </div>
  )
}

function Palette({ style }: { style: BlockStyle }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex flex-col items-start gap-3 py-2">
      <Button aria-haspopup="dialog" variant="outline" size="sm" onClick={() => setOpen(true)}>
        {style.showIcon && <StudioIcon name={style.icon} size={14} />}
        {style.title}
      </Button>
      <p className="max-w-[40ch] text-[11px] leading-[1.45] opacity-60">{style.body}</p>
      <CommandPalette
        open={open}
        onOpenChange={setOpen}
        placeholder={style.body}
        items={[
          { id: 'one', label: style.title, group: 'Catalogued', hint: '↵', onSelect: () => setOpen(false) },
          { id: 'two', label: 'Copy the install command', group: 'Actions', onSelect: () => setOpen(false) },
        ]}
      />
    </div>
  )
}

function DockBench({ style }: { style: BlockStyle }) {
  const [picked, setPicked] = useState<string | null>(null)
  return (
    <div className="relative flex min-h-[80px] flex-col items-center justify-center gap-1 overflow-hidden">
      <Dock
        items={[
          { icon: <StudioIcon name="sparkles" size={20} />, label: style.title, onClick: () => setPicked(style.title) },
          {
            icon: style.image ? (
              <img src={style.image} alt="" className="size-6 rounded-[6px] object-cover" />
            ) : (
              <StudioIcon name="layers" size={20} />
            ),
            label: style.showIcon ? style.icon : 'Image',
            onClick: () => setPicked(style.showIcon ? style.icon : 'Image'),
          },
          { icon: <StudioIcon name="heart" size={20} />, label: 'Like', onClick: () => setPicked('Like') },
          { icon: <StudioIcon name="star" size={20} />, label: 'Collect', onClick: () => setPicked('Collect') },
        ]}
        theme={isDark(style) ? 'dark' : 'light'}
        panelHeight={56}
        showLabels
        showIndicators
      />
      <p role="status" className="text-[11px] opacity-70">
        {picked ? `Opened ${picked}` : 'Tap a dock item'}
      </p>
    </div>
  )
}

