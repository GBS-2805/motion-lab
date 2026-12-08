import type { ComponentType } from 'react'

import { BarChart } from '../../vendor/beui/components/charts/bar-chart'
import { CompositionChart } from '../../vendor/beui/components/charts/composition-chart'
import { DonutChart } from '../../vendor/beui/components/charts/donut-chart'
import { LineChart } from '../../vendor/beui/components/charts/line-chart'
import { Sparkline } from '../../vendor/beui/components/charts/sparkline'

/*
  Live demos for the beUI chart blocks, so the catalogue shows the real chart
  with real numbers instead of a placeholder. The data is a small, fixed sample
  set: the point is the chart's own drawing, motion and legend.
*/

const BLUE = '#2f6df6'
const GREEN = '#0f9d58'
const AMBER = '#d98324'
const VIOLET = '#7c5cff'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const SIGNUPS = {
  id: 'signups',
  name: 'Signups',
  color: BLUE,
  values: [42, 58, 51, 74, 66, 88, 79],
}

const ACTIVATIONS = {
  id: 'activations',
  name: 'Activated',
  color: GREEN,
  values: [26, 33, 30, 48, 41, 57, 52],
}

const TRAFFIC = [
  {
    id: 'desktop',
    name: 'Desktop',
    color: BLUE,
    values: [1840, 2010, 1760, 2230, 2470, 2390, 2610],
  },
  {
    id: 'mobile',
    name: 'Mobile',
    color: VIOLET,
    values: [960, 1040, 1180, 1120, 1290, 1410, 1530],
  },
]

const PLAN_SEGMENTS = [
  { id: 'starter', name: 'Starter', color: BLUE, value: 1240 },
  { id: 'team', name: 'Team', color: GREEN, value: 860 },
  { id: 'business', name: 'Business', color: AMBER, value: 410 },
  { id: 'enterprise', name: 'Enterprise', color: VIOLET, value: 120 },
]

const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4']

const PLATFORM_SHARE = [
  {
    id: 'web',
    name: 'Web',
    color: BLUE,
    values: [52, 49, 46, 44],
  },
  {
    id: 'ios',
    name: 'iOS',
    color: GREEN,
    values: [31, 33, 34, 35],
  },
  {
    id: 'android',
    name: 'Android',
    color: AMBER,
    values: [17, 18, 20, 21],
  },
]

const REVENUE = [18, 24, 21, 29, 27, 34, 31, 38, 42, 39, 47, 52, 49, 58]

function Frame({ children }: { children: React.ReactNode }) {
  return <div className="w-full px-3 py-3 text-[var(--foreground)]">{children}</div>
}

function BarDemo() {
  return (
    <Frame>
      <BarChart
        series={[SIGNUPS, ACTIVATIONS]}
        categories={DAYS}
        className="h-72 w-full"
        label="Signups and activations this week"
      />
    </Frame>
  )
}

function LineDemo() {
  return (
    <Frame>
      <LineChart
        variant="area"
        series={TRAFFIC}
        categories={DAYS}
        className="h-72 w-full"
        label="Visits this week"
      />
    </Frame>
  )
}

function DonutDemo() {
  return (
    <Frame>
      <DonutChart
        segments={PLAN_SEGMENTS}
        label="Accounts by plan"
        formatValue={(value) => `${value.toLocaleString('en-US')} accounts`}
      />
    </Frame>
  )
}

function SparklineDemo() {
  return (
    <Frame>
      <div className="w-full rounded-[10px] bg-[var(--card)] p-4 ring-1 ring-[var(--line,var(--border))]">
        <p className="text-[12px] font-medium text-[var(--muted-foreground)]">Revenue, last 14 days</p>
        <Sparkline
          data={REVENUE}
          labels={REVENUE.map((_, index) => `Day ${index + 1}`)}
          label="Revenue, last 14 days"
          variant="area"
          height={64}
          color={BLUE}
          showDelta
          interactive
          className="w-full"
        />
      </div>
    </Frame>
  )
}

function CompositionDemo() {
  return (
    <Frame>
      <CompositionChart
        series={PLATFORM_SHARE}
        periods={QUARTERS}
        view="bar"
        className="w-full"
        label="Traffic share by platform"
        formatValue={(value) => `${value}%`}
      />
    </Frame>
  )
}

export const CHART_DEMOS_A: Record<string, ComponentType> = {
  'beui-bar-chart': BarDemo,
  'beui-line-chart': LineDemo,
  'beui-donut-chart': DonutDemo,
  'beui-sparkline': SparklineDemo,
  'beui-composition-chart': CompositionDemo,
}
