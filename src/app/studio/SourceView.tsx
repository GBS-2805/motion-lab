import { useState } from 'react'

import { SOURCES, sourceFor } from '../../studio/sources'
import { Button } from '../../components/Button'

/*
  The real file that landed from the registry, read only when it is asked for,
  so the catalogue stays light until you want to read the installed code.
*/
export function SourceView({ item, path }: { item: string; path: string }) {
  const [state, setState] = useState<{ text?: string; failed?: boolean; loading?: boolean }>({})
  const source = sourceFor(path) ?? SOURCES[item]

  const read = async () => {
    if (!source || state.text) return
    setState({ loading: true })
    try {
      const text = await source.load()
      setState({ text })
    } catch {
      setState({ failed: true })
    }
  }

  if (state.text) {
    return (
      <div className="mt-2 rounded-[8px] bg-surface-2">
        <div className="flex items-center justify-between gap-2 border-b border-line px-2.5 py-1.5">
          <code className="min-w-0 truncate font-mono text-[10px] text-ink-muted">{path}</code>
          <button
            type="button"
            onClick={() => setState({})}
            className="flex min-h-8 items-center rounded-[6px] px-2 text-[10.5px] text-ink-muted hover:bg-surface-3 hover:text-ink"
          >
            Hide source
          </button>
        </div>
        <pre className="max-h-64 overflow-auto p-2.5 text-[10px] leading-[1.5] text-ink-2">
          <code>{state.text}</code>
        </pre>
      </div>
    )
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <code className="min-w-0 flex-1 truncate font-mono text-[10px] text-faint">{path}</code>
      <button
        type="button"
        onClick={() => void read()}
        className="flex min-h-10 items-center rounded-[6px] px-2 text-[10.5px] text-ink-muted hover:bg-surface-2 hover:text-ink"
      >
        {state.loading ? 'Reading…' : 'View source'}
      </button>
      {state.failed && (
        <p role="alert" className="text-[10.5px] text-danger">
          The source could not be read. Open {path} in the project.
        </p>
      )}
      {!source && (
        <Button size="sm" variant="secondary" disabled>
          Source not mapped
        </Button>
      )}
    </div>
  )
}
