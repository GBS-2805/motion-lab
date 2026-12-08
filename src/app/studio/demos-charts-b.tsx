import type { ComponentType } from 'react'

import { BumpChart } from '@/vendor/beui/components/charts/bump-chart'
import { CandlestickChart, type Candle } from '@/vendor/beui/components/charts/candlestick-chart'
import { FunnelChart } from '@/vendor/beui/components/charts/funnel-chart'
import { SankeyChart } from '@/vendor/beui/components/charts/sankey-chart'
import { Treemap } from '@/vendor/beui/components/charts/treemap'

/*
  Demo props for the beUI chart blocks that need a caller's own data. Each one
  is the installed component with a realistic week of numbers, sized by the
  card it sits in, so the catalogue shows the chart itself.
*/

const PERIODS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/* Placement in a small product's daily leaderboard, 1 is the top spot. */
const BUMP_SERIES = [
  { id: 'search', name: 'Search', ranks: [2, 1, 1, 3, 2, 2, 1] },
  { id: 'editor', name: 'Editor', ranks: [1, 2, 3, 2, 1, 1, 2] },
  { id: 'insights', name: 'Insights', ranks: [3, 3, 2, 1, 3, 4, 3] },
  { id: 'exports', name: 'Exports', ranks: [4, 4, 4, 5, 4, 3, 4] },
]

function BumpDemo() {
  return (
    <div className="w-full px-1">
      <BumpChart
        series={BUMP_SERIES.slice(0, 2).map((series) => ({ ...series, ranks: series.ranks.slice(0, 4) }))}
        periods={PERIODS.slice(0, 4)}
        label="Feature ranking by day"
      />
    </div>
  )
}

/* One trading morning of five-minute candles around 248. */
const CANDLES: Candle[] = [
  { id: '09:30', label: '09:30', open: 244.2, high: 246.1, low: 243.4, close: 245.8, volume: 18400 },
  { id: '09:35', label: '09:35', open: 245.8, high: 247.2, low: 245.1, close: 246.4, volume: 15100 },
  { id: '09:40', label: '09:40', open: 246.4, high: 246.9, low: 244.6, close: 244.9, volume: 12800 },
  { id: '09:45', label: '09:45', open: 244.9, high: 245.4, low: 242.8, close: 243.1, volume: 16700 },
  { id: '09:50', label: '09:50', open: 243.1, high: 244.2, low: 242.5, close: 243.9, volume: 9800 },
  { id: '09:55', label: '09:55', open: 243.9, high: 245.6, low: 243.6, close: 245.2, volume: 11200 },
  { id: '10:00', label: '10:00', open: 245.2, high: 246.8, low: 244.8, close: 246.5, volume: 13900 },
  { id: '10:05', label: '10:05', open: 246.5, high: 247.9, low: 246.0, close: 247.6, volume: 15600 },
  { id: '10:10', label: '10:10', open: 247.6, high: 248.4, low: 246.9, close: 247.1, volume: 12100 },
  { id: '10:15', label: '10:15', open: 247.1, high: 247.5, low: 245.7, close: 246.0, volume: 10400 },
]

function CandlestickDemo() {
  return (
    <div className="w-full">
      <CandlestickChart candles={CANDLES} lastPrice={246} label="Price, five-minute candles" />
    </div>
  )
}

const FUNNEL = [
  { id: 'visits', label: 'Visits', value: 18400 },
  { id: 'pricing', label: 'Pricing', value: 9260 },
  { id: 'trial', label: 'Trial', value: 3140 },
  { id: 'activated', label: 'Activated', value: 1480 },
  { id: 'paid', label: 'Paid', value: 620 },
]

function FunnelDemo() {
  return (
    <div className="w-full px-1">
      <FunnelChart stages={FUNNEL} unit="visitors" label="Signup funnel" />
    </div>
  )
}

const SANKEY_NODES = [
  { id: 'home', label: 'Home' },
  { id: 'pricing', label: 'Pricing' },
  { id: 'docs', label: 'Docs' },
]

const SANKEY_LINKS = [
  { source: 'home', target: 'pricing', value: 4200 },
  { source: 'home', target: 'docs', value: 3100 },
]

function SankeyDemo() {
  return (
    <div className="w-full px-1">
      <SankeyChart nodes={SANKEY_NODES} links={SANKEY_LINKS} label="Where visits go" />
    </div>
  )
}

const TREEMAP = [
  {
    id: 'product',
    label: 'Product',
    children: [
      { id: 'editor', label: 'Editor', value: 42 },
      { id: 'insights', label: 'Insights', value: 26 },
      { id: 'exports', label: 'Exports', value: 14 },
    ],
  },
  {
    id: 'marketing',
    label: 'Marketing',
    children: [
      { id: 'site', label: 'Site', value: 18 },
      { id: 'campaigns', label: 'Campaigns', value: 11 },
    ],
  },
  {
    id: 'support',
    label: 'Support',
    children: [
      { id: 'docs', label: 'Docs', value: 9 },
      { id: 'helpdesk', label: 'Helpdesk', value: 6 },
    ],
  },
]

function TreemapDemo() {
  return (
    <div className="w-full px-1">
      <Treemap data={TREEMAP} label="Where the team spends its week" />
    </div>
  )
}

export const CHART_DEMOS_B: Record<string, ComponentType> = {
  'beui-bump-chart': BumpDemo,
  'beui-candlestick-chart': CandlestickDemo,
  'beui-funnel-chart': FunnelDemo,
  'beui-sankey-chart': SankeyDemo,
  'beui-treemap': TreemapDemo,
}
