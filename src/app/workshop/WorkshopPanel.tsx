import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowUpRight, Check, Copy, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react'

import { IconButton } from '../../components/IconButton'
import { blockUrl, LANES, type Pick, type Workshop } from '../../lab'
import { cx, prefersReducedMotion } from '../../lib/cx'
import { DEMO_DURATION, DEMO_NAME, PostContent, WorkshopDemo } from './Demos'

/*
  One workshop, opened from the Workshops tab.

  The order is the lesson: the post as posted, then a live demo you can play,
  slow, frame-step and scrub, then the explanation, and it ends in the brief
  you copy and take with you.

  Back slides this away and returns to the page it came from, never out of the
  app, and the settings and timeline are saved per workshop in this browser.
*/
export function WorkshopPanel({
  pick,
  workshop,
  number,
  onClose,
}: {
  pick: Pick
  workshop: Workshop
  number: number
  onClose: () => void
}) {
  const kind = workshop.demo
  const duration = DEMO_DURATION[kind]
  const reduced = prefersReducedMotion()
  const [t, setT] = useState(() => loadTime(pick.id, duration))
  const [playing, setPlaying] = useState(!reduced)
  const [speed, setSpeed] = useState(1)
  const [measures, setMeasures] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const closing = useRef(false)
  const [copied, setCopied] = useState<'steps' | 'brief' | 'failed' | null>(null)
  const [storage] = useState(() => {
    try {
      localStorage.setItem('lab:probe', '1')
      localStorage.removeItem('lab:probe')
      return true
    } catch {
      return false
    }
  })
  const panel = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLButtonElement>(null)
  const tRef = useRef(t)
  tRef.current = t

  const pad = String(number).padStart(2, '0')
  const title = pick.title || `${LANES.find((lane) => lane.id === pick.lane)?.name ?? 'Lane'} reference`
  const steps = workshop.rebuild
  const brief = [
    `W${pad} · ${title}`,
    `Post: ${blockUrl(pick.id)}`,
    `Mechanism: ${workshop.move}`,
    '',
    'Rebuild it:',
    ...steps.map((step, index) => `${index + 1}. ${step}`),
    '',
    `Watch for: ${workshop.watch}`,
  ].join('\n')
  const facts = [
    pick.w && pick.h ? `${pick.w} × ${pick.h} source` : 'source size unknown',
    pick.clip ? '4.0 s cut' : workshop.still ? 'a still' : 'no clip',
    `added ${pick.added}`,
    `@${pick.by}`,
  ]

  /* The clock runs once and stops at the end, so the last frame can be read. */
  useEffect(() => {
    if (!playing) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const delta = Math.min(64, now - last)
      last = now
      const next = Math.min(duration, tRef.current + delta * speed)
      setT(next)
      if (next >= duration) {
        setPlaying(false)
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, speed, duration])

  /* Auto-save the timeline, so a workshop reopens where it was left. */
  useEffect(() => {
    const timer = window.setTimeout(() => saveTime(pick.id, t), 400)
    return () => window.clearTimeout(timer)
  }, [pick.id, t])

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    back.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        dismiss()
      } else if (event.key === 'Tab') {
        const nodes = [
          ...(panel.current?.querySelectorAll<HTMLElement>('button, [href], input, [type="range"]') ?? []),
        ].filter((node) => !node.hasAttribute('disabled'))
        if (!nodes.length) return
        const first = nodes[0]!
        const last = nodes[nodes.length - 1]!
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.body.style.overflow = overflow
      const card = document.querySelector<HTMLElement>(`[data-lab-workshop="${pick.id}"]`)
      ;(card ?? opener)?.focus?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose, pick.id])

  /*
    Slide back is the browser's own back gesture, which pops the sheet's history
    entry and returns to the workshop list. Handling the drag here as well would
    pop two entries and drop the lab page, so it is deliberately left alone.
    The guard keeps a double tap or a repeated Esc from closing twice.
  */
  const dismiss = () => {
    if (closing.current) return
    closing.current = true
    if (prefersReducedMotion()) {
      onClose()
      return
    }
    setLeaving(true)
    window.setTimeout(onClose, 190)
  }

  const writeTime = (ms: number) => {
    setPlaying(false)
    setT(Math.min(duration, Math.max(0, ms)))
  }

  const restart = () => {
    setT(0)
    setPlaying(true)
  }

  const togglePlay = () => {
    if (playing) {
      setPlaying(false)
      return
    }
    if (t >= duration - 1) setT(0)
    setPlaying(true)
  }

  const copy = async (what: 'steps' | 'brief') => {
    try {
      await navigator.clipboard.writeText(
        what === 'brief' ? brief : steps.map((step, index) => `${index + 1}. ${step}`).join('\n'),
      )
      setCopied(what)
      window.setTimeout(() => setCopied(null), 1800)
    } catch {
      setCopied('failed')
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-stretch justify-center sm:items-center sm:p-5">
      <div
        aria-hidden
        className="absolute inset-0 animate-fade bg-black/40 backdrop-blur-[3px]"
        onClick={dismiss}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="workshop-title"
        className="relative flex h-full w-full animate-pop flex-col overflow-y-auto bg-surface shadow-[var(--shadow-card-lift)] duration-200 ease-[var(--ease-out)] sm:h-auto sm:max-h-[calc(100dvh-40px)] sm:max-w-[1140px] sm:rounded-[16px]"
        style={{ transform: leaving ? 'translateX(100%)' : undefined, opacity: leaving ? 0.4 : undefined }}
      >
        <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-line bg-surface/95 px-4 py-2.5 backdrop-blur sm:px-6">
          <IconButton
            ref={back}
            label="Back to the workshops"
           
           
            onClick={dismiss}
            className="-ml-1.5"
          >
            <ArrowLeft size={18} />
          </IconButton>
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-faint">
              W{pad} · <span className="hidden sm:inline">workshop · </span>
              {DEMO_NAME[kind]}
            </p>
            <p id="workshop-title" className="truncate text-[14px] font-medium text-ink">
              {title}
            </p>
          </div>
          <a
            href={blockUrl(pick.id)}
            target="_blank"
            rel="noreferrer"
            className="ml-auto hidden min-h-10 shrink-0 items-center gap-1 rounded-[6px] px-2 text-[12.5px] text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink min-[380px]:flex sm:min-h-9"
          >
            Block
            <ArrowUpRight size={12} aria-hidden />
          </a>
        </header>

        <div className="grid gap-8 px-4 py-5 sm:px-6 sm:py-6 lg:grid-cols-[minmax(0,1fr)_372px] lg:gap-10">
          <div className="min-w-0">
            <section>
              <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-faint">The post · as posted</p>
              <div className="mt-2 flex items-center justify-center overflow-hidden rounded-[12px] bg-[#101010] ring-1 ring-black/10">
                {pick.clip ? (
                  <video
                    key={pick.id}
                    src={pick.clip}
                    poster={pick.poster}
                    autoPlay={!reduced && !workshop.still}
                    muted
                    loop
                    playsInline
                    className="max-h-[42dvh] w-auto max-w-full"
                  />
                ) : pick.poster ? (
                  <img src={pick.poster} alt="" className="max-h-[42dvh] w-auto max-w-full" />
                ) : (
                  <div className="w-full max-w-[420px]" style={{ aspectRatio: '4 / 3' }}>
                    <PostContent pick={pick} />
                  </div>
                )}
              </div>
              <p className="mt-2 text-[11.5px] leading-[1.5] text-faint">{facts.join(' · ')}</p>
            </section>

            <section className="mt-7">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-faint">
                  The demo · built from the post
                </p>
                <button
                  type="button"
                  aria-pressed={measures}
                  onClick={() => setMeasures((on) => !on)}
                  className={cx(
                    'flex min-h-10 items-center rounded-[6px] px-2 text-[11.5px] font-medium transition-colors sm:min-h-8',
                    measures ? 'bg-ink text-canvas' : 'text-ink-muted hover:bg-surface-2 hover:text-ink',
                  )}
                >
                  Measures
                </button>
              </div>
              <p className="mt-1 max-w-[62ch] text-[12.5px] leading-[1.5] text-ink-muted">
                A reconstruction of the move, not the original’s own timing: play it, slow it, step a frame, or drag
                its timeline.
              </p>

              <div className="mt-3">
                <WorkshopDemo
                  pick={pick}
                  workshop={workshop}
                  t={t}
                  duration={duration}
                  measures={measures}
                  setTime={writeTime}
                  restart={restart}
                />
              </div>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-1.5">
                <div className="flex items-center gap-1.5 sm:contents">
                  <IconButton
                    label={playing ? 'Pause the demo' : 'Play the demo'}
                   
                    onClick={togglePlay}
                  >
                    {playing ? <Pause size={14} /> : <Play size={14} />}
                  </IconButton>
                  <IconButton label="Play it again from the start" onClick={restart}>
                    <RotateCcw size={14} />
                  </IconButton>
                  <IconButton label="Step back a frame" onClick={() => writeTime(t - 1000 / 60)}>
                    <Minus size={14} />
                  </IconButton>
                  <IconButton label="Step forward a frame" onClick={() => writeTime(t + 1000 / 60)}>
                    <Plus size={14} />
                  </IconButton>
                  <span className="ml-auto shrink-0 text-[11.5px] tabular-nums text-ink-2">
                    {(t / 1000).toFixed(2)} s <span className="text-faint">/ {(duration / 1000).toFixed(2)} s</span>
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={duration}
                  step={1}
                  value={Math.round(t)}
                  onChange={(event) => writeTime(Number(event.target.value))}
                  aria-label="Scrub the demo"
                  className="h-10 w-full min-w-[96px] accent-[var(--color-control)] sm:h-4 sm:flex-1"
                />
                <div className="flex items-center gap-1">
                  {[1, 0.25, 0.1].map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={speed === option}
                      onClick={() => setSpeed(option)}
                      className={cx(
                        'min-h-10 min-w-10 rounded-[6px] px-2 text-[11.5px] font-medium tabular-nums transition-colors sm:min-h-8',
                        speed === option ? 'bg-ink text-canvas' : 'text-ink-muted hover:bg-surface-2 hover:text-ink',
                      )}
                    >
                      {option}×
                    </button>
                  ))}
                </div>
              </div>
              <p className="mt-2 text-[12px] text-faint sm:mt-2">
                {storage
                  ? 'Your settings and timeline are saved in this browser, so this workshop reopens where you left it.'
                  : 'Private mode: the demo works, but this browser will not remember your settings.'}
              </p>
            </section>
          </div>

          <aside className="min-w-0">
            <section>
              <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-faint">The workshop</h2>
              <dl className="mt-3 space-y-4">
                <div>
                  <dt className="text-[12.5px] font-medium text-ink">What you’re looking at</dt>
                  <dd className="mt-1 text-[14px] leading-[1.5] text-ink-2">{workshop.move}</dd>
                </div>
                <div>
                  <dt className="text-[12.5px] font-medium text-ink">Try this</dt>
                  <dd className="mt-1 text-[14px] leading-[1.5] text-ink-muted">{workshop.try}</dd>
                </div>
                <div>
                  <dt className="text-[12.5px] font-medium text-ink">Why it works</dt>
                  <dd className="mt-1 text-[14px] leading-[1.5] text-ink-muted">{workshop.why}</dd>
                </div>
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="text-[12.5px] font-medium text-ink">Rebuild it</dt>
                    <button
                      type="button"
                      onClick={() => void copy('steps')}
                      className="flex min-h-10 items-center gap-1 rounded-[5px] px-1.5 text-[11.5px] text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink sm:min-h-7"
                    >
                      {copied === 'steps' ? <Check size={12} aria-hidden /> : <Copy size={12} aria-hidden />}
                      {copied === 'steps' ? 'Copied' : copied === 'failed' ? 'Copy failed' : 'Copy'}
                    </button>
                  </div>
                  <dd className="mt-1.5">
                    <ol className="space-y-1.5">
                      {steps.map((step, index) => (
                        <li
                          key={step}
                          className="grid grid-cols-[18px_minmax(0,1fr)] gap-2 text-[14px] leading-[1.5] text-ink-2"
                        >
                          <span aria-hidden className="pt-px text-[11px] tabular-nums text-faint">
                            {index + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </dd>
                </div>
                <div>
                  <dt className="text-[12.5px] font-medium text-ink">Watch for</dt>
                  <dd className="mt-1 text-[14px] leading-[1.5] text-ink-muted">{workshop.watch}</dd>
                </div>
              </dl>
            </section>

            <section className="mt-8 rounded-[14px] bg-ink p-4 text-canvas">
              <p className="text-[10.5px] font-medium uppercase tracking-[0.16em] text-canvas/60">Take it with you</p>
              <h3 className="mt-1 text-[17px] font-medium tracking-[-0.02em]">The brief</h3>
              <p className="mt-1 text-[11.5px] leading-[1.4] text-canvas/60">
                W{pad} · {title}
              </p>
              <ol className="mt-3 space-y-1.5 text-[12.5px] leading-[1.45] text-canvas/85">
                {steps.map((step, index) => (
                  <li key={step} className="grid grid-cols-[14px_minmax(0,1fr)] gap-2">
                    <span aria-hidden className="tabular-nums text-canvas/60">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-[11.5px] leading-[1.45] text-canvas/60">Watch for: {workshop.watch}</p>
              <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-2">
                <button
                  type="button"
                  onClick={() => void copy('brief')}
                  className="flex min-h-10 items-center gap-1.5 rounded-[7px] bg-canvas px-3 text-[12.5px] font-medium text-ink transition-colors hover:bg-canvas/90 sm:min-h-9"
                >
                  {copied === 'brief' ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}
                  {copied === 'brief' ? 'Copied' : copied === 'failed' ? 'Copy failed' : 'Copy the brief'}
                </button>
                <a
                  href={blockUrl(pick.id)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-10 items-center gap-1 text-[12px] text-canvas/60 transition-colors hover:text-canvas sm:min-h-9"
                >
                  Block on Are.na
                  <ArrowUpRight size={11} aria-hidden />
                </a>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>,
    document.body,
  )
}

const timeKey = (id: number) => `lab:time:${id}`

function loadTime(id: number, duration: number): number {
  try {
    const raw = localStorage.getItem(timeKey(id))
    const value = raw ? Number(raw) : Number.NaN
    return Number.isFinite(value) ? Math.min(duration, Math.max(0, value)) : 0
  } catch {
    return 0
  }
}

function saveTime(id: number, ms: number) {
  try {
    localStorage.setItem(timeKey(id), String(Math.round(ms)))
  } catch {
    /* the demo still plays; it just cannot save */
  }
}
