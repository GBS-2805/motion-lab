import { useEffect, useRef, useState, type DragEvent } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, ArrowUpRight, Pause, Play, X } from 'lucide-react'

import { Button } from '../components/Button'
import { IconButton } from '../components/IconButton'
import {
  CADENCE,
  FINDINGS,
  LAB,
  LANES,
  MIX,
  OPEN,
  PICKS,
  RULES,
  WORKSHOPS,
  blockUrl,
  type Lane,
  type Pick,
  type Workshop,
} from '../lab'
import { cx, prefersReducedMotion } from '../lib/cx'
import { navigate } from '../lib/router'
import { bootTheme, setTheme, subscribeTheme } from '../lib/theme'
import { ITEMS, type StudioItem } from '../studio'
import { newBlock, type StudioBlock } from '../lib/studio'
import { DEMO_NAME } from './workshop/Demos'
import { WorkshopPanel } from './workshop/WorkshopPanel'
import { Catalogue } from './studio/Catalogue'
import { Editor as StudioEditor } from './studio/Editor'

type View = 'collection' | 'workshops' | 'plan' | 'catalogue' | 'editor' | 'preview'

const laneOf = (id: Lane['id']) => LANES.find((l) => l.id === id)!

/* PICKS never change at runtime, so count once and share it with the plan. */
const LANE_COUNTS = new Map<Lane['id'], number>()
for (const p of PICKS) LANE_COUNTS.set(p.lane, (LANE_COUNTS.get(p.lane) ?? 0) + 1)

const KEPT = PICKS.length
const CLIPS = PICKS.filter((p) => p.clip).length
const WORKSHOP_BY_ID = new Map<number, Workshop>(WORKSHOPS.map((w) => [w.id, w]))
const PICK_NUMBER = new Map(PICKS.map((p, i) => [p.id, i + 1]))

const FUNNEL = [
  { label: 'Posts read', value: LAB.read },
  { label: 'Carrying motion', value: LAB.moving },
  { label: 'Kept for the lab', value: KEPT },
]

const fmt = (n: number) => n.toLocaleString('en-US')

/* A workshop can be linked directly: /lab?w=<block id>. */
const workshopParam = () => {
  const id = Number(new URLSearchParams(location.search).get('w'))
  return Number.isFinite(id) && PICKS.some((p) => p.id === id) ? id : null
}

const savedView = (bench: boolean): View | null => {
  try {
    const saved = sessionStorage.getItem('lab:view')
    /* The bench deck is the visual gate's surface only; a visitor's stored
       'editor' tab belongs to Ink Studio now, so it is not restored here. */
    if (saved === 'editor' && !bench) return 'collection'
    if (saved === 'collection' || saved === 'workshops' || saved === 'plan' || saved === 'catalogue' || saved === 'editor' || saved === 'preview') return saved
  } catch {
    /* no stored tab */
  }
  return null
}

const savedScroll = () => {
  try {
    return Number(sessionStorage.getItem('lab:scroll') ?? '0') || 0
  } catch {
    return 0
  }
}

const fmtDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })

/**
 * The Motion Lab channel: the curated channel view (a masonry block grid with
 * real clips) and the plan that produced it. Blocks link back to Are.na.
 */
export function LabPage() {
  const embedded = new URLSearchParams(location.search).get('preview') === 'phone'
  /*
    The editor is Ink Studio, at /studio: the Editor tab and “Add to editor”
    hand over to it. The bench in src/app/studio/Editor.tsx stays as the
    fidelity harness `npm run visual` measures, reachable at /lab?bench=1, so
    the gate keeps a surface where blocks are dropped one by one.
  */
  const bench = new URLSearchParams(location.search).get('bench') === '1'
  const [view, setView] = useState<View>(() => (embedded ? 'collection' : (savedView(bench) ?? (workshopParam() ? 'workshops' : 'collection'))))
  const [phoneView, setPhoneView] = useState<Exclude<View, 'preview'>>(() =>
    view === 'preview' ? 'collection' : (view as Exclude<View, 'preview'>),
  )
  const [lane, setLane] = useState<Lane['id'] | 'all'>('all')
  const [openId, setOpenId] = useState<number | null>(null)
  const [workshopId, setWorkshopId] = useState<number | null>(workshopParam)
  const [deck, setDeck] = useState<StudioBlock[]>([])
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null)
  /* bootTheme() is the same answer the head script painted before first paint:
     a stored choice wins, and a fresh Android shell opens dark. Reading the
     system here instead would repaint a fresh app light on mount. */
  const [dark, setDark] = useState(() => bootTheme() === 'dark')

  /* Set once the workshop has a list entry pushed under it (see below). */
  const guarded = useRef(false)
  /* The tab rail scrolls on a phone. Keep the active tab in view, so a
     switch never leaves half a label cut at the rail's edge. */
  const tabRail = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const rail = tabRail.current
    if (!rail) return
    const btn = rail.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!btn) return
    const left = btn.offsetLeft
    const right = left + btn.offsetWidth
    const pad = 8
    if (left - pad < rail.scrollLeft) rail.scrollTo({ left: Math.max(0, left - pad), behavior: 'smooth' })
    else if (right + pad > rail.scrollLeft + rail.clientWidth) {
      rail.scrollTo({ left: right + pad - rail.clientWidth, behavior: 'smooth' })
    }
  }, [view])

  const picks = lane === 'all' ? PICKS : PICKS.filter((p) => p.lane === lane)
  const active = PICKS.find((p) => p.id === openId) ?? null
  const workshopPick = workshopId === null ? null : (PICKS.find((p) => p.id === workshopId) ?? null)
  const workshop = workshopPick ? WORKSHOP_BY_ID.get(workshopPick.id) : undefined

  useEffect(() => {
    if (view !== 'preview') setPhoneView(view)
  }, [view])

  useEffect(() => {
    document.title =
      view === 'plan'
        ? `The plan — ${LAB.title}`
        : view === 'workshops'
          ? `Workshops — ${LAB.title}`
          : view === 'catalogue'
            ? `Catalogue — ${LAB.title}`
            : view === 'editor'
              ? `Editor — ${LAB.title}`
              : view === 'preview'
                ? `Phone — ${LAB.title}`
                : `${LAB.title} — Inspo`
  }, [view])

  useEffect(() => {
    setTheme(dark ? 'dark' : 'light')
  }, [dark])

  /* The site bar's switch is the other half of this one. */
  useEffect(() => subscribeTheme((next) => setDark(next === 'dark')), [])

  useEffect(() => {
    if (!embedded) return
    const onMessage = (event: MessageEvent<{ type?: string; view?: View; deck?: StudioBlock[]; selected?: string | null }>) => {
      if (event.origin !== location.origin) return
      if (event.data?.type !== 'motion-lab:sync') return
      if (event.data.view && event.data.view !== 'preview') {
        setView(event.data.view)
        atTop()
      }
      if (Array.isArray(event.data.deck)) setDeck(event.data.deck)
      setSelectedBlockId(typeof event.data.selected === 'string' ? event.data.selected : null)
    }
    const announce = () => window.parent.postMessage({ type: 'motion-lab:ready' }, location.origin)
    window.addEventListener('message', onMessage)
    announce()
    return () => window.removeEventListener('message', onMessage)
  }, [embedded])

  /*
    Back closes the workshop and returns to this page, never out of it.

    A workshop opened from the list has the list's own page right behind it,
    so the workshop is one history entry and back lands on that page. A
    workshop that is the tab's first entry — a deep link, or the preview
    panel opening at that URL — has nothing behind it, so its back gesture
    would pop straight out of the site. Only those get a list entry pushed
    under them here, in this same document, which the handler below shows.
  */
  useEffect(() => {
    if (workshopId === null || guarded.current) return
    guarded.current = true
    const id = workshopId
    const state = history.state as { labWorkshop?: number; labFromList?: boolean } | null
    let fromList = false
    try {
      fromList = sessionStorage.getItem('lab:fromList') === String(id)
      sessionStorage.removeItem('lab:fromList')
    } catch {
      /* the entry behind is the test, not this note */
    }
    /* One entry: the page behind is this list, so back returns to it. */
    if (fromList || state?.labFromList) {
      history.replaceState({ labWorkshop: id, labFromList: true }, '', location.href)
      return
    }
    /* A reload of a guarded workshop already has its list entry under it. */
    if (state?.labWorkshop === id) return
    history.replaceState(null, '', '/lab')
    history.pushState({ labWorkshop: id }, '', `/lab?w=${id}`)
  }, [workshopId])

  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      const id = (event.state as { labWorkshop?: number } | null)?.labWorkshop
      const next = typeof id === 'number' && PICKS.some((p) => p.id === id) ? id : null
      setWorkshopId(next)
      /* The entry under a workshop stands in for the list page. */
      if (next === null && location.search) history.replaceState(null, '', '/lab')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  /* The list keeps its tab and place, so coming back lands where you left. */
  useEffect(() => {
    try {
      sessionStorage.setItem('lab:view', view)
    } catch {
      /* the tab still works for this visit */
    }
  }, [view])

  useEffect(() => {
    if (workshopId !== null) return
    const y = savedScroll()
    let cancelled = false
    /* Our place wins over the browser's own idea of where the page was. */
    const browserPlace = history.scrollRestoration
    history.scrollRestoration = 'manual'
    const restore = (place: number) => {
      if (!cancelled) window.scrollTo(0, place)
    }
    /* Wait for the cards to paint, or the page clamps the place to the top. */
    if (y > 0) {
      requestAnimationFrame(() => requestAnimationFrame(() => restore(y)))
      window.setTimeout(() => restore(y), 180)
    }
    /*
      Closing a workshop opened from here brings this page back from the
      browser's cache with its state — tab and cards — still in place. That
      does not run this effect again, so the place it was left at is put back
      on the way in.
    */
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      const place = savedScroll()
      requestAnimationFrame(() => requestAnimationFrame(() => restore(place)))
      window.setTimeout(() => restore(place), 180)
    }
    const onScroll = () => {
      try {
        sessionStorage.setItem('lab:scroll', String(window.scrollY))
      } catch {
        /* place is not remembered */
      }
    }
    window.addEventListener('pageshow', onPageShow)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelled = true
      history.scrollRestoration = browserPlace
      window.removeEventListener('pageshow', onPageShow)
      window.removeEventListener('scroll', onScroll)
    }
  }, [workshopId])

  /*
    A workshop is a page of its own, so the platform's back gesture and the
    arrow both go back to the list: the entry its guard pushed is the list,
    and the list remembers the tab and place it was left at.
  */
  const openWorkshop = (id: number) => {
    try {
      sessionStorage.setItem('lab:fromList', String(id))
      sessionStorage.setItem('lab:scroll', String(window.scrollY))
    } catch {
      /* the workshop page still opens */
    }
    location.assign(`/lab?w=${id}`)
  }

  const closeWorkshop = () => {
    if (guarded.current) {
      history.back()
      return
    }
    setWorkshopId(null)
    if (location.search) history.replaceState(null, '', '/lab')
  }

  /*
    Jump instead of gliding. A smooth scroll is cancelled when the view it is
    heading for swaps in (and by a thumb resting on the glass), which opened
    the next view part-way down the page with its title scrolled up behind the
    sticky bar. Set the place now, then once more after the view has painted.
  */
  const atTop = () => {
    window.scrollTo(0, 0)
    requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, 0)))
  }

  const showLane = (id: Lane['id']) => {
    setLane(id)
    setView('collection')
    atTop()
  }

  const showView = (next: View) => {
    setView(next)
    atTop()
  }

  const addBlock = (item: StudioItem) => {
    if (!bench) {
      /* Adding a block opens the editor it will be edited in. */
      navigate('/studio')
      return
    }
    setDeck((current) => [...current, newBlock(item, current.length)])
    setView('editor')
    /* Adding a block is a jump to the Editor: land on its title, not part-way
       down the page it was opened from. */
    atTop()
  }

  const dropOnEditor = (event: DragEvent<HTMLButtonElement>) => {
    if (!event.dataTransfer.types.includes('application/x-studio-item')) return
    event.preventDefault()
    if (!bench) {
      navigate('/studio')
      return
    }
    const id = event.dataTransfer.getData('application/x-studio-item')
    const item = ITEMS.find((entry) => entry.id === id)
    if (!item) return
    addBlock(item)
  }

  const keptShare = (KEPT / LAB.read) * 100
  const cutShare = ((LAB.moving - KEPT) / LAB.read) * 100

  return (
    <div className="dot-grid min-h-dvh">

      <main className="mx-auto max-w-[1280px] px-4 pb-24 sm:px-6">
        <section className="animate-rise pt-8 sm:pt-10">
          <p className="text-[11.5px] font-medium uppercase tracking-[0.14em] text-faint">
            Curated channel · forked from @{LAB.owner}’s {LAB.channel}
          </p>
          <h1 className="mt-2.5 text-[clamp(40px,7vw,62px)] font-medium leading-[0.95] tracking-[-0.045em] text-ink">
            {LAB.title}
          </h1>
          <p className="mt-3 max-w-[60ch] text-[16px] leading-[1.5] text-ink-2 sm:text-[17px]">{LAB.tagline}</p>

          <div className="mt-7 flex flex-wrap items-end gap-x-10 gap-y-4">
            {FUNNEL.map((step) => (
              <div key={step.label}>
                <div className="text-[24px] font-medium leading-none tracking-[-0.035em] tabular-nums text-ink">
                  {fmt(step.value)}
                </div>
                <div className="mt-1.5 text-[13px] text-ink-muted">{step.label}</div>
              </div>
            ))}
            <p className="text-[12.5px] text-faint sm:ml-auto sm:text-right">
              {CLIPS} clips · last read {LAB.updated}
            </p>
          </div>

          <div
            role="img"
            aria-label={`${fmt(KEPT)} blocks kept, ${fmt(LAB.moving - KEPT)} moving but cut, ${fmt(LAB.read - LAB.moving)} stills, links and files`}
            className="mt-5 flex h-[6px] overflow-hidden rounded-full bg-surface-3"
          >
            <span className="h-full bg-ink" style={{ width: `${keptShare}%` }} />
            <span className="h-full bg-ink/25" style={{ width: `${cutShare}%` }} />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px] text-ink-muted">
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="size-2 rounded-[2px] bg-ink" /> kept here
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="size-2 rounded-[2px] bg-ink/25" /> moving, cut
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="size-2 rounded-[2px] bg-surface-3 ring-1 ring-line-strong" /> stills, links, files
            </span>
          </div>
        </section>

        {/* The bar tiles under the 57px site header: top-14 (56px) left a 1px
            seam the page showed through. The fill is opaque, so a scrolled
            card never tints the labels. */}
        <div data-gate-chrome className="sticky top-[57px] z-20 mt-8 flex items-end justify-between gap-4 border-b border-line bg-canvas">
          <div ref={tabRail} role="group" aria-label="Channel views" className="no-scrollbar -mx-1 flex min-w-0 flex-1 gap-0.5 overflow-x-auto px-1 sm:gap-1">
            {(
              [
                ['collection', `Collection`],
                ['catalogue', 'Catalogue'],
                /* The editor is the studio now, in the bar above. The bench
                   keeps its tab only for the visual gate's own surface. */
                ...(bench ? ([['editor', 'Editor']] as const) : []),
                ['preview', 'Phone'],
                ['workshops', 'Workshops'],
                ['plan', 'The plan'],
              ] as const
            )
              .filter(([id]) => !embedded || id !== 'preview')
              .map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={view === id}
                onClick={() => (id === 'editor' && !bench ? navigate('/studio') : showView(id))}
                {...(id === 'editor'
                  ? {
                      'data-drop-editor': '',
                      onDragOver: (event: DragEvent<HTMLButtonElement>) => {
                        if (!event.dataTransfer.types.includes('application/x-studio-item')) return
                        event.preventDefault()
                        event.dataTransfer.dropEffect = 'copy'
                      },
                      onDrop: dropOnEditor,
                    }
                  : {})}
                className={cx(
                  '-mb-px flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap border-b-2 px-1 text-[12.5px] font-medium transition-colors sm:gap-2 sm:px-2.5 sm:text-[14px]',
                  view === id
                    ? 'border-ink text-ink'
                    : 'border-transparent text-ink-muted hover:border-line-strong hover:text-ink-2',
                )}
              >
                {label}
                {id === 'collection' && (
                  <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[11px] tabular-nums text-ink-muted">{KEPT}</span>
                )}
              </button>
            ))}
          </div>
          <p className="hidden pb-3 text-[12.5px] text-ink-muted sm:block">
            {view === 'collection'
              ? lane === 'all'
                ? `${KEPT} blocks, one per judgement`
                : `${picks.length} in ${laneOf(lane).name}`
              : view === 'workshops'
                ? `${KEPT} workshops, one per kept block`
                : view === 'catalogue'
                  ? `${ITEMS.length} atoms and blocks, four ecosystems`
                  : view === 'editor'
                    ? `${deck.length} ${deck.length === 1 ? 'block' : 'blocks'} on the bench`
                    : view === 'preview'
                      ? 'The real /lab at phone width'
                      : 'How the cut was made'}
          </p>
        </div>

        {view === 'preview' ? (
          <PhonePreview view={phoneView} deck={deck} selected={selectedBlockId} />
        ) : view === 'collection' ? (
          <div className="animate-fade">
            <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
              <Chip active={lane === 'all'} onClick={() => setLane('all')} label="Everything" count={PICKS.length} />
              {LANES.map((l) => (
                <Chip
                  key={l.id}
                  active={lane === l.id}
                  onClick={() => setLane(l.id)}
                  label={l.name}
                  count={LANE_COUNTS.get(l.id) ?? 0}
                />
              ))}
            </div>

            {picks.length ? (
              <ul className="mt-5 columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4">
                {picks.map((p) => (
                  <li key={p.id} className="mb-4 break-inside-avoid">
                    <PickCard pick={p} onOpen={() => setOpenId(p.id)} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-10 text-[14px] text-ink-muted">Nothing in this lane yet.</p>
            )}
          </div>
        ) : view === 'catalogue' ? (
          <Catalogue onAdd={addBlock} />
        ) : view === 'editor' ? (
          <StudioEditor
            blocks={deck}
            onChange={setDeck}
            onAdd={addBlock}
            onBrowse={() => {
              setView('catalogue')
              atTop()
            }}
            selectedId={selectedBlockId}
            onSelect={setSelectedBlockId}
          />
        ) : view === 'plan' ? (
          <Plan counts={LANE_COUNTS} onSeeLane={showLane} />
        ) : (
          <Workshops onOpen={openWorkshop} />
        )}
      </main>

      <footer className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-6 text-[12.5px] text-ink-muted sm:px-6">
        <span>
          {fmt(LAB.read)} posts read · {KEPT} kept · clips are 4-second cuts of the originals
        </span>
        <a
          href={LAB.url}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-10 items-center gap-1 rounded-[6px] px-2 underline-offset-2 hover:text-ink hover:underline"
        >
          ui research [intake] on Are.na
          <ArrowUpRight size={12} aria-hidden />
        </a>
      </footer>

      {active && (
        <BlockSheet
          pick={active}
          onClose={() => setOpenId(null)}
          onWorkshop={
            WORKSHOP_BY_ID.has(active.id)
              ? () => {
                  setOpenId(null)
                  openWorkshop(active.id)
                }
              : undefined
          }
        />
      )}
      {workshopPick && workshop && (
        <WorkshopPanel
          pick={workshopPick}
          workshop={workshop}
          number={PICK_NUMBER.get(workshopPick.id) ?? 0}
          onClose={closeWorkshop}
        />
      )}
    </div>
  )
}

function PhonePreview({ view, deck, selected }: { view: Exclude<View, 'preview'>; deck: StudioBlock[]; selected: string | null }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const send = () => {
    frame.current?.contentWindow?.postMessage(
      { type: 'motion-lab:sync', view, deck, selected },
      location.origin,
    )
  }
  useEffect(() => {
    const onMessage = (event: MessageEvent<{ type?: string }>) => {
      if (event.origin === location.origin && event.data?.type === 'motion-lab:ready') send()
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [view, deck, selected])
  return (
    <div className="animate-fade mx-auto mt-6 w-full max-w-[390px]">
      <div className="relative aspect-[390/844] w-full overflow-hidden rounded-[34px] border-[5px] border-ink bg-canvas shadow-[var(--shadow-card-lift)]">
        <iframe
          ref={frame}
          title="Motion Lab phone preview"
          src="/lab?preview=phone"
          className="absolute inset-0 h-full w-full border-0 bg-canvas"
        />
      </div>
      <p className="mt-2 text-center text-[11.5px] text-faint">
        The real /lab from the Vite dev server, mirroring this tab and its selected block.
      </p>
    </div>
  )
}

function Chip({ active, label, count, onClick }: { active: boolean; label: string; count: number; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        'flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors sm:h-8',
        active ? 'bg-ink text-canvas' : 'bg-surface text-ink-2 ring-1 ring-inset ring-line-strong hover:bg-surface-2',
      )}
    >
      {label}
      <span className={cx('tabular-nums', active ? 'text-canvas/60' : 'text-faint')}>{count}</span>
    </button>
  )
}

function PickCard({ pick, onOpen }: { pick: Pick; onOpen: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const lane = laneOf(pick.lane)
  const label = pick.title || `${pick.type} in ${lane.name}`

  const start = () => {
    const v = video.current
    if (!v || prefersReducedMotion()) return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    void v.play().catch(() => {})
  }
  const stop = () => {
    const v = video.current
    if (!v) return
    v.pause()
    try {
      v.currentTime = 0
    } catch {
      /* the element may not be seekable yet */
    }
  }

  return (
    <button
      type="button"
      data-lab-card={pick.id}
      onClick={onOpen}
      onPointerEnter={start}
      onPointerLeave={stop}
      onFocus={start}
      onBlur={stop}
      aria-label={`Open ${label}`}
      className="group relative block w-full overflow-hidden rounded-[var(--radius-card)] bg-surface text-left shadow-[var(--shadow-card)] ring-1 ring-black/[0.05] transition-[transform,box-shadow] duration-200 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-lift)] focus-visible:-translate-y-0.5"
    >
      {pick.poster ? (
        <span
          className="relative block overflow-hidden bg-surface-2"
          style={pick.w && pick.h ? { aspectRatio: `${pick.w} / ${pick.h}` } : undefined}
        >
          {pick.clip ? (
            <video
              ref={video}
              src={pick.clip}
              poster={pick.poster}
              muted
              loop
              playsInline
              preload="none"
              aria-hidden
              tabIndex={-1}
              className="pointer-events-none h-full w-full object-cover"
            />
          ) : (
            <img src={pick.poster} alt="" loading="lazy" className="h-full w-full object-cover" />
          )}
        </span>
      ) : (
        <span className="flex min-h-[152px] flex-col justify-between gap-5 p-4">
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-faint">
            {pick.type}
            {pick.host ? ` · ${pick.host}` : ''}
          </span>
          <span className="text-[15px] leading-[1.32] tracking-[-0.01em] text-ink">{pick.title || lane.name}</span>
          <span className="text-[11px] uppercase tracking-[0.12em] text-faint">{lane.name}</span>
        </span>
      )}

      {pick.poster && (
        <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-3 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
          <span className="min-w-0">
            <span className="block truncate text-[12.5px] font-medium text-white">{pick.title || lane.name}</span>
            <span className="block truncate text-[11.5px] text-white/70">
              {[pick.host, `@${pick.by}`].filter(Boolean).join(' · ')}
            </span>
          </span>
          {pick.clip && (
            <span className="shrink-0 rounded-full bg-white/15 px-1.5 py-0.5 text-[9.5px] font-medium uppercase tracking-[0.1em] text-white/90">
              clip
            </span>
          )}
        </span>
      )}
    </button>
  )
}

function Workshops({ onOpen }: { onOpen: (id: number) => void }) {
  return (
    <div className="animate-fade max-w-[940px]">
      <p className="mt-5 max-w-[64ch] text-[14.5px] leading-[1.55] text-ink-muted">
        Every kept post as a workshop: open one and the post’s own mechanism runs as a demo you can play, slow
        down, frame-step and scrub, with the numbers measured on the spot. Under it, the rebuild steps and a brief
        you copy. The clip is the reference; the workshop is what you do next.
      </p>

      {LANES.map((lane) => {
        const entries = PICKS.filter((pick) => pick.lane === lane.id)
        if (!entries.length) return null
        return (
          <section key={lane.id} className="mt-9">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-2">
              <h2 className="text-[11.5px] font-medium uppercase tracking-[0.16em] text-faint">{lane.name}</h2>
              <p className="text-[12px] tabular-nums text-faint">
                {entries.length} {entries.length === 1 ? 'workshop' : 'workshops'}
              </p>
            </div>
            <ol className="mt-1 divide-y divide-line">
              {entries.map((pick) => (
                <WorkshopCard key={pick.id} pick={pick} lane={lane} onOpen={() => onOpen(pick.id)} />
              ))}
            </ol>
          </section>
        )
      })}
    </div>
  )
}

function WorkshopCard({ pick, lane, onOpen }: { pick: Pick; lane: Lane; onOpen: () => void }) {
  const workshop = WORKSHOP_BY_ID.get(pick.id)
  if (!workshop) return null
  const number = String(PICK_NUMBER.get(pick.id) ?? 0).padStart(2, '0')
  const title = pick.title || `${lane.name} reference`

  return (
    <li className="grid grid-cols-[76px_minmax(0,1fr)] items-center gap-4 py-4 sm:grid-cols-[104px_minmax(0,1fr)_auto] sm:gap-5 sm:py-5">
      <button
        type="button"
        data-lab-workshop={pick.id}
        onClick={onOpen}
        aria-label={`Open workshop W${number}: ${title}`}
        className="block w-full overflow-hidden rounded-[9px] bg-surface-2 text-left ring-1 ring-black/[0.06] transition-shadow duration-150 hover:shadow-[var(--shadow-card)]"
      >
        <span className="block aspect-[4/3]">
          {pick.poster ? (
            <img src={pick.poster} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full w-full items-center justify-center px-2 text-[9.5px] font-medium uppercase tracking-[0.12em] text-faint">
              {pick.type}
            </span>
          )}
        </span>
      </button>

      <div className="min-w-0">
        <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-faint">
          W{number} · {DEMO_NAME[workshop.demo]}
        </p>
        <h3 className="mt-1 truncate text-[16px] font-medium tracking-[-0.02em] text-ink sm:text-[17px]">{title}</h3>
        <p className="mt-1 text-[13px] leading-[1.45] text-ink-muted">{workshop.move}</p>
        <p className="mt-1 text-[11px] text-faint">
          {pick.type} by @{pick.by} · live demo, then rebuild it
        </p>
      </div>

      <Button
        size="sm"
        variant="secondary"
        onClick={onOpen}
        iconRight={<ArrowUpRight size={13} aria-hidden />}
        className="col-start-2 justify-self-start sm:col-start-auto sm:justify-self-end"
      >
        Open the workshop
      </Button>
    </li>
  )
}

function Plan({ counts, onSeeLane }: { counts: Map<Lane['id'], number>; onSeeLane: (id: Lane['id']) => void }) {
  const maxMix = Math.max(...MIX.map((m) => m.count))
  return (
    <div className="animate-fade max-w-[980px]">
      <section className="mt-10">
        <h2 className="text-[11.5px] font-medium uppercase tracking-[0.16em] text-faint">What the intake is</h2>
        <ul className="mt-5 grid gap-x-8 gap-y-7 sm:grid-cols-2">
          {FINDINGS.map((f) => (
            <li key={f.label}>
              <p className="text-[38px] font-medium leading-none tracking-[-0.045em] tabular-nums text-ink">{f.figure}</p>
              <p className="mt-2 text-[14px] font-medium tracking-[-0.01em] text-ink">{f.label}</p>
              <p className="mt-1.5 text-[14px] leading-[1.5] text-ink-muted">{f.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-12">
        <h2 className="text-[11.5px] font-medium uppercase tracking-[0.16em] text-faint">The mix</h2>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {MIX.map((m) => (
            <li key={m.type} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[190px_minmax(0,1fr)_auto]">
              <span className="text-[14px] font-medium text-ink">{m.type}</span>
              <span className="col-span-2 flex items-center gap-3 sm:col-span-1">
                <span aria-hidden className="hidden h-[5px] w-full max-w-[260px] overflow-hidden rounded-full bg-surface-3 sm:block">
                  <span className="block h-full bg-ink/35" style={{ width: `${(m.count / maxMix) * 100}%` }} />
                </span>
                <span className="text-[12.5px] leading-[1.4] text-ink-muted">{m.note}</span>
              </span>
              <span className="justify-self-end text-[14px] tabular-nums text-ink-2">{fmt(m.count)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-[11.5px] font-medium uppercase tracking-[0.16em] text-faint">Seven lanes</h2>
          <p className="text-[12.5px] text-ink-muted">Block counts are this cut; “mention” counts are the intake’s own text.</p>
        </div>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {LANES.map((l) => {
            const count = counts.get(l.id) ?? 0
            return (
              <li key={l.id} className="flex flex-col rounded-[var(--radius-panel)] bg-surface p-4 shadow-[var(--shadow-card)] ring-1 ring-black/[0.05]">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-[15px] font-medium tracking-[-0.01em] text-ink">{l.name}</h3>
                  <span className="text-[12px] tabular-nums text-faint">{count} kept</span>
                </div>
                <p className="mt-1.5 text-[13.5px] leading-[1.45] text-ink-muted">{l.blurb}</p>
                <p className="mt-3 text-[13px] leading-[1.45] text-ink-2">
                  <span className="text-faint">Test · </span>
                  {l.test}
                </p>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5">
                  <span className="text-[12px] text-faint">
                    {l.mentions ? `${l.mentions} posts mention it` : 'no lane yet'}
                  </span>
                  <button
                    type="button"
                    disabled={!count}
                    onClick={() => onSeeLane(l.id)}
                    className="flex min-h-10 items-center gap-1 rounded-[6px] px-1.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-black/[0.05] disabled:opacity-40 sm:min-h-8"
                  >
                    View lane
                    <ArrowRight size={12} aria-hidden />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <section className="mt-12">
        <h2 className="text-[11.5px] font-medium uppercase tracking-[0.16em] text-faint">House rules</h2>
        <ol className="mt-4 space-y-4">
          {RULES.map((r, i) => (
            <li key={r.title} className="grid grid-cols-[26px_minmax(0,1fr)] gap-3">
              <span className="pt-0.5 text-[12px] tabular-nums text-faint">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <p className="text-[14px] font-medium tracking-[-0.01em] text-ink">{r.title}</p>
                <p className="mt-0.5 text-[14px] leading-[1.5] text-ink-muted">{r.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-12">
        <h2 className="text-[11.5px] font-medium uppercase tracking-[0.16em] text-faint">Cadence</h2>
        <dl className="mt-3 divide-y divide-line border-y border-line">
          {CADENCE.map((c) => (
            <div key={c.when} className="grid gap-1 py-3 sm:grid-cols-[170px_minmax(0,1fr)] sm:gap-4">
              <dt className="text-[13px] font-medium text-ink">{c.when}</dt>
              <dd className="text-[13.5px] leading-[1.5] text-ink-muted">{c.what}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-12">
        <h2 className="text-[11.5px] font-medium uppercase tracking-[0.16em] text-faint">Still open</h2>
        <ul className="mt-3 space-y-2.5">
          {OPEN.map((q) => (
            <li key={q} className="border-l-2 border-line-strong pl-3 text-[14px] leading-[1.5] text-ink-2">
              {q}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function BlockSheet({
  pick,
  onClose,
  onWorkshop,
}: {
  pick: Pick
  onClose: () => void
  onWorkshop?: () => void
}) {
  const panel = useRef<HTMLDivElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const clip = useRef<HTMLVideoElement>(null)
  const lane = laneOf(pick.lane)
  const reduced = prefersReducedMotion()
  const [playing, setPlaying] = useState(!reduced)

  useEffect(() => {
    const v = clip.current
    if (!v) return
    if (!playing) {
      v.pause()
      return
    }
    void v.play().catch(() => setPlaying(false))
  }, [playing])

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    close.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      } else if (e.key === 'Tab') {
        const els = [...(panel.current?.querySelectorAll<HTMLElement>('button, [href], video[controls]') ?? [])].filter(
          (n) => !n.hasAttribute('disabled'),
        )
        if (!els.length) return
        const first = els[0]!
        const last = els[els.length - 1]!
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.body.style.overflow = overflow
      const card = document.querySelector<HTMLElement>(`[data-lab-card="${pick.id}"]`)
      const target = card ?? opener
      target?.focus?.()
    }
  }, [onClose, pick.id])

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-stretch justify-center sm:items-center sm:p-6">
      <div aria-hidden className="absolute inset-0 animate-fade bg-black/40 backdrop-blur-[3px]" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lab-sheet-title"
        className="relative flex h-full w-full animate-pop flex-col overflow-hidden bg-surface shadow-[var(--shadow-card-lift)] sm:h-auto sm:max-h-[calc(100dvh-48px)] sm:max-w-[1040px] sm:flex-row sm:rounded-[16px]"
      >
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#101010] p-3 sm:p-6">
          {pick.clip ? (
            <div className="relative max-h-full">
              <video
                ref={clip}
                key={pick.id}
                src={pick.clip}
                poster={pick.poster}
                muted
                loop
                playsInline
                autoPlay={playing}
                controls={false}
                className="max-h-full w-auto max-w-full rounded-[8px] object-contain sm:max-h-[74dvh]"
              />
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-pressed={playing}
                aria-label={playing ? 'Pause the clip' : 'Play the clip'}
                className="absolute bottom-2 left-2 flex size-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75"
              >
                {playing ? <Pause size={15} /> : <Play size={15} className="fill-current" />}
              </button>
            </div>
          ) : pick.poster ? (
            <img src={pick.poster} alt="" className="max-h-full w-auto max-w-full rounded-[8px] object-contain sm:max-h-[74dvh]" />
          ) : (
            <p className="max-w-[46ch] p-6 text-[22px] leading-[1.35] tracking-[-0.02em] text-white">{pick.title || lane.name}</p>
          )}
        </div>

        <aside className="no-scrollbar w-full shrink-0 overflow-y-auto border-line p-5 sm:w-[332px] sm:border-l">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.1em] text-ink-2">
                {pick.type}
              </span>
              <span className="rounded-full px-2 py-0.5 text-[11px] font-medium text-ink-2 ring-1 ring-inset ring-line-strong">{lane.name}</span>
            </div>
            <IconButton ref={close} label="Close block" onClick={onClose} className="-mr-1.5 -mt-1">
              <X size={17} />
            </IconButton>
          </div>

          <h2 id="lab-sheet-title" className="mt-4 text-[21px] font-medium leading-[1.25] tracking-[-0.02em] text-ink">
            {pick.title || `Untitled ${pick.type.toLowerCase()}`}
          </h2>
          {pick.host && <p className="mt-1 text-[13px] text-ink-muted">{pick.host}</p>}

          {pick.note && (
            <div className="mt-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-faint">Note on the block</p>
              <p className="mt-1.5 text-[14px] leading-[1.5] text-ink-2">{pick.note}</p>
            </div>
          )}

          <div className="mt-4 rounded-[10px] bg-surface-2 p-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-faint">Lane test</p>
            <p className="mt-1 text-[13.5px] leading-[1.45] text-ink-2">{lane.test}</p>
          </div>

          <dl className="mt-5 space-y-2 border-t border-line pt-4 text-[13px]">
            <div className="flex justify-between gap-3">
              <dt className="text-faint">Added</dt>
              <dd className="text-ink-2">{fmtDate(pick.added)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-faint">Added by</dt>
              <dd className="truncate text-ink-2">@{pick.by}</dd>
            </div>
            {pick.source && (
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-faint">Source</dt>
                <dd className="min-w-0 truncate text-right">
                  <a
                    href={pick.source}
                    target="_blank"
                    rel="noreferrer"
                    className="text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink"
                  >
                    {pick.host || 'open'}
                  </a>
                </dd>
              </div>
            )}
          </dl>

          <div className="mt-5 flex flex-col gap-1.5">
            {onWorkshop && (
              <button
                type="button"
                onClick={onWorkshop}
                className="flex min-h-10 items-center justify-between gap-2 rounded-[8px] bg-ink px-3 text-[13px] font-medium text-canvas transition-colors hover:bg-ink/85"
              >
                Open the workshop
                <ArrowRight size={14} aria-hidden />
              </button>
            )}
            <a
              href={blockUrl(pick.id)}
              target="_blank"
              rel="noreferrer"
              className={cx(
                'flex min-h-10 items-center justify-between gap-2 rounded-[8px] px-3 text-[13px] font-medium transition-colors',
                onWorkshop
                  ? 'text-ink ring-1 ring-inset ring-line-strong hover:bg-surface-2'
                  : 'bg-ink text-canvas hover:bg-ink/85',
              )}
            >
              View on Are.na
              <ArrowUpRight size={14} aria-hidden />
            </a>
            <p className="mt-1 text-[11.5px] text-faint">
              <span className="hidden sm:inline">Esc closes · </span>
              {pick.clip ? 'clips are 4-second cuts' : 'this block is a still'}
            </p>
          </div>
        </aside>
      </div>
    </div>,
    document.body,
  )
}
