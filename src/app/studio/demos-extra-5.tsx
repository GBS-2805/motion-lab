import type { ComponentType } from 'react'

import { CodeBlock } from '../../components/beui/components/agents/code-block'
import { FileDiff } from '../../components/beui/components/agents/file-diff'
import { FeedbackWidget } from '../../components/beui/components/motion/feedback-widget'
import { MorphingSearchChips } from '../../components/beui/components/motion/morphing-search-chips'
import { ShaderBackground } from '../../components/beui/components/motion/shader-background'
import { KnockoutBracket } from '../../vendor/beui/components/motion/knockout-bracket'
import { KnockoutWheel } from '../../vendor/beui/components/motion/knockout-wheel'
import type { Round } from '../../vendor/beui/components/motion/knockout-bracket'

/*
  Demos for the beUI blocks that only render with their own content: a code
  sample, a diff, shader props, a feedback handler, a cabin and a draw. Each
  one feeds the installed component real material, so the catalogue card shows
  the block working.
*/

const SPRING_CODE = `const y = useSpring(0)

const up = () => y.set(-4)`

function CodeDemo() {
  return (
    <div className="w-full max-w-full p-1">
      <CodeBlock
        code={SPRING_CODE}
        language="typescript"
        filename="use-lift.ts"
        highlightLines={[3]}
        maxHeight={240}
      />
    </div>
  )
}

function DiffDemo() {
  return (
    <div className="w-full max-w-full p-1">
      <FileDiff
        file="src/lib/scroll-lock.ts"
        language="typescript"
        status="complete"
        defaultOpen
        maxHeight={220}
        lines={[
          { id: 'a', type: 'context', oldLine: 12, newLine: 12, content: 'function lock() {' },
          { id: 'b', type: 'removed', oldLine: 13, content: '  body.locked = true' },
          { id: 'c', type: 'removed', oldLine: 14, content: '  body.locked = true' },
          { id: 'd', type: 'added', newLine: 13, content: '  const y = scrollY' },
          { id: 'e', type: 'added', newLine: 14, content: '  body.locked = true' },
          { id: 'f', type: 'added', newLine: 15, content: '  document.body.style.top = `-${held}px`' },
          { id: 'g', type: 'context', oldLine: 15, newLine: 16, content: '}' },
        ]}
      />
    </div>
  )
}

function ShaderDemo() {
  return (
    <div className="h-56 w-full overflow-hidden rounded-xl">
      <ShaderBackground
        variant="mesh-gradient"
        colors={['#1e1b4b', '#4338ca', '#a78bfa', '#f0abfc']}
        speed={0.6}
      />
    </div>
  )
}

function FeedbackDemo() {
  return (
    /* The panel is bottom-right of this box and 86vw wide, so the box needs
       to be that wide plus the 16px inset for the panel to land on screen. */
    <div className="relative h-64 w-[calc(100%+16px)] overflow-hidden rounded-xl bg-muted/40">
      <p className="absolute left-4 top-4 text-[13px] font-medium text-foreground">
        A feedback button that opens into a form
      </p>
      <FeedbackWidget
        onSubmit={async ({ message }) => {
          await new Promise((resolve) => setTimeout(resolve, 600))
          void message
        }}
      />
    </div>
  )
}

function MorphingChipsDemo() {
  return (
    <div className="w-full max-w-full p-1">
      <MorphingSearchChips
        defaultRecents={['Motion tokens', 'Spring easing', 'Radix popover']}
        suggestions={['Button', 'Tabs', 'Timeline', 'Command palette']}
        side="bottom"
      />
    </div>
  )
}

/* Two rounds, so the tree and the wheel fit a phone card. */
const FINAL_TWO: Round[] = [
  {
    name: 'Semi-finals',
    matches: [
      { id: 'sf1', date: 'Wed 8 Jul', home: { team: { name: 'Spain' }, score: 2 }, away: { team: { name: 'France' }, score: 0 }, winner: 'home', status: 'finished' },
      { id: 'sf2', date: 'Thu 9 Jul', home: { team: { name: 'Argentina' }, score: 1, penalties: 4 }, away: { team: { name: 'Netherlands' }, score: 1, penalties: 2 }, winner: 'home', status: 'finished' },
    ],
  },
  {
    name: 'Final',
    matches: [
      { id: 'f1', date: 'Sun 12 Jul', home: { team: { name: 'Spain' }, score: null }, away: { team: { name: 'Argentina' }, score: null }, status: 'upcoming' },
    ],
  },
]

function BracketDemo() {
  return (
    <div className="w-full overflow-hidden rounded-xl">
      <KnockoutBracket rounds={FINAL_TWO} initialRound={0} />
    </div>
  )
}

function WheelDemo() {
  return (
    <div className="h-[520px] w-full overflow-hidden rounded-xl">
      <KnockoutWheel rounds={FINAL_TWO} initialRound={0} />
    </div>
  )
}

export const EXTRA_DEMOS_5: Record<string, ComponentType> = {
  'beui-code-block': CodeDemo,
  'beui-file-diff': DiffDemo,
  'beui-shader-background': ShaderDemo,
  'beui-feedback-widget': FeedbackDemo,
  'beui-morphing-search-chips': MorphingChipsDemo,
  'beui-knockout-bracket': BracketDemo,
  'beui-knockout-wheel': WheelDemo,
}
