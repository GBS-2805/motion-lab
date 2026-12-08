#!/usr/bin/env node
/*
  Install every blocks.so block from its registry, untouched, into this Vite
  project, and generate the catalogue entries plus the lazy preview map.

  Components keep their registry target path under src/components/, so their
  `@/components/...` imports resolve exactly as written. App-router entries
  (`app/page.tsx`, `app/chat/page.tsx`) cannot own a route here, so they are
  placed under src/app/__blocks__/<name>/ with their relative data files, and
  imported as plain components. Run: node scripts/install-blocksso.mjs
*/
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const cache = '/tmp/registry.json'
const url = 'https://blocks.so/r/registry.json'
const registry = existsSync(cache)
  ? JSON.parse(await readFile(cache, 'utf8'))
  : await fetch(url).then((response) => {
      if (!response.ok) throw new Error(`${url} returned ${response.status}`)
      return response.json()
    })

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const CATEGORY = {
  ai: 'AI',
  chat: 'Chat',
  'command-menu': 'Command menu',
  dashboard: 'Dashboards',
  'file-upload': 'File upload',
  login: 'Login',
  onboarding: 'Onboarding',
  sidebar: 'Sidebar',
  stats: 'Stats',
}

const categoryOf = (target) => {
  const parts = target.split('/')
  const group = parts[1]?.includes('.') ? parts[1].replace(/\.tsx?$/, '') : parts[1] ?? ''
  const key = group.replace(/-\d+$/, '')
  return CATEGORY[key] ?? (key ? key.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : 'Block')
}

/* Two registry entries are called file-upload-01: keep the complete folder
   version rather than the flattened single file. */
const ordered = [...(registry.items ?? [])].sort(
  (a, b) =>
    Number(b.files?.some((file) => file.target.endsWith('/index.tsx')) ?? false) -
    Number(a.files?.some((file) => file.target.endsWith('/index.tsx')) ?? false),
)

/* These nine blocks are written against the newer Base UI shadcn primitives
   (`render`, `alignItemWithTrigger`, `finalClose`). This project's kit is
   Radix-based, so they are installed as readable source under src/vendor and
   marked source-only rather than silently edited or half-rendered. */
/* The two wide tables need a declared frame that fits their static grid. */
const FRAME = { 'Table with Accordion': 700, 'Table with Actions': 1080 }

const SOURCE_ONLY = new Set([
  'ai-01',
  'ai-02',
  'ai-03',
  'ai-04',
  'chat-01',
  'chat-02',
  'chat-03',
  'command-menu-03',
  'dashboard-01',
  'sidebar-04',
  'table-03',
  'table-05',
])

const written = []
const failures = []
const items = []
const seen = new Set()

for (const item of ordered) {
  if (!item.files?.length) {
    failures.push(`${item.name}: no files`)
    continue
  }
  if (seen.has(item.name)) {
    failures.push(`${item.name}: duplicate registry entry skipped`)
    continue
  }
  seen.add(item.name)

  const sourceOnly = SOURCE_ONLY.has(item.name)
  const installed = []
  for (const file of item.files) {
    const target = file.target
    if (!target || typeof file.content !== 'string') {
      failures.push(`${item.name}: ${target || '?'} has no inline content`)
      continue
    }
    let destination
    let stale = null
    if (sourceOnly) {
      if (!target.startsWith('components/') && !target.startsWith('app/')) {
        failures.push(`${item.name}: ${target} is outside components/app`)
        continue
      }
      destination = path.join(root, 'src/vendor/blocksso', target)
      stale = target.startsWith('components/')
        ? path.join(root, 'src', target)
        : path.join(root, 'src/app/__blocks__', item.name, path.basename(target))
    } else if (target.startsWith('app/')) {
      /* Keep the app entry out of the real app tree, but beside its data. */
      destination = path.join(root, 'src/app/__blocks__', item.name, path.basename(target))
    } else if (target.startsWith('components/')) {
      destination = path.join(root, 'src', target)
    } else {
      failures.push(`${item.name}: ${target} is outside components/app`)
      continue
    }
    /* A previous run may have left this item in the compiled tree. */
    if (stale) await rm(stale, { force: true })
    await mkdir(path.dirname(destination), { recursive: true })
    await writeFile(destination, file.content)
    written.push(path.relative(root, destination))
    installed.push({ target, destination, content: file.content })
  }
  if (!installed.length) continue

  const entry =
    installed.find((file) => file.target.endsWith('/index.tsx')) ??
    installed.find((file) => file.target.startsWith('app/') && file.target.endsWith('page.tsx')) ??
    installed.find((file) => /export default/.test(file.content)) ??
    installed[0]
  const defaultExport = /export default/.test(entry.content)
  const named = entry.content.match(/export (?:async )?(?:function|const) ([A-Za-z0-9_$]+)/)
  const exportName = defaultExport ? 'default' : named?.[1]
  const source = path.relative(root, entry.destination).split(path.sep).join('/')
  const importPath = '../' + source.replace(/^src\//, '').replace(/\/index\.tsx$/, '').replace(/\.tsx$/, '')

  if (!exportName) {
    failures.push(`${item.name}: ${entry.target} has no component export`)
  }

  items.push({
    id: `blocksso-${slug(item.name)}`,
    name: item.title || item.name,
    category: categoryOf(item.files[0].target),
    description: (item.description || '').replace(/\.$/, '') + '.',
    install: `npx shadcn@latest add @blocks-so/${item.name}`,
    deps: [...new Set(item.dependencies ?? [])],
    source,
    importPath,
    exportName: exportName ?? null,
    preview: !sourceOnly && Boolean(exportName),
  })
}

const quote = (value) => JSON.stringify(value)
const lines = [
  '/*',
  '  Generated by scripts/install-blocksso.mjs. Do not edit by hand.',
  '  Each entry renders the installed blocks.so file from its registry target,',
  '  loaded only when its card reaches the viewport.',
  '*/',
  "import { Component, lazy, Suspense, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'",
  "import type { StudioItem } from '../studio'",
  '',
  'type InstalledComponent = ComponentType<Record<string, unknown>>',
  'type Loader = () => Promise<{ default: InstalledComponent }>',
  '',
  'export const INSTALLED: Record<string, Loader> = {',
]
for (const item of items) {
  if (!item.preview || !item.exportName) continue
  const loader =
    item.exportName === 'default'
      ? `() => import('${item.importPath}').then((m) => ({ default: m.default as InstalledComponent }))`
      : `() => import('${item.importPath}').then((m) => ({ default: (m as unknown as Record<string, unknown>)[${quote(item.exportName)}] as InstalledComponent }))`
  lines.push(`  '${item.id}': ${loader},`)
}
lines.push('}', '', 'export const BLOCKSSO_ITEMS: StudioItem[] = [')
for (const item of items) {
  lines.push(
    '  {',
    `    id: ${quote(item.id)},`,
    "    brand: 'blocksso',",
    `    name: ${quote(item.name)},`,
    "    kind: 'block',",
    `    category: ${quote(item.category)},`,
    `    description: ${quote(item.description)},`,
    `    install: ${quote(item.install)},`,
    `    deps: ${quote(item.deps)},`,
    `    source: ${quote(item.source)},`,
    '    acceptsContent: false,',
    ...(FRAME[item.name] ? [`    frame: ${FRAME[item.name]},`] : []),
    `    preview: ${item.preview ? 'true' : 'false'},`,
    '  },',
  )
}
lines.push(
  ']',
  '',
  'const cache = new Map<string, InstalledComponent>()',
  '',
  'class PreviewBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {',
  '  state = { failed: false }',
  '  static getDerivedStateFromError() {',
  '    return { failed: true }',
  '  }',
  '  render() {',
  '    if (this.state.failed) {',
  '      return <p data-preview-failed className="p-4 text-[12px] text-red-600">This installed block threw while rendering.</p>',
  '    }',
  '    return this.props.children',
  '  }',
  '}',
  '',
  '/*',
  '  A block mounts only when its card nears the viewport, so a catalogue of',
  '  eighty app screens does not run eighty apps at once. The gate scrolls each',
  '  card into view before measuring it, which mounts it the same way.',
  '*/',
  'export function InstalledBlock({ id }: { id: string }) {',
  '  const host = useRef<HTMLDivElement>(null)',
  '  const [near, setNear] = useState(false)',
  '  useEffect(() => {',
  '    const el = host.current',
  '    if (!el) return',
  '    const observer = new IntersectionObserver((entries) => {',
  '      if (entries.some((entry) => entry.isIntersecting)) {',
  '        setNear(true)',
  '        observer.disconnect()',
  '      }',
  '    }, { rootMargin: "500px" })',
  '    observer.observe(el)',
  '    return () => observer.disconnect()',
  '  }, [])',
  '  let Block = cache.get(id)',
  '  if (!Block && near) {',
  '    const load = INSTALLED[id]',
  '    if (!load) return null',
  '    Block = lazy(load)',
  '    cache.set(id, Block)',
  '  }',
  '  return (',
  '    <div ref={host} data-preview-pending={Block ? undefined : ""}>',
  '      {Block ? (',
  '        <PreviewBoundary>',
  '          <Suspense fallback={<p data-preview-pending className="p-4 text-[12px] opacity-60">Loading the installed block…</p>}>',
  '            <Block />',
  '          </Suspense>',
  '        </PreviewBoundary>',
  '      ) : (',
  '        <p data-preview-pending className="p-4 text-[12px] opacity-60">Loading the installed block…</p>',
  '      )}',
  '    </div>',
  '  )',
  '}',
  '',
)
await writeFile(path.join(root, 'src/studio/blocksso.tsx'), lines.join('\n'))

console.log(`installed ${items.length} items, ${written.length} files`)
if (failures.length) {
  console.log(`\n${failures.length} finding(s):`)
  for (const failure of failures) console.log(`  ${failure}`)
}
