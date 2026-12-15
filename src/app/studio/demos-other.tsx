import { lazy, Suspense, type ComponentType, type ReactNode } from 'react'

import LogoLoop from '../../components/reactbits/logoloop/LogoLoop/LogoLoop'
import CountUp from '../../components/reactbits/countup/CountUp/CountUp'
import RotatingText from '../../components/reactbits/rotatingtext/RotatingText/RotatingText'
import RubberSegment from '../../components/reactbits/rubbersegment/RubberSegment/RubberSegment'

import { FoldingBill } from '../../components/bencho/folding-bill/FoldingBill'
import { Picker } from '../../components/bencho/picker/Picker'

/*
  The blocks below are installed and complete, but they need a caller: a set of
  logos, a paragraph, a few cards, rows of data, or a page-shaped frame. Each
  demo supplies exactly that, so the catalogue shows the block working at 1:1
  instead of a "source installed" placeholder.

  The React Bits and blocks.so files are loaded through Vite's glob rather than
  static imports. Their installed sources are excluded from the typecheck and
  carry a handful of upstream type errors (a matter-js declaration, a three.js
  shader union, an unused local); a static import would drag those into
  `tsc --noEmit` for a preview that runs fine. The glob keeps the real files as
  the thing that renders, loaded on demand.
*/
const VENDOR = {
  ...import.meta.glob('../../vendor/reactbits/**/*.tsx'),
  ...import.meta.glob('../../vendor/blocksso/**/*.tsx'),
}

type Loose = ComponentType<Record<string, unknown>>

function lazyVendor(path: string, name = 'default'): Loose {
  const load = VENDOR[path]
  /* A missing file must not take the whole catalogue down with it: the card
     shows the reason instead. */
  if (!load) {
    return function MissingModule() {
      return <p className="p-4 text-[12px] text-ink-muted">The installed file for this block is missing.</p>
    }
  }
  return lazy(async () => {
    const mod = (await load()) as Record<string, unknown>
    const Component = (mod[name] ?? mod.default) as Loose
    return { default: Component }
  })
}

/* A page-shaped block (chat, mail, command menu) needs a bounded frame. */
function Screen({ children, height = 460 }: { children: ReactNode; height?: number }) {
  return (
    <div className="relative w-full overflow-hidden rounded-[10px] ring-1 ring-line" style={{ height }}>
      <div className="absolute inset-0 [&>*]:!h-full [&>*]:!min-h-0">{children}</div>
    </div>
  )
}

function Pending() {
  return <p className="p-6 text-[12px] text-ink-muted">Loading the installed block…</p>
}

function Loaded({ children }: { children: ReactNode }) {
  return <Suspense fallback={<Pending />}>{children}</Suspense>
}

/* Photos already in the project, used as the content these demos need. */
const SHOTS = [
  '/images/lab/11812293.webp',
  '/images/lab/12526783.webp',
  '/images/lab/13955043.webp',
  '/images/lab/13960439.webp',
  '/images/lab/10589433.webp',
]

const PixelSwap = lazyVendor('../../vendor/reactbits/pixelswap/PixelSwap/PixelSwap.tsx')
const FallingText = lazyVendor('../../vendor/reactbits/fallingtext/FallingText/FallingText.tsx')
const ScrollVelocity = lazyVendor('../../vendor/reactbits/scrollvelocity/ScrollVelocity/ScrollVelocity.tsx')
const FoldText = lazyVendor('../../vendor/reactbits/foldtext/FoldText/FoldText.tsx')
const FlexCarousel = lazyVendor('../../vendor/reactbits/flexcarousel/FlexCarousel/FlexCarousel.tsx')
const MorphSlider = lazyVendor('../../vendor/reactbits/morphslider/MorphSlider/MorphSlider.tsx')
const Masonry = lazyVendor('../../vendor/reactbits/masonry/Masonry/Masonry.tsx')
const ShapeWaves = lazyVendor('../../vendor/reactbits/shapewaves/ShapeWaves/ShapeWaves.tsx')
const AeroShards = lazyVendor('../../vendor/reactbits/aeroshards/AeroShards/AeroShards.tsx')
const MagnetLines = lazyVendor('../../vendor/reactbits/magnetlines/MagnetLines/MagnetLines.tsx')
const FolderFloat = lazyVendor('../../vendor/reactbits/folderfloat/FolderFloat/FolderFloat.tsx')
const TearTicket = lazyVendor('../../vendor/reactbits/tearticket/TearTicket/TearTicket.tsx')

const Ai01 = lazyVendor('../../vendor/blocksso/components/ai-01.tsx')
const Ai02 = lazyVendor('../../vendor/blocksso/components/ai-02.tsx')
const Ai03 = lazyVendor('../../vendor/blocksso/components/ai-03.tsx')
const Ai04 = lazyVendor('../../vendor/blocksso/components/ai-04.tsx')
const Chat01 = lazyVendor('../../vendor/blocksso/components/chat-01.tsx')
const Chat02 = lazyVendor('../../vendor/blocksso/components/chat-02.tsx')
const Chat03 = lazyVendor('../../vendor/blocksso/app/chat/page.tsx')
const CommandMenu03 = lazyVendor('../../vendor/blocksso/components/command-menu-03.tsx', 'CommandMenu03')
const Table03 = lazyVendor('../../vendor/blocksso/components/table-03.tsx')
const MailPage = lazyVendor('../../vendor/blocksso/app/page.tsx')
const DashboardPage = lazyVendor('../../vendor/blocksso/app/dashboard/page.tsx')
const Table05 = lazyVendor('../../vendor/blocksso/components/table-05.tsx')

function LogoLoopDemo() {
  const logos = ['Motion', 'Vercel', 'Linear', 'Raycast', 'Framer', 'Stripe'].map((name) => ({
    node: (
      <span className="px-4 text-[15px] font-medium tracking-[-0.01em] text-ink-2" key={name}>
        {name}
      </span>
    ),
    title: name,
  }))
  return (
    <div className="w-full py-6">
      <LogoLoop logos={logos} speed={70} logoHeight={28} gap={28} fadeOut />
    </div>
  )
}

function PixelSwapDemo() {
  return (
    <Loaded>
      <PixelSwap
        firstContent={
          <div className="grid h-full w-full place-items-center bg-ink">
            <span className="text-[15px] font-medium text-canvas">Before</span>
          </div>
        }
        secondContent={
          <div className="grid h-full w-full place-items-center bg-accent">
            <span className="text-[15px] font-medium text-canvas">After</span>
          </div>
        }
        trigger="hover"
        pixelSize={26}
      />
    </Loaded>
  )
}

function CountUpDemo() {
  return (
    <div className="flex flex-col items-center gap-1 py-10">
      <CountUp to={48210} from={0} duration={1.6} separator="," className="text-[40px] font-medium tabular-nums text-ink" />
      <span className="text-[12px] text-ink-muted">installed through the registry</span>
    </div>
  )
}

function FallingTextDemo() {
  return (
    <Loaded>
      <FallingText
        text="Every block on this bench is the installed component."
        highlightWords={['installed', 'component']}
        trigger="auto"
        gravity={26}
        bounciness={0.4}
        fontSize="1.35rem"
        className="py-8"
      />
    </Loaded>
  )
}

function RotatingTextDemo() {
  return (
    <div className="flex flex-wrap items-baseline gap-2 py-10 text-[26px] font-medium tracking-[-0.02em]">
      <span className="text-ink">Built for</span>
      <RotatingText texts={['motion', 'touch', 'details', 'speed']} rotationInterval={1800} className="text-accent" />
    </div>
  )
}

function ScrollVelocityDemo() {
  return (
    <Loaded>
      <div className="w-full overflow-hidden py-10">
        <ScrollVelocity
          texts={['Scroll it · ', 'Same speed, every width · ']}
          velocity={26}
          numCopies={3}
          fontSize={26}
          gap={8}
          className="text-ink"
        />
      </div>
    </Loaded>
  )
}

function FoldTextDemo() {
  return (
    <Loaded>
      <div className="grid min-h-40 place-items-center py-8">
        <FoldText text="Fold, crease, open" fontSize="2rem" trigger="mount" />
      </div>
    </Loaded>
  )
}

function FlexCarouselDemo() {
  return (
    <Loaded>
      <div className="relative h-[320px] w-full">
        <FlexCarousel
          items={SHOTS.slice(0, 4).map((src, i) => ({ src, title: `Shot ${i + 1}` }))}
          cardHeight={0.62}
          autoplay
        />
      </div>
    </Loaded>
  )
}

function MorphSliderDemo({ items, startIndex }: { items?: { image: string; caption?: string }[]; startIndex?: number }) {
  const slides = items?.length ? items : SHOTS.map((image, i) => ({ image, caption: `Frame ${i + 1}` }))
  return (
    <Loaded>
      <div className="relative h-[340px] w-full">
        <MorphSlider items={slides} startIndex={startIndex} autoplay showCaptions />
      </div>
    </Loaded>
  )
}

function MasonryDemo() {
  return (
    <Loaded>
      <Masonry
        items={SHOTS.slice(0, 4).map((img, i) => ({ id: i, img, width: 640, height: 420, title: `Shot ${i + 1}` }))}
        columns={2}
        gap={10}
        radius={10}
      />
    </Loaded>
  )
}

function ShapeWavesDemo() {
  return (
    <Loaded>
      <div className="relative h-[340px] w-full">
        <ShapeWaves text="WAVES" textSize={86} speed={0.6} />
      </div>
    </Loaded>
  )
}

function AeroShardsDemo() {
  return (
    <Loaded>
      <div className="relative h-56 w-full overflow-hidden rounded-[10px]">
        <AeroShards count={12} />
      </div>
    </Loaded>
  )
}

function MagnetLinesDemo() {
  return (
    <Loaded>
      <div className="grid place-items-center py-6">
        <MagnetLines rows={7} columns={7} containerSize="240px" lineHeight="28px" lineWidth="2px" />
      </div>
    </Loaded>
  )
}

function RubberSegmentDemo() {
  return (
    <div className="grid place-items-center py-10">
      <RubberSegment
        items={[
          { value: 'day', label: 'Day' },
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
        ]}
        defaultValue="week"
      />
    </div>
  )
}

function FolderFloatDemo() {
  return (
    <Loaded>
      <div className="grid place-items-center py-10">
        <FolderFloat items={['Inbox', 'Starred', 'Archive', 'Trash']} label="Folder" sublabel="4 items" trigger="click" />
      </div>
    </Loaded>
  )
}

function TearTicketDemo() {
  return (
    <Loaded>
      <div className="grid place-items-center py-8">
        <TearTicket width={280} height={170}>
          <div className="flex h-full flex-col justify-between p-5">
            <span className="text-[11px] uppercase tracking-[0.14em] text-ink-muted">Admit one</span>
            <span className="text-[22px] font-medium tracking-[-0.02em] text-ink">Motion Lab</span>
          </div>
        </TearTicket>
      </div>
    </Loaded>
  )
}

function BlockssoChatDemo({ Component, height }: { Component: Loose; height: number }) {
  return (
    <Loaded>
      <Screen height={height}>
        <Component />
      </Screen>
    </Loaded>
  )
}

export const OTHER_DEMOS: Record<string, ComponentType> = {
  /* React Bits */
  'reactbits-logoloop': LogoLoopDemo,
  'reactbits-pixelswap': PixelSwapDemo,
  'reactbits-countup': CountUpDemo,
  'reactbits-fallingtext': FallingTextDemo,
  'reactbits-rotatingtext': RotatingTextDemo,
  'reactbits-scrollvelocity': ScrollVelocityDemo,
  'reactbits-foldtext': FoldTextDemo,
  'reactbits-flexcarousel': FlexCarouselDemo,
  'reactbits-morphslider': MorphSliderDemo,
  'reactbits-masonry': MasonryDemo,
  'reactbits-shapewaves': ShapeWavesDemo,
  'reactbits-aeroshards': AeroShardsDemo,
  'reactbits-magnetlines': MagnetLinesDemo,
  'reactbits-rubbersegment': RubberSegmentDemo,
  'reactbits-folderfloat': FolderFloatDemo,
  'reactbits-tearticket': TearTicketDemo,

  /* blocks.so */
  'blocksso-ai-01': () => <BlockssoChatDemo Component={Ai01} height={520} />,
  'blocksso-ai-02': () => <BlockssoChatDemo Component={Ai02} height={520} />,
  'blocksso-ai-03': () => <BlockssoChatDemo Component={Ai03} height={520} />,
  'blocksso-ai-04': () => <BlockssoChatDemo Component={Ai04} height={520} />,
  'blocksso-chat-01': () => <BlockssoChatDemo Component={Chat01} height={520} />,
  'blocksso-chat-02': () => <BlockssoChatDemo Component={Chat02} height={520} />,
  'blocksso-chat-03': () => <BlockssoChatDemo Component={Chat03} height={520} />,
  'blocksso-command-menu-03': () => (
    <Loaded>
      <Screen height={360}>
        <CommandMenu03 />
      </Screen>
    </Loaded>
  ),
  'blocksso-sidebar-04': () => (
    <Loaded>
      <Screen height={520}>
        <MailPage />
      </Screen>
    </Loaded>
  ),
  'blocksso-table-03': () => (
    <Loaded>
      <Table03 />
    </Loaded>
  ),
  /* The table is wider than a phone: it scrolls sideways inside the card
     rather than being cut off down the Date column. */
  'blocksso-table-05': () => (
    <Loaded>
      <div className="relative h-[520px] w-full overflow-auto rounded-[10px] ring-1 ring-line">
        <Table05 />
      </div>
    </Loaded>
  ),
  /* The dashboard is a whole page with a header, two charts and a table: at a
     fixed height its header is compressed and the controls land on the chart.
     It scrolls inside the card instead. */
  'blocksso-dashboard-01': () => (
    <Loaded>
      <div className="relative h-[520px] w-full overflow-y-auto rounded-[10px] ring-1 ring-line">
        <DashboardPage />
      </div>
    </Loaded>
  ),

  /* Bencho */
  'bencho-folding-bill': () => (
    <div className="flex justify-center py-6">
      <FoldingBill />
    </div>
  ),
  'bencho-picker': () => (
    <div className="flex justify-center py-8">
      <Picker />
    </div>
  ),
}
