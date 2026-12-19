/*
  The inspector for a Motion Lab block on the board. The block is the real
  installed component, so these fields are the tokens the bench passes it:
  title, body and the four colours. Colour edits commit immediately (one change
  each); text edits update live and commit when the field is left, so history
  does not get one entry per keystroke.
*/
import { styleFor, type BlockStyle } from '../../lib/studio'
import { itemOf, usesBodyCopy } from '../../studio'
import type { SceneNode } from '../types'

type ColourKey = 'bg' | 'surface' | 'ink' | 'accent'

const COLOURS: { key: ColourKey; label: string }[] = [
  { key: 'bg', label: 'Canvas' },
  { key: 'surface', label: 'Surface' },
  { key: 'ink', label: 'Ink' },
  { key: 'accent', label: 'Accent' },
]

export function LabInspector({
  node,
  onLive,
  onCommit,
}: {
  node: SceneNode
  onLive: (patch: Partial<BlockStyle>) => void
  onCommit: (patch: Partial<BlockStyle>) => void
}) {
  /* Show the block's real tokens: its saved edits on top of the bench defaults
     for that catalogue item, so an untouched block reads its actual title and
     colours instead of empty fields. */
  const item = node.labItem ? itemOf(node.labItem) : undefined
  const style = { ...(item ? styleFor(item) : {}), ...(node.labStyle || {}) } as Partial<BlockStyle>
  const value = (key: ColourKey | 'title' | 'body') => String(style[key] ?? '')

  const hexInput = (key: ColourKey, label: string) => (
    <div key={key} className="flex items-center gap-2">
      <span className="w-16 text-[10px] font-mono-tabular uppercase tracking-wider text-ink-muted ">
        {label}
      </span>
      <label
        className="relative h-7 w-7 shrink-0 overflow-hidden rounded-md border border-line-strong "
        style={{ background: value(key) || 'transparent' }}
        title={value(key)}
      >
        <input
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value(key)) ? value(key) : '#888888'}
          onChange={(e) => onCommit({ [key]: e.target.value })}
          className="absolute inset-0 cursor-pointer opacity-0"
          aria-label={`${label} colour`}
        />
      </label>
      <input
        defaultValue={value(key)}
        key={`${node.id}-${key}-${value(key)}`}
        onBlur={(e) => {
          const v = e.target.value.trim()
          if (/^#[0-9a-fA-F]{6}$/.test(v) && v.toLowerCase() !== value(key).toLowerCase()) onCommit({ [key]: v })
        }}
        placeholder="hex"
        className="min-w-0 flex-1 rounded-md border border-line bg-surface/70 px-2 py-1 text-xs text-ink "
      />
    </div>
  )

  return (
    <section className="space-y-3 rounded-xl border border-[var(--wheel-accent)]/40 bg-[var(--wheel-accent)]/5 p-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-ink-2 ">Block content</h3>
        <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-ink-muted ">
          Motion Lab
        </span>
      </div>
      <p className="truncate text-[11px] text-ink-muted ">{node.name}</p>

      <div className="flex items-center gap-2">
        <span className="w-16 text-[10px] font-mono-tabular uppercase tracking-wider text-ink-muted ">
          title
        </span>
        <input
          defaultValue={value('title')}
          key={`${node.id}-title`}
          onChange={(e) => onLive({ title: e.target.value })}
          onBlur={(e) => onCommit({ title: e.target.value })}
          placeholder="Title"
          className="min-w-0 flex-1 rounded-md border border-line bg-surface/70 px-2 py-1 text-xs text-ink "
        />
      </div>

      {usesBodyCopy(item?.id) && (
        <div className="flex items-start gap-2">
          <span className="w-16 pt-1 text-[10px] font-mono-tabular uppercase tracking-wider text-ink-muted ">
            body
          </span>
          <textarea
            defaultValue={value('body')}
            key={`${node.id}-body`}
            onChange={(e) => onLive({ body: e.target.value })}
            onBlur={(e) => onCommit({ body: e.target.value })}
            placeholder="Body"
            rows={3}
            className="min-w-0 flex-1 resize-y rounded-md border border-line bg-surface/70 px-2 py-1 text-xs text-ink "
          />
        </div>
      )}

      {COLOURS.map((c) => hexInput(c.key, c.label))}
    </section>
  )
}
