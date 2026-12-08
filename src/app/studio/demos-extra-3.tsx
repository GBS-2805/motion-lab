import { Home, Inbox, Layers, Settings } from 'lucide-react'
import type { ComponentType } from 'react'

import { AgentActivity, type AgentActivityItem } from '@/components/beui/components/agents/agent-activity'
import { AvatarGroup } from '@/vendor/beui/components/motion/avatar-group'
import { BloomMenu } from '@/components/beui/components/motion/bloom-menu'
import { BounceSidebar } from '@/vendor/beui/components/motion/bounce-sidebar'

/*
  Demos for the beUI motion and agent blocks that need their own content: a
  sidebar needs destinations, an avatar group needs people, an activity feed
  needs a run to show, and a toast stack needs messages. Nothing here rebuilds
  the component — each one renders the installed registry file.
*/

const NAV = [
  { id: 'home', label: 'Home', icon: <Home size={15} aria-hidden /> },
  { id: 'projects', label: 'Projects', icon: <Layers size={15} aria-hidden /> },
  { id: 'inbox', label: 'Inbox', icon: <Inbox size={15} aria-hidden /> },
  { id: 'settings', label: 'Settings', icon: <Settings size={15} aria-hidden /> },
]

function BounceSidebarDemo() {
  return (
    <div className="flex justify-center px-4 py-8">
      <div className="w-[230px] rounded-[12px] bg-card p-2 ring-1 ring-border">
        <BounceSidebar items={NAV} defaultValue="projects" />
      </div>
    </div>
  )
}

const MEMBERS = [
  { id: 'ada', name: 'Ada Lovelace' },
  { id: 'grace', name: 'Grace Hopper' },
  { id: 'alan', name: 'Alan Turing' },
  { id: 'katherine', name: 'Katherine Johnson' },
  { id: 'margaret', name: 'Margaret Hamilton' },
  { id: 'edsger', name: 'Edsger Dijkstra' },
]

function AvatarGroupDemo() {
  return (
    <div className="flex flex-col items-center gap-6 px-6 py-10">
      <AvatarGroup members={MEMBERS} max={4} />
      <p className="text-[12px] text-muted-foreground">
        6 people on this board; tap the count to see the rest.
      </p>
    </div>
  )
}

const ACTIVITY: AgentActivityItem[] = [
  {
    id: 'step-1',
    type: 'step',
    label: 'Read the motion tokens',
    status: 'complete',
    meta: '12 files',
  },
  {
    id: 'tool-1',
    type: 'tool',
    action: 'read',
    target: 'src/components/beui/lib/ease.ts',
    additions: 0,
    deletions: 0,
  },
  {
    id: 'search-1',
    type: 'search',
    query: 'hover-safe spring presets',
    results: [
      { id: 'r1', title: 'Easing & springs', domain: 'beui.dev', url: 'https://beui.dev/docs/ease' },
      { id: 'r2', title: 'SPRING_PRESS source', domain: 'github.com', url: 'https://github.com' },
    ],
    moreCount: 3,
  },
  {
    id: 'text-1',
    type: 'text',
    content: 'The indicator needs an underdamped spring, not a curve; arc it sideways so it reads as a hop.',
  },
  {
    id: 'step-2',
    type: 'step',
    label: 'Rebuild the sidebar demo',
    status: 'active',
  },
]

function AgentActivityDemo() {
  return (
    <div className="px-5 py-8">
      <AgentActivity items={ACTIVITY} status="working" duration={42} defaultOpen />
    </div>
  )
}

function BloomMenuDemo() {
  return (
    <div className="flex min-h-56 items-start justify-center px-6 py-10">
      <BloomMenu />
    </div>
  )
}

export const EXTRA_DEMOS_3: Record<string, ComponentType> = {
  'beui-bounce-sidebar': BounceSidebarDemo,
  'beui-avatar-group': AvatarGroupDemo,
  'beui-agent-activity': AgentActivityDemo,
  'beui-bloom-menu': BloomMenuDemo,
}
