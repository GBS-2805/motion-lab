import { useRef, type ComponentType } from 'react'

import { Citations } from '../../vendor/beui/components/agents/citations'
import { ContextMeter } from '../../vendor/beui/components/agents/context-meter'
import { confetti } from '../../vendor/beui/components/motion/confetti'
import { PollVote } from '../../vendor/beui/components/motion/poll-vote'
import { PredictionMarketCard } from '../../vendor/beui/components/motion/prediction-market-card'
import { WalletCard } from '../../vendor/beui/components/motion/wallet-card'

/*
  Live demos for six beUI blocks that need a caller's own data or trigger:
  confetti (a function, not an element), citations, the context meter, a poll,
  a prediction market listing and the wallet card. Each renders the installed
  component with sample content inside a phone-width card.
*/

function ConfettiDemo() {
  const button = useRef<HTMLButtonElement>(null)
  return (
    <div className="flex w-full flex-col items-center gap-3 px-4 py-8">
      <p className="text-[13px] text-ink-muted">Confetti bursts from the button that fired it.</p>
      <button
        ref={button}
        type="button"
        onClick={() => confetti({ origin: button.current ?? undefined, count: 70, power: 1.1 })}
        className="min-h-11 rounded-full bg-primary px-5 text-[13px] font-medium text-primary-foreground"
      >
        Ship it
      </button>
    </div>
  )
}

const SOURCES = [
  { id: 'mdn', title: 'MDN Web Docs', domain: 'developer.mozilla.org', url: 'https://developer.mozilla.org' },
  { id: 'react', title: 'React reference', domain: 'react.dev', url: 'https://react.dev' },
  { id: 'motion', title: 'Motion docs', domain: 'motion.dev', url: 'https://motion.dev' },
]

function CitationsDemo() {
  return (
    <div className="flex w-full flex-col gap-3 px-4 py-6">
      <p className="text-[13px] leading-[1.55] text-ink-2">
        The animate prop runs on mount and every time its values change, while transitions
        describe how the change happens.
      </p>
      <Citations citations={SOURCES} defaultOpen />
    </div>
  )
}

const CONTEXT_SEGMENTS = [
  { key: 'system', label: 'System prompt', tokens: 4200 },
  { key: 'files', label: 'Project files', tokens: 21400 },
  { key: 'messages', label: 'Messages', tokens: 38700 },
]

function ContextMeterDemo() {
  return (
    <div className="flex w-full flex-col items-start gap-3 px-4 py-8">
      <p className="text-[13px] text-ink-muted">How much of the window this chat has used, by segment.</p>
      <ContextMeter segments={CONTEXT_SEGMENTS} limit={128000} side="bottom" onCompact={() => {}} />
    </div>
  )
}

const POLL_OPTIONS = [
  { id: 'spring', label: 'Spring', votes: 182 },
  { id: 'ease', label: 'Ease curves', votes: 96 },
  { id: 'linear', label: 'Linear', votes: 24 },
]

function PollVoteDemo() {
  return (
    <div className="w-full px-4 py-6">
      <PollVote options={POLL_OPTIONS} />
    </div>
  )
}

const MARKET_OUTCOMES = [
  { id: 'yes', label: 'Yes', probability: 0.72 },
  { id: 'no', label: 'No', probability: 0.28 },
]

function PredictionMarketDemo() {
  return (
    <div className="w-full px-3 py-5">
      <PredictionMarketCard
        title="Will the next release ship before Friday?"
        category="Product"
        volume="$2.4M"
        volumeHistory={[12, 18, 15, 24, 22, 31, 28, 36, 41, 38, 44, 52]}
        outcomes={MARKET_OUTCOMES}
        live
        status="Closes in 3 days"
      />
    </div>
  )
}

const ACCOUNTS = [
  { id: 'main', name: 'Main wallet', address: '0x71C7656EC7ab88b098defB751B7401B5f6d8976F' },
  { id: 'savings', name: 'Savings', address: '0x8Ba1f109551bD432803012645Ac136ddd64DBA72' },
]

function WalletCardDemo() {
  return (
    <div className="w-full px-3 py-5">
      <WalletCard
        accounts={ACCOUNTS}
        balance={12480.32}
        defaultChange={2.4}
        hasNotifications
        onSend={() => {}}
        onDeposit={() => {}}
        onSwap={() => {}}
        onBuy={() => {}}
      />
    </div>
  )
}

export const EXTRA_DEMOS_4: Record<string, ComponentType> = {
  'beui-confetti': ConfettiDemo,
  'beui-citations': CitationsDemo,
  'beui-context-meter': ContextMeterDemo,
  'beui-poll-vote': PollVoteDemo,
  'beui-prediction-market-card': PredictionMarketDemo,
  'beui-wallet-card': WalletCardDemo,
}
