import type { ComponentType } from 'react'
import { Archive, Star, Trash2 } from 'lucide-react'

import { SwipeableList, type SwipeableListItem } from '../../vendor/beui/components/motion/swipeable-list'
import { InfiniteMasonry } from '../../vendor/beui/components/motion/infinite-masonry'
import { WheelPicker } from '../../vendor/beui/components/motion/wheel-picker'
import { ArcPicker } from '../../vendor/beui/components/motion/arc-picker'

/*
  Live demos for the beUI blocks whose registry file needs its own data before
  it can render. Each one shows the installed component doing its real job at
  phone width, not a placeholder.
*/

function SwipeableListDemo() {
  const items: SwipeableListItem[] = [
    {
      id: 'inbox-1',
      title: 'Mira Okafor',
      description: 'Sent the revised motion spec for the settings sheet.',
      meta: '09:42',
      leading: (
        <span className="grid size-9 place-items-center rounded-full bg-surface-2 text-[11px] font-medium text-ink">
          MO
        </span>
      ),
      rightActions: [
        { id: 'archive', label: 'Archive', icon: <Archive size={16} aria-hidden /> },
        { id: 'delete', label: 'Delete', icon: <Trash2 size={16} aria-hidden />, tone: 'danger' },
      ],
      leftActions: [{ id: 'star', label: 'Star', icon: <Star size={16} aria-hidden />, tone: 'warning' }],
    },
    {
      id: 'inbox-2',
      title: 'Build finished',
      description: 'motion-lab · 42s · 3 bundles',
      meta: '09:15',
      leading: (
        <span className="grid size-9 place-items-center rounded-full bg-surface-2 text-[11px] font-medium text-ink">
          CI
        </span>
      ),
      rightActions: [
        { id: 'archive', label: 'Archive', icon: <Archive size={16} aria-hidden /> },
        { id: 'delete', label: 'Delete', icon: <Trash2 size={16} aria-hidden />, tone: 'danger' },
      ],
    },
    {
      id: 'inbox-3',
      title: 'Priya Raman',
      description: 'Can we compare the two easing curves side by side?',
      meta: 'Yesterday',
      leading: (
        <span className="grid size-9 place-items-center rounded-full bg-surface-2 text-[11px] font-medium text-ink">
          PR
        </span>
      ),
      rightActions: [{ id: 'archive', label: 'Archive', icon: <Archive size={16} aria-hidden /> }],
      leftActions: [{ id: 'star', label: 'Star', icon: <Star size={16} aria-hidden />, tone: 'warning' }],
    },
  ]

  return (
    <div className="mx-auto w-full max-w-[420px] p-3">
      <p className="mb-2 text-[11px] uppercase tracking-[0.12em] text-ink-muted">Swipe a row</p>
      <SwipeableList items={items} onAction={() => {}} />
    </div>
  )
}

type Shot = { id: string; title: string; meta: string; tone: string; tall: boolean }

const SHOTS: Shot[] = [
  { id: 's1', title: 'Spring press', meta: 'Buttons · 04', tone: 'from-amber-200 to-orange-300', tall: true },
  { id: 's2', title: 'Shared layout', meta: 'Tabs · 12', tone: 'from-sky-200 to-blue-300', tall: false },
  { id: 's3', title: 'Coverflow', meta: 'Timeline · 07', tone: 'from-rose-200 to-pink-300', tall: false },
  { id: 's4', title: 'Spotlight', meta: '404 · 21', tone: 'from-emerald-200 to-teal-300', tall: true },
  { id: 's5', title: 'Magnetic digits', meta: '404 · 09', tone: 'from-violet-200 to-purple-300', tall: false },
  { id: 's6', title: 'Wheel detent', meta: 'Picker · 16', tone: 'from-lime-200 to-green-300', tall: true },
  { id: 's7', title: 'Command list', meta: 'Palette · 03', tone: 'from-orange-200 to-red-300', tall: false },
  { id: 's8', title: 'Toast stack', meta: 'Feedback · 11', tone: 'from-cyan-200 to-sky-300', tall: false },
]

function InfiniteMasonryDemo() {
  return (
    <div className="mx-auto w-full max-w-[640px] p-3">
      <InfiniteMasonry<Shot>
        items={SHOTS}
        getItemKey={(item) => item.id}
        hasMore={false}
        estimateSize={(item) => (item.tall ? 220 : 150)}
        minColumnWidth={140}
        maxColumns={3}
        renderItem={(item) => (
          <div className="overflow-hidden rounded-[10px] bg-surface ring-1 ring-line">
            <div className={`bg-gradient-to-br ${item.tone} ${item.tall ? 'h-32' : 'h-20'}`} />
            <div className="p-2.5">
              <p className="text-[12px] font-medium text-ink">{item.title}</p>
              <p className="mt-0.5 text-[10.5px] text-ink-muted">{item.meta}</p>
            </div>
          </div>
        )}
        onLoadMore={() => {}}
        endState={<p className="p-4 text-center text-[11.5px] text-ink-muted">That is the whole feed.</p>}
        className="h-[380px]"
      />
    </div>
  )
}

const TIMES = Array.from({ length: 24 }, (_, hour) => {
  const h = String(hour).padStart(2, '0')
  return [`${h}:00`, `${h}:30`]
}).flat()

function WheelPickerDemo() {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-6">
      <p className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">Departure</p>
      <WheelPicker options={TIMES} defaultValue="09:30" visibleCount={5} aria-label="Departure time" className="w-40" />
      <p className="text-[11.5px] text-ink-muted">Flick to the minute you want.</p>
    </div>
  )
}

const SIZES = [
  { value: 'xs', label: 'XS' },
  { value: 's', label: 'S' },
  { value: 'm', label: 'M' },
  { value: 'l', label: 'L' },
  { value: 'xl', label: 'XL' },
  { value: 'xxl', label: 'XXL' },
]

function ArcPickerDemo() {
  return (
    <div className="flex items-center justify-center gap-2 px-2 py-6">
      <ArcPicker options={SIZES} defaultValue="m" side="right" radius={210} itemHeight={44} visibleCount={5} aria-label="Size" />
      <p className="w-24 text-[12px] leading-[1.45] text-ink-muted">Pick the size the arc turns through.</p>
    </div>
  )
}

export const PICKER_DEMOS: Record<string, ComponentType> = {
  'beui-swipeable-list': SwipeableListDemo,
  'beui-infinite-masonry': InfiniteMasonryDemo,
  'beui-wheel-picker': WheelPickerDemo,
  'beui-arc-picker': ArcPickerDemo,
}
