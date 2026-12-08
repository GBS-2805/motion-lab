import type { ComponentType } from 'react'
import { Copy, Pencil, Share2, Trash2 } from 'lucide-react'

import { CardDealer } from '../../vendor/beui/components/motion/card-dealer'
import { CardFolder } from '../../vendor/beui/components/motion/card-folder'
import { NotificationStack } from '../../vendor/beui/components/motion/notification-stack'
import { OverflowActions } from '../../vendor/beui/components/motion/overflow-actions'
import { PreviewRail } from '../../vendor/beui/components/motion/preview-rail'

/* Faces for the card table and the folder. Inline styles keep the demo's own
   artwork out of the app's token set. */
const FACES = [
  { id: 'c1', zone: 'deck' as const, label: 'Ace of springs', from: '#4f46e5', to: '#0ea5e9' },
  { id: 'c2', zone: 'deck' as const, label: 'Two of easing', from: '#0ea5e9', to: '#22c55e' },
  { id: 'c3', zone: 'deck' as const, label: 'Three of drag', from: '#f97316', to: '#f43f5e' },
  { id: 'c4', zone: 'hand' as const, label: 'Four of vectors', from: '#8b5cf6', to: '#ec4899' },
  { id: 'c5', zone: 'hand' as const, label: 'Five of layout', from: '#14b8a6', to: '#0ea5e9' },
  { id: 'c6', zone: 'pile' as const, label: 'Six of masks', from: '#f59e0b', to: '#ef4444' },
]

function Face({ label, from, to }: { label: string; from: string; to: string }) {
  return (
    <div
      className="grid h-full w-full place-items-center rounded-[10px] p-2 text-center text-[10px] font-medium leading-tight text-white"
      style={{ background: `linear-gradient(140deg, ${from}, ${to})` }}
    >
      {label}
    </div>
  )
}

function CardDealerDemo() {
  return (
    <div className="w-full px-2 py-4">
      <CardDealer
        cards={FACES}
        cardWidth={68}
        cardHeight={96}
        spread={38}
        angle={6}
        renderFace={(card) => <Face label={card.label} from={card.from} to={card.to} />}
        renderBack={() => (
          <div className="h-full w-full rounded-[10px] bg-[#111827] bg-[radial-gradient(circle_at_30%_30%,#374151,#111827)]" />
        )}
      />
    </div>
  )
}

function CardFolderDemo() {
  return (
    <div className="w-full max-w-[320px] px-2 py-3">
      <CardFolder
        title="Studio card"
        cardNumber="4242424242424242"
        expiry="08/29"
        cvv="123"
        card={
          <div
            className="flex h-full w-full flex-col justify-between rounded-[12px] p-3 text-white"
            style={{ background: 'linear-gradient(135deg, #111827, #4f46e5)' }}
          >
            <span className="text-[11px] tracking-[0.14em] opacity-80">MOTION LAB</span>
            <span className="text-[12px] tabular-nums tracking-[0.08em]">•••• 4242</span>
          </div>
        }
      />
    </div>
  )
}

const NOTES = [
  {
    id: 'n1',
    title: 'Build finished',
    description: 'Motion Lab · 1.2 MB in 2.4 s',
    trailing: <span className="text-[10px] text-muted-foreground">now</span>,
  },
  {
    id: 'n2',
    title: 'Aria commented on Button',
    description: '“Press feels a touch heavy at 343px.”',
    trailing: <span className="text-[10px] text-muted-foreground">4m</span>,
  },
  {
    id: 'n3',
    title: 'Two checks need review',
    description: 'Catalogue · dark · 390px',
    trailing: <span className="text-[10px] text-muted-foreground">20m</span>,
  },
]

function NotificationStackDemo() {
  return (
    <div className="w-full max-w-[320px] px-2 py-4">
      <NotificationStack items={NOTES} />
    </div>
  )
}

const RAIL = [
  { id: 'r1', label: 'Hero', description: 'The first frame and its entrance.' },
  { id: 'r2', label: 'Features', description: 'Three cards that rise on scroll.' },
  { id: 'r3', label: 'Proof', description: 'Logos, numbers and a quiet quote.' },
  { id: 'r4', label: 'Pricing', description: 'Two plans with a shared spring.' },
  { id: 'r5', label: 'Footer', description: 'Links, a wordmark and a small form.' },
]

function PreviewRailDemo() {
  return (
    <div className="w-full px-3 py-4">
      <PreviewRail items={RAIL} defaultActiveId="r2" highlightActive orientation="vertical" />
    </div>
  )
}

const PRIMARY = [
  { id: 'edit', label: 'Edit', icon: <Pencil size={14} aria-hidden /> },
  { id: 'share', label: 'Share', icon: <Share2 size={14} aria-hidden /> },
]

const OVERFLOW = [
  { id: 'duplicate', label: 'Duplicate', icon: <Copy size={14} aria-hidden /> },
  { id: 'delete', label: 'Delete', icon: <Trash2 size={14} aria-hidden /> },
]

function OverflowActionsDemo() {
  return (
    <div className="w-full max-w-full overflow-x-auto px-2 py-6">
      <OverflowActions primaryActions={PRIMARY} overflowActions={OVERFLOW} />
    </div>
  )
}

export const EXTRA_DEMOS_2: Record<string, ComponentType> = {
  'beui-card-dealer': CardDealerDemo,
  'beui-card-folder': CardFolderDemo,
  'beui-notification-stack': NotificationStackDemo,
  'beui-preview-rail': PreviewRailDemo,
  'beui-overflow-actions': OverflowActionsDemo,
}
