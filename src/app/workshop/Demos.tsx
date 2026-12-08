import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from 'react'

import type { DemoKind, Pick, Workshop } from '../../lab'
import { cx } from '../../lib/cx'

/*
  The workshops are interactive: one demo per kept post, chosen to teach that
  post's own move. Every demo is driven by one clock in milliseconds, so a
  workshop can always be played, slowed, frame-stepped and scrubbed, and where
  the post is about the hand, the hand writes that clock.

  The demo is a reconstruction of the mechanism built from the post's own frame.
  The numbers on screen are either read off the block (source size, the
  four-second cut) or measured off this render as it runs; none of them are
  guesses about the original.
*/

export type DemoProps = {
  pick: Pick
  workshop: Workshop
  /** The demo clock in milliseconds, 0 to duration. */
  t: number
  duration: number
  /** Show the measured layer: what is read off the block and off this render. */
  measures: boolean
  /** The hand writes the timeline; this pauses the clock and moves it. */
  setTime: (ms: number) => void
  /** Play it again from zero, and keep playing. */
  restart: () => void
}

/*
  Auto-saved progress: every control remembers itself per workshop, so a
  workshop reopens where it was left. A private-mode browser keeps working,
  it just cannot save.
*/
function readSaved(id: number): Record<string, unknown> {
  try {
    const raw = localStorage.getItem(`lab:demo:${id}`)
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

function writeSaved(id: number, key: string, value: unknown) {
  try {
    localStorage.setItem(`lab:demo:${id}`, JSON.stringify({ ...readSaved(id), [key]: value }))
  } catch {
    /* the demo still works; it just does not remember */
  }
}

function useDemoSetting<T>(pick: Pick, key: string, fallback: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => {
    const saved = readSaved(pick.id)[key]
    return saved !== undefined && typeof saved === typeof fallback ? (saved as T) : fallback
  })
  const set = (next: T) => {
    setValue(next)
    writeSaved(pick.id, key, next)
  }
  return [value, set]
}

/** The stage measured in pixels, so a lens can magnify the exact point under it. */
function useBox(ref: RefObject<HTMLDivElement | null>) {
  const [box, setBox] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return box
}

export const DEMO_DURATION: Record<DemoKind, number> = {
  enter: 1500,
  deck: 3200,
  split: 1600,
  mask: 2000,
  type: 2600,
  spring: 1800,
  drag: 1800,
  press: 1300,
  scroll: 2200,
  orbit: 4200,
  knob: 2000,
  count: 2200,
  inspect: 1600,
  construct: 2600,
}

export const DEMO_NAME: Record<DemoKind, string> = {
  enter: 'Staggered entrance',
  deck: 'Deck snapping',
  split: 'Split compare',
  mask: 'Moving window',
  type: 'Type reveal',
  spring: 'Spring state',
  drag: 'Drag and throw',
  press: 'Press and hold',
  scroll: 'Scroll parallax',
  orbit: 'Orbit periods',
  knob: 'Detent dial',
  count: 'Live numbers',
  inspect: 'Still inspection',
  construct: 'Midpoint construction',
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const clamp01 = (v: number) => clamp(v, 0, 1)
const easeOut = (v: number) => 1 - Math.pow(1 - v, 3)
const easeInOut = (v: number) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2)
const easeOutBack = (v: number) => {
  const c = 1.70158
  const x = v - 1
  return 1 + (c + 1) * x * x * x + c * x * x
}

const springValue = (ms: number, stiffnessMs: number, damping: number) => {
  const wn = (Math.PI * 2) / (stiffnessMs / 1000)
  const zeta = clamp(damping, 0.05, 0.99)
  const wd = wn * Math.sqrt(1 - zeta * zeta)
  const time = Math.max(0, ms) / 1000
  return 1 - Math.exp(-zeta * wn * time) * (Math.cos(wd * time) + ((zeta * wn) / wd) * Math.sin(wd * time))
}

/** The post's own frame: the poster, or the block card when the post is a link. */
export function PostContent({
  pick,
  className,
  style,
}: {
  pick: Pick
  className?: string
  style?: CSSProperties
}) {
  if (pick.poster) {
    return (
      <img
        src={pick.poster}
        alt=""
        draggable={false}
        style={style}
        className={cx('h-full w-full object-cover', className)}
      />
    )
  }
  return (
    <div style={style} className={cx('flex h-full w-full flex-col justify-between gap-3 bg-surface-2 p-4', className)}>
      <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-faint">{pick.type}</span>
      <span className="text-[15px] leading-[1.3] tracking-[-0.01em] text-ink">
        {pick.title || pick.host || 'this post'}
      </span>
      <span className="truncate text-[11px] text-ink-muted">{pick.host || pick.source || 'are.na'}</span>
    </div>
  )
}

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  onChange: (value: number) => void
}) {
  return (
    <label className="flex min-w-[150px] flex-1 items-center gap-2 text-[11.5px] text-ink-muted">
      <span className="whitespace-nowrap">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        className="h-10 min-w-0 flex-1 accent-[var(--color-control)] sm:h-4"
      />
      <span className="w-12 shrink-0 text-right tabular-nums text-ink-2">
        {value}
        {unit}
      </span>
    </label>
  )
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: Array<{ value: T; label: string }>
  onChange: (value: T) => void
}) {
  return (
    <div className="flex items-center gap-2 text-[11.5px] text-ink-muted">
      <span>{label}</span>
      <div className="flex overflow-hidden rounded-[6px] bg-surface-2 p-0.5 ring-1 ring-inset ring-line">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={cx(
              'min-h-10 min-w-10 rounded-[4px] px-2 text-[11.5px] font-medium transition-colors sm:min-h-7',
              value === option.value ? 'bg-ink text-canvas' : 'text-ink-muted hover:text-ink',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-10 items-center gap-1.5 text-[12px] text-ink-muted transition-colors hover:text-ink sm:min-h-7"
    >
      <span
        aria-hidden
        className={cx(
          'relative h-4 w-7 rounded-full transition-colors',
          checked ? 'bg-ink' : 'bg-surface-3 ring-1 ring-inset ring-line-strong',
        )}
      >
        <span
          className={cx(
            'absolute top-0.5 size-3 rounded-full bg-white shadow-sm transition-[left]',
            checked ? 'left-3.5' : 'left-0.5',
          )}
        />
      </span>
      {label}
    </button>
  )
}

function Pin({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        'pointer-events-none absolute z-10 rounded-[5px] bg-white/95 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-ink shadow-[0_1px_3px_rgb(0_0_0/0.22)]',
        className,
      )}
    >
      {children}
    </span>
  )
}

function Hint({ children }: { children: ReactNode }) {
  return <p className="w-full text-[12px] text-faint">{children}</p>
}

const STAGE = 'relative isolate h-[290px] w-full touch-none overflow-hidden rounded-[12px] bg-[#111] ring-1 ring-black/10 sm:h-[330px]'
const CONTROLS = 'mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-2.5 border-t border-line pt-2.5'

function EnterDemo({ pick, t, measures }: DemoProps) {
  const [count, setCount] = useDemoSetting(pick, 'count', 4)
  const [start, setStart] = useDemoSetting(pick, 'start', 28)
  const [stagger, setStagger] = useDemoSetting(pick, 'stagger', 80)
  const [motion, setMotion] = useDemoSetting<'ease' | 'spring'>(pick, 'motion', 'ease')
  const [layout, setLayout] = useDemoSetting<'row' | 'ring'>(pick, 'layout', 'row')
  const items = Array.from({ length: count }, (_, i) => i)

  return (
    <div>
      <div className={STAGE}>
        <div className="absolute inset-0 scale-110 blur-xl">
          <div className="h-full w-full opacity-45">
            <PostContent pick={pick} />
          </div>
        </div>
        {items.map((i) => {
          const p = clamp01((t - i * stagger) / 520)
          const moved = motion === 'spring' ? easeOutBack(p) : easeOut(p)
          let x = 0
          let y = 0
          let dx = 0
          let dy = 0
          if (layout === 'row') {
            x = (i - (count - 1) / 2) * 58
            dx = (i < count / 2 ? -start : start) * (1 - moved)
          } else {
            const angle = (i / count) * Math.PI * 2 - Math.PI / 2
            x = Math.cos(angle) * 96
            y = Math.sin(angle) * 96
            dx = Math.cos(angle) * start * (1 - moved)
            dy = Math.sin(angle) * start * (1 - moved)
          }
          return (
            <div
              key={i}
              className="absolute left-1/2 top-1/2 h-[104px] w-[78px] overflow-hidden rounded-[8px] shadow-[0_6px_18px_rgb(0_0_0/0.35)] ring-1 ring-white/20"
              style={{
                opacity: clamp01(p * 1.6),
                transform: `translate(-50%, -50%) translate(${x + dx}px, ${y + dy}px)`,
              }}
            >
              <PostContent pick={pick} />
            </div>
          )
        })}
        {measures && (
          <>
            <Pin className="left-2 top-2">cards {count}</Pin>
            <Pin className="bottom-2 left-2">start {start}px</Pin>
            <Pin className="bottom-2 right-2">stagger {stagger}ms</Pin>
            <Pin className="right-2 top-2">t {Math.round(t)}ms</Pin>
          </>
        )}
      </div>
      <div className={CONTROLS}>
        <Slider label="Cards" value={count} min={2} max={6} onChange={setCount} />
        <Slider label="Start" value={start} min={0} max={60} unit="px" onChange={setStart} />
        <Slider label="Stagger" value={stagger} min={0} max={180} unit="ms" onChange={setStagger} />
        <Segmented<'ease' | 'spring'>
          label="Curve"
          value={motion}
          options={[
            { value: 'ease', label: 'Ease' },
            { value: 'spring', label: 'Spring' },
          ]}
          onChange={setMotion}
        />
        <Segmented<'row' | 'ring'>
          label="Layout"
          value={layout}
          options={[
            { value: 'row', label: 'Row' },
            { value: 'ring', label: 'Ring' },
          ]}
          onChange={setLayout}
        />
        <Hint>The post is the field; the cards are this demo’s. Change the order of arrival, not the colour.</Hint>
      </div>
    </div>
  )
}

function DeckDemo({ pick, t, duration, measures, setTime }: DemoProps) {
  const [depth, setDepth] = useDemoSetting(pick, 'depth', 8)
  const [snap, setSnap] = useDemoSetting(pick, 'snap', true)
  const drag = useRef<{ x: number; t: number } | null>(null)
  const base = Math.floor(t / 520)
  const frac = (t % 520) / 520
  const pos = base + (snap ? easeInOut(frac) : frac)
  const cards = Array.from({ length: 6 }, (_, i) => i - pos)

  return (
    <div>
      <div
        className={STAGE}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, t }
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          setTime(clamp(drag.current.t - (e.clientX - drag.current.x) * 3, 0, duration))
        }}
        onPointerUp={() => {
          drag.current = null
        }}
      >
        {cards.map((a, i) => {
          if (a < -1.35 || a > 5.6) return null
          const exit = Math.min(a, 0)
          return (
            <div
              key={i}
              className="absolute left-1/2 top-1/2 h-[210px] w-[156px] overflow-hidden rounded-[10px] shadow-[0_10px_30px_rgb(0_0_0/0.4)] ring-1 ring-white/15"
              style={{
                zIndex: 20 - i,
                opacity: a < -1 ? 0 : 1,
                transform: `translate(-50%, -50%) translate(${exit * 340}px, ${a * depth}px) rotate(${exit * 8}deg) scale(${(a > 0 ? 1 - Math.min(a, 3) * 0.03 : 1 + exit * 0.02).toFixed(3)})`,
              }}
            >
              <PostContent pick={pick} />
            </div>
          )
        })}
        {measures && (
          <>
            <Pin className="left-2 top-2">depth {depth}px</Pin>
            <Pin className="bottom-2 left-2">card {Math.min(6, Math.floor(pos) + 1)} of 6</Pin>
            <Pin className="bottom-2 right-2">t {Math.round(t)}ms</Pin>
          </>
        )}
      </div>
      <div className={CONTROLS}>
        <Slider label="Offset" value={depth} min={0} max={16} unit="px" onChange={setDepth} />
        <Toggle label="Snap to the card" checked={snap} onChange={setSnap} />
        <Hint>Swipe the deck: the hand scrubs the timeline, and the next card is already telling you it is next.</Hint>
      </div>
    </div>
  )
}

function SplitDemo({ pick, workshop, t, duration, measures, setTime }: DemoProps) {
  const grainDefault = /grain|noise|texture/i.test(`${workshop.move} ${workshop.why}`)
  const [mode, setMode] = useDemoSetting<'lens' | 'pixels' | 'leading' | 'grain'>(
    pick,
    'mode',
    pick.poster ? 'lens' : grainDefault ? 'grain' : 'leading',
  )
  const [zoom, setZoom] = useDemoSetting(pick, 'zoom', 2)
  const [leading, setLeading] = useDemoSetting(pick, 'leading', 1.3)
  const [grain, setGrain] = useDemoSetting(pick, 'grain', 8)
  const ref = useRef<HTMLDivElement>(null)
  const x = clamp01(t / duration)
  const modes: Array<{ value: 'lens' | 'pixels' | 'leading' | 'grain'; label: string }> = pick.poster
    ? [
        { value: 'lens', label: 'Lens' },
        { value: 'pixels', label: 'Pixels' },
      ]
    : [
        { value: 'leading', label: 'Leading' },
        { value: 'grain', label: 'Grain' },
      ]

  const setFromPointer = (clientX: number) => {
    const box = ref.current?.getBoundingClientRect()
    if (!box) return
    setTime(clamp01((clientX - box.left) / box.width) * duration)
  }

  return (
    <div>
      <div
        ref={ref}
        className={STAGE}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          setFromPointer(e.clientX)
        }}
        onPointerMove={(e) => {
          if (e.buttons) setFromPointer(e.clientX)
        }}
      >
        <div className="absolute inset-0">
          <PostContent pick={pick} />
        </div>
        <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${x * 100}%)` }}>
          {mode === 'leading' ? (
            <div className="flex h-full w-full items-center justify-center overflow-hidden bg-surface-2">
              <div style={{ padding: `${leading * 8}px` }} className="max-w-[90%]">
                <p className="text-[13px] uppercase tracking-[0.14em] text-faint">two readings</p>
                <p
                  className="mt-2 font-medium leading-[1.25] tracking-[-0.02em] text-ink"
                  style={{ fontSize: `${leading * 15}px` }}
                >
                  {pick.title || 'this post'}
                </p>
              </div>
            </div>
          ) : mode === 'grain' ? (
            <div className="absolute inset-0 bg-surface-2">
              <PostContent pick={pick} />
              <svg aria-hidden className="absolute inset-0 h-full w-full" style={{ opacity: grain / 100 }}>
                <filter id="split-grain">
                  <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" stitchTiles="stitch" />
                </filter>
                <rect width="100%" height="100%" filter="url(#split-grain)" />
              </svg>
            </div>
          ) : mode === 'pixels' ? (
            <div className="h-full w-full">
              <PostContent
                pick={pick}
                style={{ imageRendering: 'pixelated', transform: `scale(${zoom})`, transformOrigin: '50% 50%' }}
              />
            </div>
          ) : (
            <div
              className="h-full w-full"
              style={{ transform: `scale(${zoom})`, transformOrigin: `${x * 100}% 50%` }}
            >
              <PostContent pick={pick} />
            </div>
          )}
        </div>
        <div className="absolute inset-y-0 w-0.5 bg-white/90" style={{ left: `${x * 100}%` }} />
        <div
          className="absolute top-1/2 size-7 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-md"
          style={{ left: `${x * 100}%` }}
        />
        {measures && (
          <>
            <Pin className="left-2 top-2">divider {Math.round(x * 100)}%</Pin>
            <Pin className="right-2 top-2">
              {mode === 'lens' || mode === 'pixels'
                ? `${mode} ${zoom}×`
                : mode === 'grain'
                  ? `grain ${grain}%`
                  : `leading ×${leading}`}
            </Pin>
            <Pin className="bottom-2 left-2">t {Math.round(t)}ms</Pin>
          </>
        )}
      </div>
      <div className={CONTROLS}>
        <Segmented<'lens' | 'pixels' | 'leading' | 'grain'>
          label="Compare"
          value={mode}
          options={modes}
          onChange={setMode}
        />
        {mode === 'grain' ? (
          <Slider label="Grain" value={grain} min={0} max={30} unit="%" onChange={setGrain} />
        ) : (
          <Slider
            label={mode === 'leading' ? 'Leading' : 'Zoom'}
            value={mode === 'leading' ? leading : zoom}
            min={mode === 'leading' ? 0.9 : 1.2}
            max={mode === 'leading' ? 1.6 : 3}
            step={mode === 'leading' ? 0.05 : 0.2}
            unit="×"
            onChange={mode === 'leading' ? setLeading : setZoom}
          />
        )}
        <Hint>Drag the divider: the same post, only the {mode} changed. The left is what was posted.</Hint>
      </div>
    </div>
  )
}

function MaskDemo({ pick, t, duration, measures, setTime }: DemoProps) {
  const [width, setWidth] = useDemoSetting(pick, 'width', 34)
  const [zoom, setZoom] = useDemoSetting(pick, 'zoom', 1.8)
  const [grain, setGrain] = useDemoSetting(pick, 'grain', 55)
  const ref = useRef<HTMLDivElement>(null)
  const box = useBox(ref)
  const x = clamp01(t / duration)
  const pos = x * (100 - width)

  const setFromPointer = (clientX: number) => {
    const box = ref.current?.getBoundingClientRect()
    if (!box) return
    const left = clamp(((clientX - box.left) / box.width) * 100 - width / 2, 0, 100 - width)
    setTime(clamp01(left / (100 - width)) * duration)
  }

  return (
    <div>
      <div
        ref={ref}
        className={STAGE}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          setFromPointer(e.clientX)
        }}
        onPointerMove={(e) => {
          if (e.buttons) setFromPointer(e.clientX)
        }}
      >
        <div className="absolute inset-0 opacity-40 saturate-50">
          <PostContent pick={pick} />
        </div>
        <div
          className="absolute inset-y-0 overflow-hidden ring-2 ring-white/70"
          style={{ left: `${pos}%`, width: `${width}%` }}
        >
          {pick.poster ? (
            <div
              style={{
                position: 'absolute',
                left: -(box.w * pos) / 100,
                top: 0,
                width: box.w || '100%',
                height: box.h || '100%',
                transform: `scale(${zoom})`,
                transformOrigin: `${(box.w * (pos + width / 2)) / 100}px 50%`,
              }}
            >
              <PostContent pick={pick} />
            </div>
          ) : (
            <div className="relative h-full w-full bg-[#161616]">
              <div className="absolute inset-0 bg-surface-2/95" />
              <svg aria-hidden className="absolute inset-0 h-full w-full opacity-70" style={{ opacity: grain / 100 }}>
                <filter id="lab-grain">
                  <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
                </filter>
                <rect width="100%" height="100%" filter="url(#lab-grain)" />
              </svg>
            </div>
          )}
        </div>
        {measures && (
          <>
            <Pin className="left-2 top-2">window {width}%</Pin>
            <Pin className="bottom-2 left-2">window at {Math.round(pos)}%</Pin>
            <Pin className="bottom-2 right-2">t {Math.round(t)}ms</Pin>
          </>
        )}
      </div>
      <div className={CONTROLS}>
        <Slider label="Window" value={width} min={14} max={60} unit="%" onChange={setWidth} />
        {pick.poster ? (
          <Slider label="Zoom" value={zoom} min={1.4} max={2.4} step={0.1} unit="×" onChange={setZoom} />
        ) : (
          <Slider label="Grain" value={grain} min={0} max={100} unit="%" onChange={setGrain} />
        )}
        <Hint>Drag the window. Outside is the frame; inside is the same frame enlarged, so the eye can compare.</Hint>
      </div>
    </div>
  )
}

function TypeDemo({ pick, t, measures }: DemoProps) {
  const fallback = pick.title || pick.host || 'this post'
  const [text, setText] = useDemoSetting(pick, 'text', fallback)
  const [rhythm, setRhythm] = useDemoSetting<'even' | 'human'>(pick, 'rhythm', 'human')
  const [guides, setGuides] = useDemoSetting(pick, 'guides', false)
  const pattern = [1, 1, 2, 3, 1, 1, 2, 1]
  const delays: number[] = []
  let clock = 0
  for (let i = 0; i < text.length; i++) {
    delays.push(clock)
    clock += rhythm === 'even' ? 72 : pattern[i % pattern.length] * 58
  }
  const shown = delays.filter((delay) => delay <= t).length

  return (
    <div>
      <div className={cx(STAGE, 'flex items-center justify-center bg-surface-2')}>
        {guides && (
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute inset-x-0 top-[22%] border-t border-dashed border-select/60" />
            <div className="absolute inset-x-0 top-[70%] border-t border-dashed border-select/60" />
            <div className="absolute inset-x-0 top-[78%] border-t border-dotted border-select/40" />
            <div className="absolute inset-x-0 top-[8%] border-t border-dotted border-select/40" />
          </div>
        )}
        <p className="max-w-[84%] text-[24px] font-medium leading-[1.2] tracking-[-0.03em] text-ink sm:text-[30px]">
          {text.slice(0, shown)}
          <span aria-hidden className="ml-0.5 inline-block w-px self-stretch bg-ink" style={{ height: '0.9em' }} />
          <span className="text-transparent">{text.slice(shown)}</span>
        </p>
        <div aria-hidden className="mt-5 flex items-end gap-1">
          {pattern.map((beat, index) => (
            <span
              key={index}
              className="w-2 rounded-[1px] bg-ink/30"
              style={{ height: 6 + beat * 6 }}
            />
          ))}
        </div>
        <p className="mt-2 text-[11px] tabular-nums text-faint">
          {rhythm === 'even' ? 'even · 72 ms per character' : 'human · 58 to 174 ms per character'}
        </p>
        {measures && (
          <>
            <Pin className="left-2 top-2">
              {shown}/{text.length} characters
            </Pin>
            <Pin className="bottom-2 left-2">t {Math.round(t)}ms</Pin>
          </>
        )}
      </div>
      <div className={CONTROLS}>
        <label className="flex min-w-[200px] flex-1 items-center gap-2 text-[11.5px] text-ink-muted">
          <span className="whitespace-nowrap">Line</span>
          <input
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 44))}
            aria-label="Type your own line"
            className="h-10 min-w-0 flex-1 rounded-[6px] bg-surface-2 px-2 text-[12px] text-ink ring-1 ring-inset ring-line focus:ring-select sm:h-7"
          />
        </label>
        <Segmented<'even' | 'human'>
          label="Rhythm"
          value={rhythm}
          options={[
            { value: 'even', label: 'Even' },
            { value: 'human', label: 'Human' },
          ]}
          onChange={setRhythm}
        />
        <Toggle label="Guides" checked={guides} onChange={setGuides} />
        <Hint>Type your own line: the rhythm is the design. The post’s own title is already loaded.</Hint>
      </div>
    </div>
  )
}

function SpringDemo({ pick, t, duration, measures, restart }: DemoProps) {
  const [stiffness, setStiffness] = useDemoSetting(pick, 'stiffness', 420)
  const [damping, setDamping] = useDemoSetting(pick, 'damping', 0.55)
  const value = springValue(t, stiffness, damping)
  const curve = Array.from({ length: 61 }, (_, i) => {
    const ms = (i / 60) * duration
    return { x: i / 60, y: springValue(ms, stiffness, damping) }
  })
  const range = 0.25
  const path = curve
    .map((point, i) => {
      const py = 44 - clamp(point.y, -range, 1 + range) * 30
      return `${i === 0 ? 'M' : 'L'}${(point.x * 100 * 4).toFixed(1)} ${py.toFixed(1)}`
    })
    .join(' ')
  const dotY = 44 - clamp(value, -range, 1 + range) * 30

  return (
    <div>
      <div
        className={cx(STAGE, 'touch-none bg-[#111]')}
        onPointerDown={restart}
      >
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="h-[190px] w-[150px] overflow-hidden rounded-[14px] shadow-[0_18px_40px_rgb(0_0_0/0.5)] ring-1 ring-white/20"
            style={{
              transform: `translateY(${((1 - value) * 34).toFixed(2)}px) scale(${(0.84 + value * 0.16).toFixed(3)}) rotate(${((1 - value) * -3).toFixed(2)}deg)`,
            }}
          >
            <PostContent pick={pick} />
          </div>
        </div>
        <svg aria-hidden viewBox="0 0 400 64" className="absolute inset-x-3 bottom-3 h-10 w-auto text-white/40">
          <line x1="0" y1="44" x2="400" y2="44" stroke="currentColor" strokeWidth="1" strokeDasharray="2 4" />
          <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx={clamp01(t / duration) * 400} cy={dotY} r="3" fill="#fff" />
        </svg>
        {measures && (
          <>
            <Pin className="left-2 top-2">stiffness {stiffness}ms</Pin>
            <Pin className="right-2 top-2">damping {damping}</Pin>
            <Pin className="bottom-2 left-2">value {value.toFixed(2)}</Pin>
          </>
        )}
      </div>
      <div className={CONTROLS}>
        <Slider label="Stiffness" value={stiffness} min={240} max={900} step={20} unit="ms" onChange={setStiffness} />
        <Slider label="Damping" value={damping} min={0.2} max={0.95} step={0.05} onChange={setDamping} />
        <Hint>Tap the frame to release it again. Above 1.0 the card overshoots; below it settles short.</Hint>
      </div>
    </div>
  )
}

function DragDemo({ pick, t, duration, measures, setTime }: DemoProps) {
  const [snap, setSnap] = useDemoSetting(pick, 'snap', true)
  const [track, setTrack] = useDemoSetting(pick, 'track', 66)
  const [tilt, setTilt] = useState(0)
  const drag = useRef<{ x: number; t: number } | null>(null)
  const p = clamp01(t / duration)
  const stops = [0, 0.5, 1]

  return (
    <div>
      <div className={STAGE}>
        <div className="absolute inset-y-0 flex items-center" style={{ left: `${50 - track / 2}%`, width: `${track}%` }}>
          <div className="relative h-px w-full bg-white/30" />
          {snap &&
            stops.map((stop) => (
              <span
                key={stop}
                aria-hidden
                className="absolute top-1/2 h-3 w-px -translate-y-1/2 bg-white/50"
                style={{ left: `${stop * 100}%` }}
              />
            ))}
          <div
            className="absolute top-1/2 z-10 h-[152px] w-[114px] -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none select-none overflow-hidden rounded-[10px] shadow-[0_14px_36px_rgb(0_0_0/0.5)] ring-1 ring-white/20 active:cursor-grabbing"
            style={{ left: `${(p * track).toFixed(3)}%`, transform: `translate(-50%, -50%) rotate(${tilt}deg)` }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              drag.current = { x: e.clientX, t }
            }}
            onPointerMove={(e) => {
              if (!drag.current) return
              const dx = e.clientX - drag.current.x
              setTilt(clamp(dx * 0.18, -9, 9))
              setTime(clamp(drag.current.t + dx * 3, 0, duration))
            }}
            onPointerUp={() => {
              drag.current = null
              setTilt(0)
              if (snap) setTime(Math.round(p * 2) * (duration / 2))
            }}
          >
            <PostContent pick={pick} />
          </div>
        </div>
        {measures && (
          <>
            <Pin className="left-2 top-2">x {Math.round(p * 100)}%</Pin>
            <Pin className="right-2 top-2">track {track}%</Pin>
            <Pin className="bottom-2 left-2">t {Math.round(t)}ms</Pin>
          </>
        )}
      </div>
      <div className={CONTROLS}>
        <Slider label="Track" value={track} min={40} max={86} unit="%" onChange={setTrack} />
        <Toggle label="Snap to the stops" checked={snap} onChange={setSnap} />
        <Hint>Grab the block and throw it. The hand is the timeline, and the release is where it stops.</Hint>
      </div>
    </div>
  )
}

function PressDemo({ pick, t, duration, measures, setTime, restart }: DemoProps) {
  const [hold, setHold] = useDemoSetting(pick, 'hold', 400)
  const [chosen, setChosen] = useState('')
  const press = clamp01(t / hold)
  const menu = clamp01((t - hold) / 450)
  const open = menu > 0.05
  const items = ['Copy link', 'Save the block', 'Open on Are.na']

  return (
    <div>
      <div
        className={cx(STAGE, 'select-none')}
        onPointerDown={() => {
          setChosen('')
          restart()
        }}
      >
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="h-[180px] w-[136px] overflow-hidden rounded-[12px] shadow-[0_10px_28px_rgb(0_0_0/0.4)] ring-1 ring-white/20"
            style={{ transform: `scale(${1 + press * 0.05}) translateY(${-press * 8}px)` }}
          >
            <PostContent pick={pick} />
          </div>
        </div>
        <div
          aria-hidden
          className="absolute inset-0 bg-black/20 backdrop-blur-[3px]"
          style={{ opacity: menu }}
        />
        {open && (
          <div
            className="absolute left-1/2 top-1/2 w-[190px] overflow-hidden rounded-[10px] bg-surface shadow-[0_18px_48px_rgb(0_0_0/0.45)]"
            style={{
              opacity: menu,
              transform: `translate(-50%, -40%) scale(${0.92 + menu * 0.08})`,
            }}
          >
            {items.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setTime(duration)
                  setChosen(item)
                }}
                className="flex min-h-10 w-full items-center px-3 py-2 text-left text-[12.5px] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
              >
                {item}
              </button>
            ))}
          </div>
        )}
        <p className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] text-white/70">
          {chosen ? `${chosen} — the menu closes` : open ? 'the menu is open' : 'press and hold the block'}
        </p>
        {measures && (
          <>
            <Pin className="left-2 top-2">lift {Math.round(press * 100)}%</Pin>
            <Pin className="right-2 top-2">hold {hold}ms</Pin>
            <Pin className="bottom-2 right-2">t {Math.round(t)}ms</Pin>
          </>
        )}
      </div>
      <div className={CONTROLS}>
        <Slider label="Hold" value={hold} min={250} max={700} step={25} unit="ms" onChange={setHold} />
        <Hint>Press and hold the frame. The lift and the menu are the only feedback; the card itself never moves far.</Hint>
      </div>
    </div>
  )
}

function ScrollDemo({ pick, t, duration, measures, setTime }: DemoProps) {
  const [depth, setDepth] = useDemoSetting(pick, 'depth', 0.6)
  const [layers, setLayers] = useDemoSetting(pick, 'layers', 3)
  const ref = useRef<HTMLDivElement>(null)
  const tRef = useRef(t)
  tRef.current = t
  const p = clamp01(t / duration)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      setTime(clamp(tRef.current + event.deltaY * 2, 0, duration))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [duration, setTime])

  const drag = useRef<{ y: number; t: number } | null>(null)
  const items = Array.from({ length: layers }, (_, i) => i)

  return (
    <div>
      <div
        ref={ref}
        className={STAGE}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { y: e.clientY, t }
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          setTime(clamp(drag.current.t + (drag.current.y - e.clientY) * 5, 0, duration))
        }}
        onPointerUp={() => {
          drag.current = null
        }}
      >
        <div className="absolute inset-0 flex items-center justify-center">
          {items.map((i) => {
            const shift = (p - 0.5) * depth * 90 * (i + 1) * -1
            return (
              <div
                key={i}
                className="absolute h-[170px] w-[130px] overflow-hidden rounded-[10px] shadow-[0_14px_32px_rgb(0_0_0/0.4)] ring-1 ring-white/15"
                style={{
                  zIndex: 10 - i,
                  opacity: 1 - i * 0.18,
                  transform: `translateY(${shift.toFixed(2)}px) scale(${(1 + i * 0.16).toFixed(3)})`,
                }}
              >
                <PostContent pick={pick} />
              </div>
            )
          })}
        </div>
        {measures && (
          <>
            <Pin className="left-2 top-2">layers {layers}</Pin>
            <Pin className="right-2 top-2">depth {depth.toFixed(2)}</Pin>
            <Pin className="bottom-2 left-2">scroll {Math.round(p * 100)}%</Pin>
          </>
        )}
      </div>
      <div className={CONTROLS}>
        <Slider label="Depth" value={depth} min={0.2} max={1} step={0.05} onChange={setDepth} />
        <Slider label="Layers" value={layers} min={2} max={5} onChange={setLayers} />
        <Hint>Scroll over the frame, or drag it. Each layer travels a different distance, so the scroll becomes the camera.</Hint>
      </div>
    </div>
  )
}

function OrbitDemo({ pick, t, measures }: DemoProps) {
  const [bodies, setBodies] = useDemoSetting(pick, 'bodies', 6)
  const [spread, setSpread] = useDemoSetting(pick, 'spread', 1)
  const ring = 108
  const items = Array.from({ length: bodies }, (_, i) => i)
  const period = (i: number) => 3400 / (1 + i * 0.34 * spread)

  return (
    <div>
      <div className={cx(STAGE, 'bg-[#101010]')}>
        <div className="absolute left-1/2 top-1/2" style={{ transform: 'translate(-50%, -50%)' }}>
          {[1, 0.72, 0.44].map((scale) => (
            <div
              key={scale}
              aria-hidden
              className="absolute rounded-full border border-dashed border-white/10"
              style={{
                width: ring * 2 * scale,
                height: ring * 2 * scale,
                left: -ring * scale,
                top: -ring * scale,
              }}
            />
          ))}
          <div className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/70" />
          {items.map((i) => {
            const angle = (t / 1000 / (period(i) / 1000)) * Math.PI * 2 + (i / bodies) * Math.PI * 2
            const x = Math.cos(angle) * ring
            const y = Math.sin(angle) * ring
            return (
              <div
                key={i}
                className="absolute z-10 size-6 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full ring-2 ring-white/40 shadow-[0_4px_12px_rgb(0_0_0/0.5)]"
                style={{ left: x, top: y }}
              >
                <PostContent pick={pick} />
              </div>
            )
          })}
        </div>
        {measures && (
          <>
            <Pin className="left-2 top-2">bodies {bodies}</Pin>
            <Pin className="right-2 top-2">spread ×{spread}</Pin>
            <Pin className="bottom-2 left-2">one lap ≈ {Math.round(period(0))}ms</Pin>
          </>
        )}
      </div>
      <div className={CONTROLS}>
        <Slider label="Bodies" value={bodies} min={3} max={8} onChange={setBodies} />
        <Slider label="Spread" value={spread} min={0.4} max={1.6} step={0.1} unit="×" onChange={setSpread} />
        <Hint>Watch for the alignments: they almost repeat, and then they drift apart because no two period matches.</Hint>
      </div>
    </div>
  )
}

function KnobDemo({ pick, t, duration, measures, setTime }: DemoProps) {
  const [detents, setDetents] = useDemoSetting(pick, 'detents', 8)
  const [snap, setSnap] = useDemoSetting(pick, 'snap', true)
  const sweep = 270
  const step = sweep / detents
  const raw = -135 + (t / duration) * sweep
  const angle = snap ? Math.round((raw + 135) / step) * step - 135 : raw
  const index = Math.round((angle + 135) / step)
  const drag = useRef<{ y: number; t: number } | null>(null)
  const ticks = Array.from({ length: detents + 1 }, (_, i) => -135 + i * step)
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180

  return (
    <div>
      <div
        className={cx(STAGE, 'touch-none bg-[#101010]')}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { y: e.clientY, t }
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          setTime(clamp(drag.current.t - (e.clientY - drag.current.y) * 4, 0, duration))
        }}
        onPointerUp={() => {
          drag.current = null
        }}
      >
        <div className="absolute inset-0 flex items-center justify-center">
          <svg aria-hidden viewBox="-100 -100 200 200" className="h-[230px] w-[230px]">
            {ticks.map((tick, i) => {
              const a = rad(tick)
              return (
                <line
                  key={i}
                  x1={Math.cos(a) * 74}
                  y1={Math.sin(a) * 74}
                  x2={Math.cos(a) * 86}
                  y2={Math.sin(a) * 86}
                  stroke={i <= index ? '#ffffff' : '#4a4a4a'}
                  strokeWidth={i === index ? 3 : 1.5}
                />
              )
            })}
            <circle cx="0" cy="0" r="56" fill="#1c1c1c" stroke="#333" strokeWidth="1" />
            <circle cx="0" cy="0" r="48" fill="#262626" />
            <line
              x1={Math.cos(rad(angle)) * 18}
              y1={Math.sin(rad(angle)) * 18}
              x2={Math.cos(rad(angle)) * 46}
              y2={Math.sin(rad(angle)) * 46}
              stroke="#ffffff"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="0" cy="0" r="6" fill="#ffffff" />
          </svg>
        </div>
        <p className="absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] tabular-nums text-white/60">
          detent {index + 1} / {detents} · {Math.round(angle)}°
        </p>
        {measures && (
          <>
            <Pin className="left-2 top-2">detents {detents}</Pin>
            <Pin className="right-2 top-2">step {Math.round(step)}°</Pin>
            <Pin className="bottom-2 right-2">t {Math.round(t)}ms</Pin>
          </>
        )}
      </div>
      <div className={CONTROLS}>
        <Slider label="Detents" value={detents} min={4} max={16} onChange={setDetents} />
        <Toggle label="Snap to the detent" checked={snap} onChange={setSnap} />
        <Hint>Drag the dial. The snap is the feedback: the hand feels the step before the eye sees the ring.</Hint>
      </div>
    </div>
  )
}

function CountDemo({ pick, t, duration, measures }: DemoProps) {
  const [target, setTarget] = useDemoSetting(pick, 'target', 1200)
  const [format, setFormat] = useDemoSetting<'tabular' | 'proportional'>(pick, 'format', 'tabular')
  const [cells, setCells] = useDemoSetting(pick, 'cells', 12)
  const [refresh, setRefresh] = useDemoSetting<'partial' | 'full'>(pick, 'refresh', 'partial')
  const p = clamp01(t / duration)
  const value = Math.round(easeOut(p) * target)
  const active = Math.floor(p * cells) % cells

  return (
    <div>
      <div className={cx(STAGE, 'flex flex-col justify-between bg-[#101010] p-5')}>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-white/40">this demo · live</p>
          <p className="text-[10.5px] tabular-nums text-white/40">{Math.round(p * 100)}%</p>
        </div>
        <p
          className={cx(
            'text-[52px] font-medium leading-none tracking-[-0.04em] sm:text-[60px]',
            format === 'tabular' ? 'tabular-nums' : 'proportional-nums',
            'text-white',
          )}
        >
          {value.toLocaleString('en-US')}
        </p>
        <div className="flex items-end gap-1.5">
          {Array.from({ length: cells }, (_, i) => (
            <span
              key={i}
              aria-hidden
              className="h-8 flex-1 rounded-[2px]"
              style={{
                background:
                  refresh === 'full' || i === active
                    ? '#ffffff'
                    : i < active
                      ? `rgba(255,255,255,${0.2 + (i / cells) * 0.4})`
                      : 'rgba(255,255,255,0.08)',
              }}
            />
          ))}
        </div>
        {measures && (
          <>
            <Pin className="right-2 top-2">target {target.toLocaleString('en-US')}</Pin>
            <Pin className="bottom-2 left-2">
              cell {active + 1} of {cells} · {refresh} refresh
            </Pin>
          </>
        )}
      </div>
      <div className={CONTROLS}>
        <Slider label="Target" value={target} min={100} max={9999} step={100} onChange={setTarget} />
        <Slider label="Cells" value={cells} min={8} max={20} onChange={setCells} />
        <Segmented<'partial' | 'full'>
          label="Refresh"
          value={refresh}
          options={[
            { value: 'partial', label: 'Partial' },
            { value: 'full', label: 'Full' },
          ]}
          onChange={setRefresh}
        />
        <Segmented<'tabular' | 'proportional'>
          label="Figures"
          value={format}
          options={[
            { value: 'tabular', label: 'Tabular' },
            { value: 'proportional', label: 'Proportional' },
          ]}
          onChange={setFormat}
        />
        <Hint>Switch the figures while it runs: the number changes width, so the layout moves with every tick.</Hint>
      </div>
    </div>
  )
}

function InspectDemo({ pick, t, measures }: DemoProps) {
  const [zoom, setZoom] = useDemoSetting(pick, 'zoom', 2)
  const [grid, setGrid] = useDemoSetting(pick, 'grid', false)
  const [lens, setLens] = useState({ x: 50, y: 50 })
  const [moved, setMoved] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const box = useBox(ref)
  const point = moved ? lens : { x: clamp01(t / 1600) * 100, y: 44 }
  const size = 132
  const lensX = (point.x / 100) * box.w
  const lensY = (point.y / 100) * box.h

  const track = (e: ReactPointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    setMoved(true)
    setLens({
      x: clamp01((e.clientX - rect.left) / rect.width) * 100,
      y: clamp01((e.clientY - rect.top) / rect.height) * 100,
    })
  }

  return (
    <div>
      <div
        ref={ref}
        className={cx(STAGE, 'touch-none')}
        onPointerMove={(e) => {
          if (e.buttons || e.pointerType === 'mouse') track(e)
        }}
      >
        <div className="absolute inset-0">
          <PostContent pick={pick} />
        </div>
        {grid && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.22) 1px, transparent 1px)',
              backgroundSize: '16px 16px',
            }}
          />
        )}
        {pick.poster && (
          <div
            aria-hidden
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full shadow-[0_0_0_2px_rgba(255,255,255,0.85),0_12px_30px_rgb(0_0_0/0.5)]"
            style={{ left: `${clamp(point.x, 0, 100)}%`, top: `${clamp(point.y, 0, 100)}%`, width: size, height: size }}
          >
            <div
              style={{
                position: 'absolute',
                left: size / 2 - lensX * zoom,
                top: size / 2 - lensY * zoom,
                width: box.w || '100%',
                height: box.h || '100%',
                transform: `scale(${zoom})`,
                transformOrigin: '0 0',
              }}
            >
              <PostContent pick={pick} />
            </div>
          </div>
        )}
        {measures && (
          <>
            <Pin className="left-2 top-2">{pick.w && pick.h ? `${pick.w} × ${pick.h} source` : 'no source size'}</Pin>
            <Pin className="bottom-2 left-2">lens {zoom}×</Pin>
            <Pin className="bottom-2 right-2">t {Math.round(t)}ms</Pin>
          </>
        )}
      </div>
      <div className={CONTROLS}>
        <Segmented<'1.5' | '2' | '3'>
          label="Zoom"
          value={String(zoom) as '1.5' | '2' | '3'}
          options={[
            { value: '1.5', label: '1.5×' },
            { value: '2', label: '2×' },
            { value: '3', label: '3×' },
          ]}
          onChange={(next) => setZoom(Number(next))}
        />
        <Toggle label="Pixel grid" checked={grid} onChange={setGrid} />
        <Hint>Move the lens over the frame. A still cannot show motion; what it can show is how small the steps are.</Hint>
      </div>
    </div>
  )
}

function ConstructDemo({ pick, t, duration, measures }: DemoProps) {
  const [rounds, setRounds] = useDemoSetting(pick, 'rounds', 1)
  const [guides, setGuides] = useDemoSetting(pick, 'guides', true)
  const progress = clamp01(t / duration)

  const pointsFor = (round: number) => {
    let points = Array.from({ length: 6 }, (_, i) => {
      const angle = (i / 6) * Math.PI * 2 - Math.PI / 2
      return [120 + Math.cos(angle) * 92, 120 + Math.sin(angle) * 92] as [number, number]
    })
    for (let roundIndex = 0; roundIndex < round; roundIndex++) {
      const previous = points
      points = previous.map((point, i) => {
        const next = previous[(i + 1) % previous.length]
        return [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2] as [number, number]
      })
    }
    return points
  }

  const outline = (points: Array<[number, number]>) =>
    `${points.map((point, i) => `${i ? 'L' : 'M'}${point[0].toFixed(1)} ${point[1].toFixed(1)}`).join(' ')} Z`

  const base = pointsFor(0)

  return (
    <div>
      <div className={cx(STAGE, 'flex items-center justify-center bg-[#101010]')}>
        <svg aria-hidden viewBox="0 0 240 240" className="h-full w-auto">
          <circle cx="120" cy="120" r="92" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
          {guides &&
            base.map((point, i) => (
              <line
                key={i}
                x1="120"
                y1="120"
                x2={point[0]}
                y2={point[1]}
                stroke="rgba(255,255,255,0.18)"
                strokeWidth="1"
                strokeDasharray="2 4"
              />
            ))}
          {Array.from({ length: rounds }, (_, i) => (
            <path
              key={i}
              d={outline(pointsFor(i))}
              fill="none"
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={i === rounds - 1 ? 1 - progress : 0}
              stroke={i === rounds - 1 ? '#ffffff' : 'rgba(255,255,255,0.3)'}
              strokeWidth={i === rounds - 1 ? 2 : 1}
            />
          ))}
          {base.map((point, i) => (
            <circle key={i} cx={point[0]} cy={point[1]} r="3" fill="#ffffff" />
          ))}
        </svg>
        {measures && (
          <>
            <Pin className="left-2 top-2">round {rounds}</Pin>
            <Pin className="right-2 top-2">points {pointsFor(rounds).length}</Pin>
            <Pin className="bottom-2 left-2">drawn {Math.round(progress * 100)}%</Pin>
          </>
        )}
      </div>
      <div className={CONTROLS}>
        <Segmented<'1' | '2' | '3'>
          label="Round"
          value={String(rounds) as '1' | '2' | '3'}
          options={[
            { value: '1', label: '1' },
            { value: '2', label: '2' },
            { value: '3', label: '3' },
          ]}
          onChange={(next) => setRounds(Number(next))}
        />
        <Toggle label="Guides" checked={guides} onChange={setGuides} />
        <Hint>Each round is the midpoint of the last. Take away the guides and the rule is still in the shape.</Hint>
      </div>
    </div>
  )
}

export function WorkshopDemo(props: DemoProps) {
  switch (props.workshop.demo) {
    case 'enter':
      return <EnterDemo {...props} />
    case 'deck':
      return <DeckDemo {...props} />
    case 'split':
      return <SplitDemo {...props} />
    case 'mask':
      return <MaskDemo {...props} />
    case 'type':
      return <TypeDemo {...props} />
    case 'spring':
      return <SpringDemo {...props} />
    case 'drag':
      return <DragDemo {...props} />
    case 'press':
      return <PressDemo {...props} />
    case 'scroll':
      return <ScrollDemo {...props} />
    case 'orbit':
      return <OrbitDemo {...props} />
    case 'knob':
      return <KnobDemo {...props} />
    case 'count':
      return <CountDemo {...props} />
    case 'inspect':
      return <InspectDemo {...props} />
    case 'construct':
      return <ConstructDemo {...props} />
    default:
      return null
  }
}
