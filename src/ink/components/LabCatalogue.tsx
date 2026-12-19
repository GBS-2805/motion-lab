/*
  The Motion Lab catalogue, inside the studio's Kits tab.

  This is the 584 blocks installed in this project (src/studio.ts), shown the
  way the Kits tab already shows bencho / reactbits / blocks.so / beUI: a brand
  row, a family row, and two-column cards with a live preview on a bench. The
  card is a button; clicking it drops the real component on the board, exactly
  like the Kits cards do.

  Why the preview has a cap: every card is the installed component, and 584
  mounted components (three.js scenes, rAF loops, GSAP timelines) stall the
  sheet. The first PREVIEW_LIMIT matches render their real bench; the rest keep
  the same card and say how wide the block is. Scrolling mounts nothing extra,
  so the sheet stays responsive.
*/
import { useEffect, useMemo, useRef, useState } from 'react'

import { BRANDS, ITEMS, type StudioItem } from '../../studio'
import { PREVIEW_WIDTH, styleFor } from '../../lib/studio'
import { StudioBlockView } from '../../app/studio/Block'

/* Cards that render the installed component. See the note above. */
const PREVIEW_LIMIT = 40

const brandName = (id: string) => BRANDS.find((b) => b.id === id)?.name ?? id

export function LabCatalogue({
  onDrop,
  brand,
  onBrand,
}: {
  onDrop: (itemId: string) => void
  brand: string
  onBrand: (brand: string) => void
}) {
  const [query, setQuery] = useState('')
  const [family, setFamily] = useState('all')
  const searchRef = useRef<HTMLInputElement>(null)
  /* The chip on the search field is a real shortcut, not decoration. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  /* A new brand is a new shelf, so its family filter starts over. */
  useEffect(() => {
    setFamily('all')
  }, [brand])

  const brandItems = useMemo(
    () => (brand === 'all' ? ITEMS : ITEMS.filter((item) => item.brand === brand)),
    [brand],
  )

  /* The families are the catalogue's own categories, biggest first. */
  const families = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of brandItems) counts.set(item.category, (counts.get(item.category) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)
  }, [brandItems])

  const items = useMemo(() => {
    const q = query.trim().toLowerCase()
    return brandItems.filter((item) => {
      if (family !== 'all' && item.category !== family) return false
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      )
    })
  }, [brandItems, family, query])

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between">
        <h3 className="k-head text-xs font-semibold font-mono-tabular uppercase tracking-wider text-ink-2">
          Block Kit // motion lab
        </h3>
        <span className="k-count text-[10px] font-mono-tabular text-ink-muted">
          {items.length} / {ITEMS.length}
        </span>
      </div>

      <div className="k-searchwrap">
        <svg className="k-searchicon" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="7" cy="7" r="4.2" />
          <path d="M10.2 10.2 13.4 13.4" />
        </svg>
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search blocks"
          aria-label="Search Motion Lab blocks"
          className="k-search h-10 w-full rounded-xl border border-line bg-surface px-3 text-xs text-ink outline-none placeholder:text-ink-muted focus:border-[var(--wheel-accent)]"
        />
        <span className="k-kbd" aria-hidden="true">⌘K</span>
      </div>

      <div className="k-pills flex items-center gap-1.5 overflow-x-auto pb-1 studio-scroll">
        {([['all', 'All'], ...BRANDS.map((b) => [b.id, b.name] as [string, string])] as [string, string][]).map(
          ([bid, blabel]) => (
            <button
              key={bid}
              type="button"
              onClick={() => onBrand(bid)}
              data-active={brand === bid}
              className={`k-pill min-h-[36px] px-3.5 rounded-full text-[12px] font-semibold whitespace-nowrap border transition-colors focus-ring ${
                brand === bid
                  ? 'bg-[var(--wheel-accent)] text-[#18181B] border-[var(--wheel-accent)]'
                  : 'border-line bg-surface text-ink-2 hover:border-line-strong'
              }`}
            >
              {blabel}
            </button>
          ),
        )}
      </div>

      {families.length > 1 && (
        <div className="k-pills flex items-center gap-1.5 overflow-x-auto pb-1 studio-scroll">
          {([['all', 'All'], ...families.map(([name, n]) => [name, `${name} ${n}`] as [string, string])] as [
            string,
            string,
          ][]).map(([fid, flabel]) => (
            <button
              key={fid}
              type="button"
              onClick={() => setFamily(fid)}
              data-active={family === fid}
              className={`k-pill k-pill-sm min-h-[28px] px-2.5 rounded-full text-[10px] font-mono-tabular font-semibold whitespace-nowrap border transition-colors focus-ring ${
                family === fid
                  ? 'bg-ink text-canvas border-ink'
                  : 'border-line bg-surface text-ink-2 hover:border-line-strong'
              }`}
            >
              {flabel}
            </button>
          ))}
        </div>
      )}

      <p className="k-countline text-[11px] font-mono-tabular text-ink-muted">
        <b>{ITEMS.length} blocks</b> · four ecosystems · tap a card to drop it
      </p>

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-3 text-xs text-ink-muted">
          No block matches that.
        </p>
      ) : (
        <div className="k-grid grid grid-cols-2 gap-2">
          {items.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onDrop(item.id)}
              aria-label={`Drop ${item.name} on the board`}
              className="k-card rounded-xl border border-line bg-surface overflow-hidden text-left transition-colors hover:border-[var(--wheel-accent)] focus-ring"
            >
              {index < PREVIEW_LIMIT ? (
                <Bench item={item} />
              ) : (
                <div className="m-1.5 mb-0 flex h-[92px] items-center justify-center rounded-lg border border-line bg-surface-2">
                  <span className="font-mono-tabular text-[10px] text-ink-muted">
                    {item.frame ?? PREVIEW_WIDTH[item.brand]}px
                  </span>
                </div>
              )}
              <div className="k-meta px-2 pt-1.5 pb-2">
                <div className="flex items-baseline justify-between gap-1">
                  <span className="k-name truncate text-xs font-bold text-ink">{item.name}</span>
                  <span className="k-kind shrink-0 text-[9px] font-mono-tabular uppercase text-ink-muted">
                    {item.kind}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-1">
                  <span className="k-cat truncate text-[10px] text-ink-muted">{item.category}</span>
                  <span className="k-brandname shrink-0 text-[9px] font-mono-tabular uppercase text-ink-muted">
                    {brandName(item.brand)}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

/*
  One mini bench. The block is rendered at the width it was designed for, then
  scaled down to the card, so what the card shows is the real component's
  layout rather than a crop. The bench is white on purpose: a block that reads
  only on its own dark surface would otherwise look broken here.

  Most of these blocks open with page padding, so a plain top-aligned scale shows
  an empty band and tells you nothing about the block. After the block paints,
  the first element that actually carries something (text, an image, an icon)
  is measured and the bench is shifted up so that content sits under the top
  edge, with a little air above it. Measured once per width and item: shifting
  changes the rects, so re-measuring would chase its own tail.
*/
function Bench({ item }: { item: StudioItem }) {
  const box = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(132)
  const [shift, setShift] = useState(0)
  const natW = item.frame ?? PREVIEW_WIDTH[item.brand]

  useEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => setWidth(el.clientWidth || 132)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  /*
    Fit the declared width, but never shrink past 0.42: a compact block (a
    button demo declares a 640px frame but is 75px of content) would otherwise
    scale to a 20%-tall strip and read as blank. Past that floor the block is
    cropped by the bench instead of shrunk, which keeps its type legible.
  */
  const scale = Math.max(0.42, Math.min(1, width / natW))

  useEffect(() => {
    const host = inner.current
    const bench = box.current
    if (!host || !bench) return
    let frame = 0
    let tries = 0
    const find = () => {
      const benchTop = bench.getBoundingClientRect().top
      /*
        Measure the glyphs, not the element that holds them: a block's wrapper
        usually starts at the block's top edge but carries 40–80px of its own
        padding, so an element box says "content starts here" when the first
        actual word is far below. A Range around the first text node gives the
        ink's own position.
      */
      let top: number | null = null
      const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = (node.textContent ?? '').trim()
        if (text.length < 2) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        const r = range.getBoundingClientRect()
        if (r.height < 6 || r.width < 6) continue
        top = r.top - benchTop
        break
      }
      if (top === null) {
        /* No words: an image or icon is the first content. */
        const media = Array.from(host.querySelectorAll<HTMLElement>('img, svg')).find((el) => {
          const r = el.getBoundingClientRect()
          return r.height > 16 && r.width > 16
        })
        if (media) top = media.getBoundingClientRect().top - benchTop
      }
      if (top === null) {
        /* Some blocks mount their content a frame or two later. */
        if (tries < 8) {
          tries += 1
          frame = requestAnimationFrame(find)
        }
        return
      }
      /* A block shorter than the bench sits centred in it instead of pinned to
         the top with a band of nothing underneath. */
      const frameEl = host.querySelector('[data-preview-frame]')
      const frameH = frameEl ? frameEl.getBoundingClientRect().height : 0
      const benchH = bench.getBoundingClientRect().height
      const padding = frameH > 0 && frameH < benchH ? (benchH - frameH) / 2 : 0
      setShift(Math.round(top - 6) - Math.round(padding))
    }
    frame = requestAnimationFrame(find)
    return () => cancelAnimationFrame(frame)
  }, [item.id, width])

  return (
    <div
      ref={box}
      className="k-bench relative m-1.5 mb-0 h-[92px] overflow-hidden rounded-lg border border-line bg-white"
    >
      <div
        ref={inner}
        style={{
          width: natW,
          transform: `translateY(${-shift}px) scale(${scale})`,
          transformOrigin: 'top left',
          pointerEvents: 'none',
        }}
      >
        <StudioBlockView block={{ id: item.id, item: item.id, style: styleFor(item) }} preview />
      </div>
    </div>
  )
}
