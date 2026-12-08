import { useState, type ComponentType, type ReactNode } from 'react'
import { Archive, Edit3, Heart, Share2, Trash2 } from 'lucide-react'

import { ActionSwapBlurButton } from '../../vendor/beui/components/motion/action-swap-blur'
import { ActionSwapCascadeButton } from '../../vendor/beui/components/motion/action-swap-cascade'
import { ActionSwapRollButton } from '../../vendor/beui/components/motion/action-swap-roll'
import { ExpandableActionBar } from '../../vendor/beui/components/motion/expandable-action-bar'
import { BouncyAccordion } from '../../vendor/beui/components/motion/bouncy-accordion'
import { MorphingLightbox } from '../../vendor/beui/components/motion/morphing-lightbox'
import { Bookshelf } from '../../vendor/beui/components/motion/bookshelf'
import { AnimatedToastStack } from '../../vendor/beui/components/motion/animated-toast-stack'
import type { AnimatedToast } from '../../vendor/beui/components/motion/animated-toast-stack/types'
import { FlightSeatMap } from '../../vendor/beui/components/motion/flight-seat-map'
import { SwipeDeck } from '../../vendor/beui/components/motion/swipe-deck'
import type { SwipeDeckItem } from '../../vendor/beui/components/motion/swipe-deck'

/*
  The last few beUI blocks each need their own content before they can render:
  a list of states to swap between, an action set, folded rows, books on a
  shelf, passengers on a plane. These demos supply that content, so their
  catalogue cards show the installed component working.
*/

const SWAP_ITEMS = [
  { id: 'save', label: 'Save changes' },
  { id: 'saving', label: 'Saving…' },
  { id: 'saved', label: 'Saved' },
]

function SwapFrame({ children }: { children: ReactNode }) {
  return <div className="flex min-h-32 items-center justify-center px-6 py-10">{children}</div>
}

function ActionSwapBlurDemo() {
  return (
    <SwapFrame>
      <ActionSwapBlurButton items={SWAP_ITEMS} />
    </SwapFrame>
  )
}

function ActionSwapCascadeDemo() {
  return (
    <SwapFrame>
      <ActionSwapCascadeButton items={SWAP_ITEMS} />
    </SwapFrame>
  )
}

function ActionSwapRollDemo() {
  return (
    <SwapFrame>
      <ActionSwapRollButton items={SWAP_ITEMS} />
    </SwapFrame>
  )
}

function ExpandableActionBarDemo() {
  const [active, setActive] = useState('edit')
  return (
    <div className="flex min-h-40 items-center justify-center px-6 py-10">
      <ExpandableActionBar
        items={[
          { id: 'edit', label: 'Edit', icon: <Edit3 /> },
          { id: 'share', label: 'Share', icon: <Share2 />, badge: '2' },
          { id: 'delete', label: 'Delete', icon: <Trash2 /> },
        ]}
        activeId={active}
        onAction={(item) => setActive(item.id)}
      />
    </div>
  )
}

function BouncyAccordionDemo() {
  return (
    <div className="w-full px-2 py-3" style={{ minHeight: 320 }}>
      <BouncyAccordion
        items={[
          {
            id: 'motion',
            title: 'Motion',
            description: 'Spring-loaded rows that move as one group.',
          },
          {
            id: 'layout',
            title: 'Layout',
            description: 'Rows stay in one column.',
          },
          {
            id: 'a11y',
            title: 'Keyboard & reduced motion',
            description: 'Every trigger is a button. Arrow keys move between rows, and reduced motion swaps the spring for a fade.',
          },
        ]}
      />
    </div>
  )
}

const GALLERY = [
  { id: 'g1', src: '/images/lab/10589433.webp', alt: 'Easing study', width: 800, height: 600 },
  { id: 'g2', src: '/images/lab/11812293.webp', alt: 'Choreography clip', width: 800, height: 600 },
  { id: 'g3', src: '/images/lab/12526783.webp', alt: 'Direct manipulation', width: 800, height: 600 },
  { id: 'g4', src: '/images/lab/13955043.webp', alt: 'Transition frame', width: 800, height: 600 },
]

function MorphingLightboxDemo() {
  return (
    <div className="px-3 py-4">
      <MorphingLightbox images={GALLERY} label="Motion studies" />
    </div>
  )
}

function BookshelfDemo() {
  return (
    <div className="flex min-h-56 items-end justify-center overflow-hidden px-3 pb-6 pt-4">
      <Bookshelf
        height={168}
        gap={6}
        defaultValue="b2"
        books={[
          { id: 'b1', title: 'The Elements of Typography', author: 'Bring', color: '#1f3b57', thickness: 26 },
          { id: 'b2', title: 'Designing Motion', author: 'Lumen', color: '#b4482f', thickness: 34 },
          { id: 'b3', title: 'Grid Systems', author: 'Müller', color: '#e2d3b3', thickness: 22 },
          { id: 'b4', title: 'Interaction of Colour', author: 'Albers', color: '#2e5f3b', thickness: 30 },
          { id: 'b5', title: 'Thoughts on Design', author: 'Rand', color: '#d8a531', thickness: 20 },
        ]}
      />
    </div>
  )
}

const TOASTS: AnimatedToast[] = [
  {
    id: 't1',
    title: 'Deploy finished',
    description: 'main · 2m 14s · 148 blocks checked',
    status: 'success',
    duration: 0,
  },
  {
    id: 't2',
    title: 'Review requested',
    description: 'Design system · 3 files',
    status: 'info',
    duration: 0,
  },
]

function AnimatedToastStackDemo() {
  const [toasts, setToasts] = useState(TOASTS)
  return (
    <div className="flex min-h-56 w-full max-w-full items-center justify-center overflow-hidden px-3 py-6 [&_*]:max-w-full">
      <AnimatedToastStack
        toasts={toasts}
        placement="static"
        portal={false}
        onDismiss={(id) => setToasts((current) => current.filter((toast) => toast.id !== id))}
      />
    </div>
  )
}

function FlightSeatMapDemo() {
  return (
    <div className="px-2 py-4">
      <FlightSeatMap
        layout={{
          columns: ['A', 'B', 'C', '', 'D', 'E', 'F'],
          sections: [
            { from: 8, to: 12 },
            { from: 14, to: 17, type: 'extra-legroom', price: 32 },
            { from: 18, to: 20, type: 'premium', price: 74 },
          ],
          exitRows: [13],
          skipRows: [13],
        }}
        passengers={[
          { id: 'p1', name: 'Ada' },
          { id: 'p2', name: 'Grace' },
        ]}
        taken={['8A', '9C', '10D', '15F', '18B']}
        currency="EUR"
      />
    </div>
  )
}

const CARDS: SwipeDeckItem[] = [
  { id: 'c1', label: 'Lumen' },
  { id: 'c2', label: 'Inspo' },
  { id: 'c3', label: 'Motion Lab' },
]

function SwipeDeckDemo() {
  return (
    <div className="flex min-h-64 items-center justify-center px-4 py-6">
      <div className="w-full max-w-[260px]">
        <SwipeDeck
          items={CARDS}
          aria-label="Project deck"
          renderCard={(item) => (
            <div className="flex h-full w-full flex-col justify-end gap-1 bg-gradient-to-br from-[#1f3b57] to-[#0d1b2a] p-4 text-white">
              <span className="text-[11px] uppercase tracking-[0.14em] text-white/60">Project</span>
              <span className="text-[18px] font-medium">{item.label}</span>
            </div>
          )}
          leftIcon={<Archive className="size-4" />}
          rightIcon={<Heart className="size-4" />}
        />
      </div>
    </div>
  )
}

export const EXTRA_DEMOS_6: Record<string, ComponentType> = {
  'beui-action-swap-blur': ActionSwapBlurDemo,
  'beui-action-swap-cascade': ActionSwapCascadeDemo,
  'beui-action-swap-roll': ActionSwapRollDemo,
  'beui-expandable-action-bar': ExpandableActionBarDemo,
  'beui-bouncy-accordion': BouncyAccordionDemo,
  'beui-morphing-lightbox': MorphingLightboxDemo,
  'beui-bookshelf': BookshelfDemo,
  'beui-animated-toast-stack': AnimatedToastStackDemo,
  'beui-flight-seat-map': FlightSeatMapDemo,
  'beui-swipe-deck': SwipeDeckDemo,
}
