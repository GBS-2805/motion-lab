import { useEffect, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { ArrowUpRight, Check, Copy, GripVertical, Search } from 'lucide-react'

import { BRANDS, ITEMS, TOTALS, type BrandId, type StudioItem } from '../../studio'
import { cx } from '../../lib/cx'
import { styleFor } from '../../lib/studio'
import { Button } from '../../components/Button'
import { StudioBlockView } from './Block'
import { SourceView } from './SourceView'

type Kind = 'all' | 'atom' | 'block'

/*
  The catalogue: four copy-paste ecosystems installed into this project. Each
  card is the real component that landed from its registry, the command that
  installed it, and the file it lives in — readable here.
*/

export function Catalogue({ onAdd }: { onAdd: (item: StudioItem) => void }) {
  const [brand, setBrand] = useState<BrandId | 'all'>('all')
  const [kind, setKind] = useState<Kind>('all')
  const [query, setQuery] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [touchId, setTouchId] = useState<string | null>(null)
  const touch = useRef<{ pointerId: number; item: StudioItem } | null>(null)
  /* iOS Safari swallows the taps inside a draggable element, so the card is
     only draggable where HTML5 drag exists. A touch pointer uses the grip. */
  const [canDrag, setCanDrag] = useState(false)

  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)')
    const update = () => setCanDrag(fine.matches)
    update()
    fine.addEventListener('change', update)
    return () => fine.removeEventListener('change', update)
  }, [])

  /* A real touch pointer has no HTML5 drag. A small, explicit grip
     starts the same drop, and the Editor tab is the target. */
  const startTouch = (event: ReactPointerEvent<HTMLButtonElement>, item: StudioItem) => {
    if (event.pointerType === 'mouse') return
    event.preventDefault()
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* a scripted pointer cannot be captured */
    }
    touch.current = { pointerId: event.pointerId, item }
    setTouchId(item.id)
    setDragging(true)
  }

  const moveTouch = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!touch.current) return
    event.preventDefault()
  }

  const endTouch = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const current = touch.current
    if (!current) return
    touch.current = null
    setTouchId(null)
    setDragging(false)
    try {
      event.currentTarget.releasePointerCapture(current.pointerId)
    } catch {
      /* never captured */
    }
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-drop-editor]')
    if (target) onAdd(current.item)
  }

  const cancelTouch = () => {
    touch.current = null
    setTouchId(null)
    setDragging(false)
  }

  const needle = query.trim().toLowerCase()
  const items = ITEMS.filter(
    (item) =>
      (brand === 'all' || item.brand === brand) &&
      (kind === 'all' || item.kind === kind) &&
      (!needle ||
        `${item.name} ${item.category} ${item.description} ${item.brand}`.toLowerCase().includes(needle)),
  )

  const copy = async (item: StudioItem) => {
    try {
      await navigator.clipboard.writeText(item.install)
      setCopied(item.id)
      setFailed(null)
      setTimeout(() => setCopied((current) => (current === item.id ? null : current)), 1800)
    } catch {
      setCopied(null)
      setFailed(item.id)
    }
  }

  const reset = () => {
    setBrand('all')
    setKind('all')
    setQuery('')
  }

  return (
    <section className="animate-fade">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[19px] font-medium tracking-[-0.02em] text-ink">Catalogue</h2>
          <p className="mt-1 max-w-[64ch] text-[13px] leading-[1.5] text-ink-muted">
            beUI, React Bits, blocks.so and Bencho, installed into this project through their registries.
            {ITEMS.length} installed components below, and every card carries the exact command, its
            dependencies, and the file its source lives in. Drag one onto the Editor tab to tune it.
          </p>
        </div>
        <p className="text-[11.5px] text-faint">{TOTALS.installed} installed · 4 ecosystems</p>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {BRANDS.map((entry) => (
          <article
            key={entry.id}
            className={cx(
              'flex flex-col rounded-[var(--radius-card)] bg-surface p-4 ring-1 transition-shadow',
              brand === entry.id ? 'ring-select' : 'ring-line',
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-medium tracking-[-0.01em] text-ink">{entry.name}</h3>
                <p className="mt-0.5 text-[11.5px] leading-[1.4] text-ink-muted">{entry.tagline}</p>
              </div>
              <a
                href={entry.url}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open ${entry.name}`}
                className="flex size-10 shrink-0 items-center justify-center rounded-[7px] text-ink-muted hover:bg-surface-2 hover:text-ink"
              >
                <ArrowUpRight size={14} aria-hidden />
              </a>
            </div>

            <p className="mt-2 text-[11.5px] leading-[1.45] text-ink-2">{entry.read}</p>

            <div className="mt-3 flex flex-wrap gap-1">
              {entry.stack.map((tech) => (
                <span key={tech} className="rounded-full bg-surface-2 px-2 py-1 text-[10.5px] text-ink-2">
                  {tech}
                </span>
              ))}
            </div>

            <div className="mt-3 grid gap-2 rounded-[9px] bg-surface-2 p-2.5">
              <div className="flex items-center gap-1" aria-hidden>
                {entry.atoms.colour.map((colour) => (
                  <span key={colour} className="size-4 rounded-[4px] ring-1 ring-black/10" style={{ background: colour }} />
                ))}
              </div>
              <p className="text-[10.5px] leading-[1.4] text-ink-muted">
                <span className="text-ink-2">Type</span> {entry.atoms.type}
              </p>
              <p className="text-[10.5px] leading-[1.4] text-ink-muted">
                <span className="text-ink-2">Shape</span> {entry.atoms.radius}
              </p>
              <p className="text-[10.5px] leading-[1.4] text-ink-muted">
                <span className="text-ink-2">Motion</span> {entry.atoms.motion}
              </p>
            </div>

            <div className="mt-auto">
              <p className="mt-3 text-[10.5px] leading-[1.4] text-faint">
                {entry.counts.atoms} components · {entry.counts.blocks} blocks · {entry.licence}
              </p>
              <p className="mt-1 text-[10.5px] text-ink-muted">
                {ITEMS.filter((item) => item.brand === entry.id).length} installed here · registry {entry.registry}
              </p>
            </div>
          </article>
        ))}
      </div>

      <div className="mt-7 flex flex-wrap items-center gap-2">
        <div className="no-scrollbar -mx-1 flex min-w-0 flex-1 gap-1 overflow-x-auto px-1">
          {([['all', 'Everything'], ...BRANDS.map((entry) => [entry.id, entry.name] as const)] as const).map(
            ([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={brand === id}
                onClick={() => setBrand(id)}
                className={cx(
                  'flex min-h-10 shrink-0 items-center rounded-full px-3 text-[12px] font-medium transition-colors',
                  brand === id ? 'bg-ink text-canvas' : 'bg-surface text-ink-muted ring-1 ring-line hover:text-ink',
                )}
              >
                {label}
              </button>
            ),
          )}
        </div>
        <div className="flex shrink-0 gap-1" role="group" aria-label="Block kind">
          {(['all', 'atom', 'block'] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={kind === id}
              onClick={() => setKind(id)}
              className={cx(
                'flex min-h-10 items-center rounded-full px-3 text-[12px] font-medium capitalize transition-colors',
                kind === id ? 'bg-ink text-canvas' : 'bg-surface text-ink-muted ring-1 ring-line hover:text-ink',
              )}
            >
              {id === 'all' ? 'All kinds' : `${id}s`}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex min-h-10 items-center gap-2 rounded-[9px] bg-surface px-3 ring-1 ring-line focus-within:ring-select sm:max-w-[340px]">
        <Search size={14} aria-hidden className="shrink-0 text-faint" />
        <input
          value={query}
          aria-label="Search the catalogue"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search a block, a category or a brand"
          className="h-10 min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-faint"
        />
      </div>

      <p className="mt-3 text-[12px] text-ink-muted">
        {items.length} {items.length === 1 ? 'result' : 'results'}
        {brand === 'all' ? '' : ` in ${BRANDS.find((entry) => entry.id === brand)!.name}`}
        {kind === 'all' ? '' : ` · ${kind}s`}
        {touchId ? ' · release on the Editor tab' : ''}
      </p>

      {touchId && (
        <div className="pointer-events-none fixed inset-x-3 top-[104px] z-50 rounded-[10px] bg-ink px-3 py-2 text-center text-[12px] font-medium text-canvas shadow-[var(--shadow-float)]" role="status">
          Release over the Editor tab to add it
        </div>
      )}

      {items.length ? (
        <ul className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              draggable={canDrag}
              copied={copied === item.id}
              failed={failed === item.id}
              dragging={dragging}
              onCopy={() => void copy(item)}
              onAdd={() => onAdd(item)}
              onDragStart={(event) => {
                event.dataTransfer.setData('application/x-studio-item', item.id)
                event.dataTransfer.effectAllowed = 'copy'
                setDragging(true)
              }}
              onDragEnd={() => setDragging(false)}
              onTouchStart={(event) => startTouch(event, item)}
              onTouchMove={moveTouch}
              onTouchEnd={endTouch}
              onTouchCancel={cancelTouch}
            />
          ))}
        </ul>
      ) : (
        <div className="mt-8 rounded-[var(--radius-card)] bg-surface p-6 text-center ring-1 ring-line">
          <p className="text-[15px] font-medium text-ink">Nothing matches that yet</p>
          <p className="mx-auto mt-1 max-w-[44ch] text-[13px] text-ink-muted">
            Try a shorter search, or clear the filters to see all {ITEMS.length} catalogued blocks.
          </p>
          <Button className="mt-4" onClick={reset}>Clear the filters</Button>
        </div>
      )}
    </section>
  )
}

function ItemCard({
  item,
  draggable,
  copied,
  failed,
  dragging,
  onCopy,
  onAdd,
  onDragStart,
  onDragEnd,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  onTouchCancel,
}: {
  item: StudioItem
  draggable: boolean
  copied: boolean
  failed: boolean
  dragging: boolean
  onCopy: () => void
  onAdd: () => void
  onDragStart: (event: DragEvent<HTMLElement>) => void
  onDragEnd: () => void
  onTouchStart: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onTouchMove: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onTouchEnd: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onTouchCancel: () => void
}) {
  return (
    <li
      data-catalogue-item
      data-brand={item.brand}
      data-studio-item={item.id}
      data-studio-title={item.name}
      draggable={draggable}
      onDragStart={draggable ? onDragStart : undefined}
      onDragEnd={draggable ? onDragEnd : undefined}
      className={cx(
        'group flex flex-col overflow-hidden rounded-[var(--radius-card)] bg-surface ring-1 transition-shadow',
        draggable && 'cursor-grab active:cursor-grabbing',
        dragging ? 'ring-select' : 'ring-line hover:ring-line-strong',
      )}
    >
      <div className="select-none border-b border-line bg-surface-2/50 p-3">
        {item.preview === false ? (
          <div
            data-no-preview
            className="grid min-h-32 place-items-center rounded-[9px] bg-surface px-4 py-6 text-center ring-1 ring-line"
          >
            <div>
              <p className="text-[12px] font-medium text-ink">Source installed</p>
              <p className="mt-1 text-[11px] leading-[1.45] text-ink-muted">
                This component needs its own demo props before it can render at 1:1.
              </p>
            </div>
          </div>
        ) : (
          <StudioBlockView block={{ id: item.id, item: item.id, style: styleFor(item) }} preview />
        )}
      </div>
      <div className="flex flex-1 flex-col p-3.5">
        <p className="text-[10.5px] font-medium text-faint">
          {item.brand === 'beui'
            ? 'beUI'
            : item.brand === 'reactbits'
              ? 'React Bits'
              : item.brand === 'blocksso'
                ? 'blocks.so'
                : 'Bencho'}{' '}
          · {item.kind} · {item.category}
        </p>
        <h3 className="mt-1 text-[15px] font-medium tracking-[-0.01em] text-ink">{item.name}</h3>
        <p className="mt-1 text-[12px] leading-[1.45] text-ink-muted">{item.description}</p>
        <p className="mt-2 text-[10.5px] text-faint">
          installed · {item.deps.length ? item.deps.join(' · ') : 'no extra dependencies'}
        </p>

        <div className="mt-2.5 flex items-center gap-1 rounded-[7px] bg-surface-2 p-1 pl-2.5">
          <code className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-ink-2">{item.install}</code>
          <button
            type="button"
            onClick={onCopy}
            aria-label={copied ? 'Copied the install command' : failed ? 'Copy failed, select the command to copy it' : `Copy the install command for ${item.name}`}
            className="flex size-10 shrink-0 items-center justify-center rounded-[6px] text-ink-muted transition-colors hover:bg-surface-3 hover:text-ink sm:size-8"
          >
            {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
          </button>
        </div>
        {failed && (
          <p role="alert" className="mt-1 text-[11px] text-danger">
            Copy was blocked. Select the command and copy it by hand.
          </p>
        )}

        <SourceView item={item.id} path={item.source} />

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
          <Button size="sm" onClick={onAdd}>Add to editor</Button>
          <a
            href={item.brand === 'reactbits' ? 'https://reactbits.dev' : item.brand === 'blocksso' ? 'https://blocks.so' : item.brand === 'bencho' ? 'https://bencho.dev' : 'https://beui.dev'}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-10 items-center gap-1 rounded-[7px] px-2 text-[12px] text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            Browse
            <ArrowUpRight size={12} aria-hidden />
          </a>
          <button
            type="button"
            onPointerDown={onTouchStart}
            onPointerMove={onTouchMove}
            onPointerUp={onTouchEnd}
            onPointerCancel={onTouchCancel}
            aria-label={`Drag ${item.name} onto the Editor tab`}
            className="ml-auto flex min-h-10 touch-none items-center gap-1 rounded-[7px] px-1.5 text-[10.5px] text-faint hover:bg-surface-2 hover:text-ink"
          >
            <GripVertical size={13} aria-hidden />
            Drag onto Editor
          </button>
        </div>
      </div>
    </li>
  )
}
