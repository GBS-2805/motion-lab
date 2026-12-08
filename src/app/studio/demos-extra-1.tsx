import { useEffect, useState, type ComponentType } from 'react'
import { Compass, House, Settings } from 'lucide-react'

import { ChromaticTextReveal } from '../../vendor/beui/components/motion/chromatic-text-reveal'
import { ExpandableTabs } from '../../vendor/beui/components/motion/expandable-tabs'
import { MorphingTabs } from '../../vendor/beui/components/motion/morphing-tabs'
import { TextMorph } from '../../vendor/beui/components/motion/text-morph'
import { TextReveal } from '../../vendor/beui/components/motion/text-reveal'
import { TextScramble } from '../../components/beui/components/motion/text-scramble'

/*
  Live demos for the beUI text and tab blocks. Each shows the real component
  with real copy, and the ones that animate on a change (morph, scramble) drive
  that change on a timer so the effect is visible in the catalogue.
*/

const CHANGE_MS = 2600

function useRotating<T>(values: T[]): T {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (values.length < 2) return
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % values.length), CHANGE_MS)
    return () => window.clearInterval(timer)
  }, [values.length])
  return values[index] ?? values[0]!
}

function ChromaticRevealDemo() {
  return (
    <div className="flex min-h-28 w-full items-center px-2 py-6">
      <ChromaticTextReveal
        prefix="Built for"
        words={['interfaces', 'motion', 'detail']}
        startOnView={false}
        loop
        className="text-[26px] font-medium tracking-[-0.02em]"
      />
    </div>
  )
}

function TextRevealDemo() {
  return (
    <div className="flex min-h-28 w-full items-center px-2 py-6">
      <TextReveal
        text="Motion that explains itself."
        split="word"
        stagger={0.08}
        className="text-[26px] font-medium leading-[1.15] tracking-[-0.02em]"
      />
    </div>
  )
}

function TextScrambleDemo() {
  const text = useRotating(['Resolving the copy', 'One glyph at a time', 'Then it settles'])
  return (
    <div className="flex min-h-28 w-full items-center justify-center px-2 py-6">
      <TextScramble text={text} className="text-[24px] font-medium tracking-[-0.01em]" />
    </div>
  )
}

function TextMorphDemo() {
  const word = useRotating(['Design', 'Motion', 'Detail'])
  return (
    <div className="flex min-h-28 w-full items-center justify-center px-2 py-6">
      <TextMorph className="text-[30px] font-medium tracking-[-0.03em]">{word}</TextMorph>
    </div>
  )
}

function MorphingTabsDemo() {
  return (
    <div className="w-full px-1 py-4">
      <MorphingTabs
        defaultValue="home"
        items={[
          { id: 'home', label: 'Home', content: <p className="p-3 text-[13px] text-ink-muted">Everything you kept, newest first.</p> },
          { id: 'explore', label: 'Explore', content: <p className="p-3 text-[13px] text-ink-muted">Four registries, one catalogue.</p> },
          { id: 'settings', label: 'Settings', content: <p className="p-3 text-[13px] text-ink-muted">Theme, motion and type.</p> },
        ]}
      />
    </div>
  )
}

function ExpandableTabsDemo() {
  return (
    <div className="flex w-full justify-center px-1 py-6">
      <ExpandableTabs
        defaultValue="home"
        items={[
          {
            id: 'home',
            label: 'Home',
            icon: <House size={16} />,
            content: <p className="px-3 py-2 text-[13px] text-ink-muted">The channel you came for.</p>,
          },
          {
            id: 'explore',
            label: 'Explore',
            icon: <Compass size={16} />,
            content: <p className="px-3 py-2 text-[13px] text-ink-muted">Browse every installed block.</p>,
          },
          {
            id: 'settings',
            label: 'Settings',
            icon: <Settings size={16} />,
            content: <p className="px-3 py-2 text-[13px] text-ink-muted">Light or dark, sound on or off.</p>,
          },
        ]}
      />
    </div>
  )
}

export const EXTRA_DEMOS_1: Record<string, ComponentType> = {
  'beui-chromatic-text-reveal': ChromaticRevealDemo,
  'beui-text-reveal': TextRevealDemo,
  'beui-text-scramble': TextScrambleDemo,
  'beui-text-morph': TextMorphDemo,
  'beui-morphing-tabs': MorphingTabsDemo,
  'beui-expandable-tabs': ExpandableTabsDemo,
}
