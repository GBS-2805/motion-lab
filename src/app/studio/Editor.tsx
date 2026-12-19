import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown, ChevronUp, Copy, Plus, Search, X } from 'lucide-react'

import { ITEMS, brandOf, itemOf, usesBodyCopy, type StudioItem } from '../../studio'
import { cx } from '../../lib/cx'
import {
  FONTS,
  ICON_NAMES,
  POSTERS,
  styleFor,
  type BlockStyle,
  type StudioBlock,
} from '../../lib/studio'
import { Button } from '../../components/Button'
import { StudioBlockView } from './Block'

const INPUT =
  'h-10 w-full rounded-[7px] bg-surface-2 px-2.5 text-[12.5px] text-ink outline-none ring-1 ring-inset ring-line focus:ring-select'

/*
  The editor is the bench: the real installed components dropped from the
  catalogue, one specimen at a time, and the tokens they read. Every control
  here restyles the installed component itself, and the inspector shows the
  command and file that brought it into this project.
*/

export function Editor({
  blocks,
  onChange,
  onAdd,
  onBrowse,
  selectedId,
  onSelect,
}: {
  blocks: StudioBlock[]
  onChange: (blocks: StudioBlock[]) => void
  onAdd: (item: StudioItem) => void
  onBrowse: () => void
  selectedId?: string | null
  onSelect?: (id: string | null) => void
}) {
  const [localSelected, setLocalSelected] = useState<string | null>(null)
  const selected = selectedId !== undefined ? selectedId : localSelected
  const setSelected = (id: string | null) => {
    if (onSelect) onSelect(id)
    else setLocalSelected(id)
  }
  const [copied, setCopied] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  /* null draws each block at its own width; a number is the editor's chosen
     1:1 viewport, so the same block can be checked at 375, 768 or 1280. */
  const [stageWidth, setStageWidth] = useState<number | null>(null)
  const [picking, setPicking] = useState(false)
  const [pickQuery, setPickQuery] = useState('')

  const current = blocks.find((block) => block.id === selected) ?? blocks[blocks.length - 1] ?? null
  const item = current ? itemOf(current.item) : undefined
  const seen = useRef(-1)

  /* A block just dropped or added is the one to tune, in view. */
  useEffect(() => {
    if (blocks.length > seen.current) {
      const id = blocks[blocks.length - 1]?.id
      if (id) {
        setSelected(id)
        requestAnimationFrame(() => {
          const target = document.querySelector(`[data-studio-block="${id}"]`)
          if (!target) return
          const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - 112)
          document.documentElement.scrollTop = top
          document.body.scrollTop = top
        })
      }
    }
    seen.current = blocks.length
  }, [blocks])
  const brand = item ? brandOf(item.brand) : undefined

  const replace = (next: StudioBlock) => onChange(blocks.map((block) => (block.id === next.id ? next : block)))
  const patch = (change: Partial<BlockStyle>) => {
    if (!current) return
    replace({ ...current, style: { ...current.style, ...change } })
  }

  const reset = () => {
    if (!current || !item) return
    replace({ ...current, style: styleFor(item) })
  }

  const duplicate = () => {
    if (!current) return
    const copy: StudioBlock = { ...current, id: `${current.id}-copy-${Date.now().toString(36)}`, style: { ...current.style } }
    onChange([...blocks, copy])
    setSelected(copy.id)
  }

  const remove = () => {
    if (!current) return
    onChange(blocks.filter((block) => block.id !== current.id))
    setSelected(null)
  }

  const move = (index: number, delta: number) => {
    const next = index + delta
    if (next < 0 || next >= blocks.length) return
    const reordered = [...blocks]
    ;[reordered[index], reordered[next]] = [reordered[next], reordered[index]]
    onChange(reordered)
  }

  const pickNeedle = pickQuery.trim().toLowerCase()
  const pickable = ITEMS.filter(
    (entry) =>
      !pickNeedle ||
      `${entry.name} ${entry.category} ${entry.description} ${entry.brand}`.toLowerCase().includes(pickNeedle),
  )

  const copy = async () => {
    if (!current || !item) return
    try {
      await navigator.clipboard.writeText(item.install)
      setCopied(current.id)
      setFailed(null)
    } catch {
      setCopied(null)
      setFailed(current.id)
    }
  }

  return (
    <section
      className="animate-fade"
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes('application/x-studio-item')) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
      }}
      onDrop={(event) => {
        const id = event.dataTransfer.getData('application/x-studio-item')
        const dropped = ITEMS.find((entry) => entry.id === id)
        if (!dropped) return
        event.preventDefault()
        onAdd(dropped)
      }}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[19px] font-medium tracking-[-0.02em] text-ink">Editor</h2>
          <p className="mt-1 max-w-[64ch] text-[13px] leading-[1.5] text-ink-muted">
            Drop an installed block from the Catalogue here, then break it down: its colour, type,
            shape, icon and image are the real tokens on the right, applied to the installed component
            in the bench.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[11.5px] text-faint">
            {blocks.length} {blocks.length === 1 ? 'block' : 'blocks'} on the bench
          </p>
          <Button size="sm" variant="secondary" onClick={() => setPicking((open) => !open)}>
            Add a block
          </Button>
          <Button size="sm" variant="secondary" disabled={!blocks.length} onClick={() => onChange([])}>
            Clear the bench
          </Button>
        </div>
      </div>

      {picking && (
        <div className="mt-4 rounded-[var(--radius-card)] bg-surface p-3 ring-1 ring-line">
          <div className="flex items-center gap-2 rounded-[7px] bg-surface-2 px-2.5 ring-1 ring-inset ring-line focus-within:ring-select">
            <Search size={14} aria-hidden className="shrink-0 text-faint" />
            <input
              value={pickQuery}
              onChange={(event) => setPickQuery(event.target.value)}
              aria-label="Search every installed block"
              placeholder="Search every installed block"
              className="h-10 min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none placeholder:text-faint"
            />
            <button
              type="button"
              onClick={() => setPicking(false)}
              aria-label="Close the block picker"
              className="flex size-10 shrink-0 items-center justify-center rounded-[6px] text-ink-muted hover:bg-surface-3 hover:text-ink"
            >
              <X size={14} aria-hidden />
            </button>
          </div>
          <ul className="mt-2 grid max-h-64 grid-cols-1 gap-1 overflow-y-auto sm:grid-cols-2">
            {pickable.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => {
                    onAdd(entry)
                    setPicking(false)
                    setPickQuery('')
                  }}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-[6px] px-2 text-left transition-colors hover:bg-surface-2"
                >
                  <span className="min-w-0 truncate text-[12px] text-ink">{entry.name}</span>
                  <span className="shrink-0 text-[10.5px] text-faint">
                    {entry.brand === 'beui'
                      ? 'beUI'
                      : entry.brand === 'reactbits'
                        ? 'React Bits'
                        : entry.brand === 'blocksso'
                          ? 'blocks.so'
                          : 'Bencho'}
                  </span>
                </button>
              </li>
            ))}
            {!pickable.length && (
              <li className="px-2 py-3 text-[12px] text-ink-muted">Nothing installed matches that.</li>
            )}
          </ul>
        </div>
      )}

      {Boolean(blocks.length) && (
        <div className="mt-4 flex flex-wrap items-center gap-1.5" role="group" aria-label="Stage width">
          <span className="mr-1 text-[11px] text-faint">Stage width</span>
          {([null, 375, 768, 1280] as const).map((value) => (
            <button
              key={value ?? 'block'}
              type="button"
              aria-pressed={stageWidth === value}
              onClick={() => setStageWidth(value)}
              className={cx(
                'flex min-h-9 items-center rounded-full px-2.5 text-[11.5px] font-medium ring-1 transition-colors',
                stageWidth === value
                  ? 'bg-ink text-canvas ring-ink'
                  : 'bg-surface text-ink-muted ring-line hover:text-ink',
              )}
            >
              {value === null ? 'Block' : `${value}px`}
            </button>
          ))}
          <span className="ml-1 text-[10.5px] text-faint">1:1 · no scaling</span>
        </div>
      )}

      {!blocks.length ? (
        <div className="mt-6 grid place-items-center rounded-[var(--radius-card)] border border-dashed border-line-strong bg-surface/60 px-6 py-12 text-center">
          <div className="flex size-12 items-center justify-center rounded-[12px] bg-surface text-ink-2 shadow-[var(--shadow-float)]">
            <Plus size={18} aria-hidden />
          </div>
          <p className="mt-4 text-[16px] font-medium text-ink">Nothing on the bench yet</p>
          <p className="mt-1 max-w-[46ch] text-[13px] leading-[1.5] text-ink-muted">
            Drag a block from the Catalogue, or add one there — a beUI button, a React Bits headline,
            a blocks.so stats card or a Bencho control.
          </p>
          <Button className="mt-5" onClick={onBrowse}>Open the Catalogue</Button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <ul className="space-y-3">
            {blocks.map((block, index) => {
              const blockItem = itemOf(block.item)
              if (!blockItem) return null
              const active = current?.id === block.id
              return (
                <li
                  key={block.id}
                  data-studio-block={block.id}
                  data-studio-item={blockItem.id}
                  data-studio-title={blockItem.name}
                  /* A source-only item has no 1:1 preview to measure. */
                  data-preview-skip={blockItem.preview === false ? '' : undefined}
                  className="scroll-mt-32"
                >
                  <div
                    className={cx(
                      'rounded-[var(--radius-card)] bg-surface p-2 ring-1 transition-shadow',
                      active ? 'ring-select' : 'ring-line hover:ring-line-strong',
                    )}
                  >
                    <div className="w-full select-none">
                      <StudioBlockView block={block} preview frameWidth={stageWidth ?? undefined} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-1.5">
                      <p className="min-w-0 flex-1 truncate text-[11px] text-ink-muted">
                        {index + 1} · {blockItem.name} · {blockItem.category} · {blockItem.kind}
                      </p>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => move(index, -1)}
                          aria-label={`Move ${blockItem.name} up`}
                          className="flex size-10 items-center justify-center rounded-[6px] text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent sm:size-8"
                        >
                          <ChevronUp size={14} aria-hidden />
                        </button>
                        <button
                          type="button"
                          disabled={index === blocks.length - 1}
                          onClick={() => move(index, 1)}
                          aria-label={`Move ${blockItem.name} down`}
                          className="flex size-10 items-center justify-center rounded-[6px] text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent sm:size-8"
                        >
                          <ChevronDown size={14} aria-hidden />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelected(block.id)}
                          aria-pressed={active}
                          aria-label={`Inspect ${block.style.title}`}
                          className="flex min-h-10 shrink-0 items-center rounded-[6px] px-2 text-[11px] text-ink-muted hover:bg-surface-2 hover:text-ink"
                        >
                          Inspect
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>

          {current && item && brand && (
            <aside className="rounded-[var(--radius-card)] bg-surface p-4 ring-1 ring-line lg:sticky lg:top-20">
              <p className="text-[10.5px] font-medium text-faint">
                {brand.name} · {item.kind} · {item.category}
              </p>
              <h3 className="mt-1 text-[17px] font-medium tracking-[-0.015em] text-ink">{item.name}</h3>
              <p className="mt-0.5 text-[11.5px] leading-[1.4] text-ink-muted">{brand.read}</p>
              <p className="mt-1 truncate font-mono text-[10px] text-faint">{item.source}</p>

              <div className="mt-2.5 flex items-center gap-1 rounded-[7px] bg-surface-2 p-1 pl-2.5">
                <code className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-ink-2">{item.install}</code>
                <button
                  type="button"
                  onClick={() => void copy()}
                  aria-label={copied === current.id ? 'Copied the install command' : failed === current.id ? 'Copy failed, select the command to copy it' : 'Copy the install command'}
                  className="flex size-10 shrink-0 items-center justify-center rounded-[6px] text-ink-muted transition-colors hover:bg-surface-3 hover:text-ink sm:size-8"
                >
                  {copied === current.id ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
                </button>
              </div>
              {failed === current.id && (
                <p role="alert" className="mt-1 text-[11px] text-danger">
                  Copy was blocked. Select the command and copy it by hand.
                </p>
              )}

              <div className="mt-4 space-y-4">
                {item.acceptsContent ? (
                <Section title="Content">
                  <Field label="Title">
                    <input className={INPUT} value={current.style.title} onChange={(event) => patch({ title: event.target.value })} />
                  </Field>
                  {usesBodyCopy(item.id) && (
                    <Field label="Body">
                      <textarea
                        rows={3}
                        className="w-full rounded-[7px] bg-surface-2 px-2.5 py-2 text-[12.5px] leading-[1.45] text-ink outline-none ring-1 ring-inset ring-line focus:ring-select"
                        value={current.style.body}
                        onChange={(event) => patch({ body: event.target.value })}
                      />
                    </Field>
                  )}
                </Section>
                ) : (
                  <p className="text-[11px] leading-[1.5] text-ink-muted">
                    This app-screen block keeps its copy in its own source; the tokens below restyle
                    the installed component around it.
                  </p>
                )}

                <Section title="Colour" note="Canvas, surface, ink and the one accent.">
                  <div className="grid grid-cols-2 gap-2">
                    <Colour label="Background" value={current.style.bg} onChange={(bg) => patch({ bg })} />
                    <Colour label="Surface" value={current.style.surface} onChange={(surface) => patch({ surface })} />
                    <Colour label="Ink" value={current.style.ink} onChange={(ink) => patch({ ink })} />
                    <Colour label="Accent" value={current.style.accent} onChange={(accent) => patch({ accent })} />
                  </div>
                </Section>

                <Section title="Typography">
                  <Field label="Family">
                    <select
                      className={INPUT}
                      value={current.style.font}
                      onChange={(event) => patch({ font: event.target.value as BlockStyle['font'] })}
                    >
                      {FONTS.map((font) => (
                        <option key={font.id} value={font.id}>{font.label}</option>
                      ))}
                    </select>
                  </Field>
                  <Slider
                    label="Size"
                    min={16}
                    max={64}
                    value={current.style.size}
                    suffix="px"
                    onChange={(size) => patch({ size })}
                  />
                  <Field label="Weight">
                    <select
                      className={INPUT}
                      value={current.style.weight}
                      onChange={(event) => patch({ weight: Number(event.target.value) })}
                    >
                      {[400, 500, 600, 700].map((weight) => (
                        <option key={weight} value={weight}>{weight}</option>
                      ))}
                    </select>
                  </Field>
                  <Slider
                    label="Tracking"
                    min={-4}
                    max={6}
                    value={current.style.tracking}
                    suffix="/100 em"
                    onChange={(tracking) => patch({ tracking })}
                  />
                </Section>

                <Section title="Shape">
                  <Slider label="Radius" min={0} max={28} value={current.style.radius} suffix="px" onChange={(radius) => patch({ radius })} />
                  <Slider label="Border" min={0} max={3} value={current.style.border} suffix="px" onChange={(border) => patch({ border })} />
                  <Field label="Shadow">
                    <select
                      className={INPUT}
                      value={current.style.shadow}
                      onChange={(event) => patch({ shadow: event.target.value as BlockStyle['shadow'] })}
                    >
                      <option value="none">None</option>
                      <option value="soft">Soft</option>
                      <option value="lift">Lifted</option>
                    </select>
                  </Field>
                </Section>

                <Section title="Icon">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={current.style.showIcon}
                    onClick={() => patch({ showIcon: !current.style.showIcon })}
                    className="flex min-h-10 items-center gap-2 text-[12px] text-ink-2"
                  >
                    <span
                      aria-hidden
                      className={cx(
                        'relative h-5 w-9 rounded-full transition-colors',
                        current.style.showIcon ? 'bg-ink' : 'bg-surface-3',
                      )}
                    >
                      <span
                        className={cx(
                          'absolute top-0.5 size-4 rounded-full bg-surface transition-transform',
                          current.style.showIcon ? 'translate-x-[18px]' : 'translate-x-0.5',
                        )}
                      />
                    </span>
                    Show an icon
                  </button>
                  {current.style.showIcon && (
                    <Field label="Icon">
                      <select
                        className={INPUT}
                        value={current.style.icon}
                        onChange={(event) => patch({ icon: event.target.value as BlockStyle['icon'] })}
                      >
                        {ICON_NAMES.map((icon) => (
                          <option key={icon.id} value={icon.id}>{icon.label}</option>
                        ))}
                      </select>
                    </Field>
                  )}
                </Section>

                <Section title="Image">
                  <Field label="Poster">
                    <select
                      className={INPUT}
                      value={current.style.image}
                      onChange={(event) => patch({ image: event.target.value })}
                    >
                      {POSTERS.map((poster) => (
                        <option key={poster.id} value={poster.id}>{poster.label}</option>
                      ))}
                    </select>
                  </Field>
                </Section>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
                <Button size="sm" variant="secondary" onClick={reset}>Reset the block</Button>
                <Button size="sm" variant="secondary" onClick={duplicate}>Duplicate</Button>
                <button
                  type="button"
                  onClick={remove}
                  className="flex min-h-10 items-center rounded-[7px] px-2 text-[12px] text-danger hover:bg-danger/10"
                >
                  Remove
                </button>
              </div>
            </aside>
          )}
        </div>
      )}
    </section>
  )
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <div className="border-t border-line pt-3 first:border-t-0 first:pt-0">
      <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-faint">{title}</p>
      {note && <p className="mt-0.5 text-[11px] leading-[1.4] text-ink-muted">{note}</p>}
      <div className="mt-2 space-y-2">{children}</div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11.5px] text-ink-muted">{label}</span>
      {children}
    </label>
  )
}

function Colour({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex items-center gap-2 rounded-[7px] bg-surface-2 p-1.5 ring-1 ring-inset ring-line">
      <input
        type="color"
        aria-label={`${label} colour`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="size-10 shrink-0 cursor-pointer rounded-[5px] bg-transparent sm:size-8"
      />
      <span className="min-w-0">
        <span className="block text-[10.5px] text-ink-muted">{label}</span>
        <span className="block truncate font-mono text-[10.5px] uppercase text-ink-2">{value}</span>
      </span>
    </label>
  )
}

function Slider({
  label,
  min,
  max,
  value,
  suffix,
  onChange,
}: {
  label: string
  min: number
  max: number
  value: number
  suffix: string
  onChange: (value: number) => void
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-[11.5px] text-ink-muted">{label}</span>
        <span className="text-[11px] tabular-nums text-ink-2">
          {value}
          {suffix}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label={label}
        className="mt-1 h-10 w-full accent-[var(--color-control)] sm:h-4"
      />
    </label>
  )
}
