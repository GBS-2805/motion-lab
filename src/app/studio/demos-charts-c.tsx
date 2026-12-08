import type { ComponentType } from 'react'

import { LiquidityHeatmap } from '../../vendor/beui/components/charts/liquidity-heatmap'
import { OrderBook } from '../../vendor/beui/components/charts/order-book'
import { PriceTargetFan } from '../../vendor/beui/components/charts/price-target-fan'
import { StatusBar } from '../../vendor/beui/components/charts/status-bar'
import { VolumeProfile } from '../../vendor/beui/components/charts/volume-profile'

/*
  Demo data for the beUI market-data charts. Each one is fed a small, real
  shaped snapshot so the catalogue shows the chart working at phone width
  instead of a placeholder.
*/

const PRICES = [64_140, 64_160, 64_180, 64_200]
const TIMES = ['09:30', '10:00', '10:30', '11:00']

const SNAPSHOTS = TIMES.map((label, column) => ({
  id: `2026-12-07T${label.replace(':', '')}`,
  label,
  price: 64_160 + Math.round(Math.sin(column / 2) * 14),
  levels: PRICES.map((price, row) => ({
    price,
    size: Math.round(420 + 280 * Math.abs(Math.sin(column * 0.7 + row * 1.3)) + row * 40),
  })),
}))

function LiquidityDemo() {
  return (
    <div className="w-full px-1">
      <LiquidityHeatmap snapshots={SNAPSHOTS} unit="contracts" className="text-[11px]" />
    </div>
  )
}

const BIDS = [
  [64_248.5, 2.4],
  [64_247, 3.1],
  [64_245.5, 1.7],
  [64_243, 4.9],
  [64_241.5, 2.2],
  [64_239, 5.6],
  [64_236.5, 3.4],
  [64_234, 6.1],
  [64_231.5, 4.2],
] as const
const ASKS = [
  [64_251, 1.9],
  [64_252.5, 2.7],
  [64_254, 3.8],
  [64_256.5, 2.1],
  [64_259, 4.6],
  [64_261.5, 3.2],
  [64_264, 5.1],
  [64_266.5, 2.9],
  [64_269, 6.3],
] as const

const toLevels = (rows: readonly (readonly [number, number])[]) =>
  rows.map(([price, size]) => ({ price, size }))

function OrderBookDemo() {
  return (
    <div className="w-full max-w-[420px] px-1">
      <OrderBook
        bids={toLevels(BIDS)}
        asks={toLevels(ASKS)}
        lastPrice={64_250}
        baseSymbol="BTC"
        quoteSymbol="USD"
        levels={7}
      />
    </div>
  )
}

const HISTORY = [
  { date: '2026-06-02', price: 148.2 },
  { date: '2026-06-16', price: 154.6 },
  { date: '2026-06-30', price: 151.1 },
  { date: '2026-07-14', price: 160.4 },
  { date: '2026-07-28', price: 166.9 },
  { date: '2026-08-11', price: 163.2 },
  { date: '2026-08-25', price: 171.5 },
  { date: '2026-09-08', price: 176.8 },
  { date: '2026-09-22', price: 172.4 },
  { date: '2026-10-06', price: 179.9 },
  { date: '2026-10-20', price: 183.1 },
  { date: '2026-11-03', price: 178.6 },
  { date: '2026-11-17', price: 181.4 },
  { date: '2026-12-01', price: 184.2 },
]

function PriceTargetDemo() {
  return (
    <div className="w-full px-1">
      <PriceTargetFan
        current={184.2}
        targets={[
          { key: 'High', price: 232, analysts: 9, color: '#059669' },
          { key: 'Mean', price: 205, analysts: 24, color: '#2563eb' },
          { key: 'Low', price: 158, analysts: 6, color: '#e11d48' },
        ]}
        dates={{ start: 'Jun', mid: 'Sep', horizon: 'Dec' }}
        history={HISTORY}
      />
    </div>
  )
}

const BINS = [
  [148, 152, 1_200],
  [152, 156, 2_600],
  [156, 160, 4_800],
  [160, 164, 7_400],
  [164, 168, 11_900],
  [168, 172, 15_600],
  [172, 176, 18_200],
  [176, 180, 13_400],
  [180, 184, 9_100],
  [184, 188, 5_300],
  [188, 192, 2_200],
].map(([priceLow, priceHigh, volume]) => ({
  id: `${priceLow}-${priceHigh}`,
  priceLow: priceLow as number,
  priceHigh: priceHigh as number,
  volume: volume as number,
}))

function VolumeProfileDemo() {
  return (
    <div className="w-full max-w-[420px] px-1">
      <VolumeProfile data={BINS} unit="shares" valueArea={0.7} />
    </div>
  )
}

const STATUS_DAYS = [
  'operational', 'operational', 'degraded', 'operational', 'operational',
  'operational', 'maintenance', 'operational', 'operational', 'outage',
  'degraded', 'operational', 'operational', 'operational', 'operational',
  'degraded', 'operational', 'operational', 'maintenance', 'operational',
  'operational', 'operational', 'outage', 'degraded', 'operational',
  'operational', 'operational', 'operational', 'degraded', 'operational',
]

const STATUS_NOTES: Record<string, string> = {
  degraded: 'Elevated response times on the API edge.',
  maintenance: 'Scheduled database migration.',
  outage: 'Ingest pipeline unavailable for 14 minutes.',
}

const STATUS_DATA = STATUS_DAYS.map((status, index) => ({
  id: `2026-11-${String(index + 1).padStart(2, '0')}`,
  label: `Nov ${index + 1}`,
  status,
  description: STATUS_NOTES[status],
}))

function StatusBarDemo() {
  return (
    <div className="w-full px-1">
      <StatusBar data={STATUS_DATA} label="Ingest status, last 30 days" />
    </div>
  )
}

export const DEMOS_C: Record<string, ComponentType> = {
  'beui-liquidity-heatmap': LiquidityDemo,
  'beui-order-book': OrderBookDemo,
  'beui-price-target-fan': PriceTargetDemo,
  'beui-volume-profile': VolumeProfileDemo,
  'beui-status-bar': StatusBarDemo,
}
