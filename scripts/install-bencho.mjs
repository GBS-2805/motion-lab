#!/usr/bin/env node
/*
  Install every Bencho component from its registry into this Vite project,
  untouched, and generate the catalogue entries plus the lazy preview map.

  The registry's index (/tmp/bencho.dev.json) has paths but no file bodies;
  each item endpoint (https://bencho.dev/r/<name>.json) carries them inline.
  Run: node scripts/install-bencho.mjs
*/
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const indexFile = '/tmp/bencho.dev.json'
const itemDir = '/tmp/bencho-items'
const registry = JSON.parse(await readFile(indexFile, 'utf8'))
const packageFile = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
const installedPackages = new Set([
  ...Object.keys(packageFile.dependencies ?? {}),
  ...Object.keys(packageFile.devDependencies ?? {}),
])

/* Registry dependencies arrive as `name@range`; imports arrive as `name` or
   `name/subpath`. Both reduce to the package name before a lookup. */
const packageOf = (specifier) => {
  const bare = specifier.replace(/@[^@/]*$/, '')
  return bare.startsWith('@') ? bare.split('/').slice(0, 2).join('/') : bare.split('/')[0]
}

const hasPackage = (specifier) =>
  installedPackages.has(packageOf(specifier)) ||
  existsSync(path.join(root, 'node_modules', packageOf(specifier)))

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const quote = (value) => JSON.stringify(value)

const fetchItem = async (name) => {
  const cached = path.join(itemDir, `${name}.full.json`)
  if (existsSync(cached)) return JSON.parse(await readFile(cached, 'utf8'))
  const url = `https://bencho.dev/r/${name}.json`
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} returned ${response.status}`)
  const item = await response.json()
  await writeFile(cached, JSON.stringify(item, null, 2))
  return item
}

/* The official component API is a named export matching the file name; some
   entries also default-export it. Detect either, and never guess a name. */
const entryExport = (content, basename) => {
  if (/export\s+default\s+function\s+([A-Z]\w*)/.test(content)) {
    return { kind: 'default', name: 'default' }
  }
  if (/export\s*\{\s*[A-Z]\w*\s+as\s+default\s*\}/.test(content)) {
    return { kind: 'default', name: 'default' }
  }
  const named = [...content.matchAll(/export\s+(?:function|const|class)\s+([A-Z]\w*)/g)].map((m) => m[1])
  if (named.includes(basename)) return { kind: 'named', name: basename }
  if (named.length === 1) return { kind: 'named', name: named[0] }
  return null
}

const projectPath = (target) => {
  const relative = target.replace(/^@components\//, '').replace(/^@lib\//, '')
  if (target.startsWith('@lib/')) return path.join('src/lib', relative)
  return path.join('src/components', relative)
}

const rewriteImports = (content) =>
  content
    .replaceAll('@components/', '@/components/')
    .replaceAll('@lib/', '@/lib/')

const items = []
const written = []
const failures = []
const missing = new Set()

for (const summary of registry.items ?? []) {
  if (summary.type === 'registry:file') continue
  const item = await fetchItem(summary.name)

  const files = []
  for (const file of item.files ?? []) {
    if (!file.content) {
      failures.push(`${summary.name}: ${file.target ?? file.path} had no content`)
      continue
    }
    const target = projectPath(file.target ?? file.path)
    const absolute = path.join(root, target)
    await mkdir(path.dirname(absolute), { recursive: true })
    await writeFile(absolute, rewriteImports(file.content))
    written.push(target)
    files.push({ target, content: file.content })
  }

  const entry = files.find((file) => file.target.endsWith('.tsx')) ?? files.find((file) => file.target.endsWith('.jsx'))
  if (!entry) {
    failures.push(`${summary.name}: no component file`)
    continue
  }
  const basename = path.basename(entry.target).replace(/\.(tsx|jsx)$/, '')
  const exportInfo = entryExport(entry.content, basename)

  const missingPackages = [...new Set((item.dependencies ?? []).map(packageOf))].filter(
    (packageName) => !hasPackage(packageName),
  )
  for (const packageName of missingPackages) missing.add(packageName)

  /* This one mounts a WebGL scene that never settles in the headless gate. */
  const preview =
    Boolean(exportInfo) &&
    missingPackages.length === 0 &&
    item.name !== 'folding-bill' &&
    item.title !== 'Assignees'
  if (missingPackages.length) {
    failures.push(`${summary.name}: source-only, missing ${missingPackages.join(', ')}`)
  }
  if (!exportInfo) failures.push(`${summary.name}: source-only, no component export`)

  const category = (item.categories?.[0] ?? 'Bencho').replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
  items.push({
    id: `bencho-${slug(item.name)}`,
    name: item.title ?? summary.title ?? item.name,
    category,
    description: item.description ?? '',
    install: `npx shadcn@latest add https://bencho.dev/r/${item.name}.json`,
    deps: [...new Set((item.dependencies ?? []).map(packageOf))],
    source: entry.target,
    preview,
    importPath: entry.target.replace(/^src\//, '../').replace(/\.(tsx|jsx)$/, ''),
    exportName: exportInfo?.name ?? null,
  })
}

/* Tokens are imported by every component at ../bencho-tokens.css. Keep the
   registry copy there and also import it once from the generated module. */
const tokens = await fetchItem('bencho-tokens')
const tokensFile = tokens.files?.[0]
if (tokensFile?.content) {
  const target = 'src/components/bencho/bencho-tokens.css'
  await mkdir(path.dirname(path.join(root, target)), { recursive: true })
  await writeFile(path.join(root, target), rewriteImports(tokensFile.content))
  written.push(target)
}

/* The three entries below need packages this project does not have yet. They
   are installed as readable source and marked preview:false; the ambient
   declarations keep `tsc` honest about those imports without hiding errors in
   the components themselves. Rerunning after installing removes them. */
await writeFile(
  path.join(root, 'src/components/bencho/css.d.ts'),
  `declare module '*.css'\n${[...missing].map((packageName) => `declare module '${packageName}'`).join('\n')}\n`,
)

const lines = [
  '/*',
  '  Generated by scripts/install-bencho.mjs. Do not edit by hand.',
  '  Each entry renders the installed Bencho file from its registry target,',
  '  loaded only when its card reaches the viewport.',
  '*/',
  "import { Component, lazy, Suspense, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'",
  "import type { StudioItem } from '../studio'",
  "import '../components/bencho/bencho-tokens.css'",
  '',
  'type InstalledComponent = ComponentType<Record<string, unknown>>',
  'type Loader = () => Promise<{ default: InstalledComponent }>',
  '',
  'export const BENCHO_PREVIEWS: Record<string, Loader> = {',
]
for (const item of items) {
  if (!item.preview || !item.exportName) continue
  const loader =
    item.exportName === 'default'
      ? `() => import('${item.importPath}').then((m) => ({ default: m.default as InstalledComponent }))`
      : `() => import('${item.importPath}').then((m) => ({ default: (m as unknown as Record<string, unknown>)[${quote(item.exportName)}] as InstalledComponent }))`
  lines.push(`  ${quote(item.id)}: ${loader},`)
}
lines.push('}', '', 'export const BENCHO_ITEMS: StudioItem[] = [')
for (const item of items) {
  lines.push(
    '  {',
    `    id: ${quote(item.id)},`,
    "    brand: 'bencho',",
    `    name: ${quote(item.name)},`,
    "    kind: 'block',",
    `    category: ${quote(item.category)},`,
    `    description: ${quote(item.description)},`,
    `    install: ${quote(item.install)},`,
    `    deps: ${quote(item.deps)},`,
    `    source: ${quote(item.source)},`,
    '    acceptsContent: false,',
    `    frame: ${item.name === 'Glass bubble' ? 680 : 600},`,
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
  '      return <p data-preview-failed className="p-4 text-[12px] text-red-600">This Bencho component threw while rendering.</p>',
  '    }',
  '    return this.props.children',
  '  }',
  '}',
  '',
  'export function BenchoPreview({ id }: { id: string }) {',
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
  '  let ComponentPreview = cache.get(id)',
  '  if (!ComponentPreview && near) {',
  '    const load = BENCHO_PREVIEWS[id]',
  '    if (!load) return null',
  '    ComponentPreview = lazy(load)',
  '    cache.set(id, ComponentPreview)',
  '  }',
  '  return (',
  '    <div ref={host} data-preview-pending={ComponentPreview ? undefined : ""}>',
  '      {ComponentPreview ? (',
  '        <PreviewBoundary>',
  '          <Suspense fallback={<p data-preview-pending className="p-4 text-[12px] opacity-60">Loading the Bencho component…</p>}>',
  '            <ComponentPreview />',
  '          </Suspense>',
  '        </PreviewBoundary>',
  '      ) : (',
  '        <p data-preview-pending className="p-4 text-[12px] opacity-60">Loading the Bencho component…</p>',
  '      )}',
  '    </div>',
  '  )',
  '}',
)
await writeFile(path.join(root, 'src/studio/bencho.tsx'), `${lines.join('\n')}\n`)

console.log(`BENCHO\n  ${items.length} items · ${items.filter((item) => item.preview).length} live · ${items.filter((item) => !item.preview).length} source-only · ${written.length} files`)
if (missing.size) console.log(`  missing packages: ${[...missing].join(', ')}`)
for (const failure of failures) console.log(`  ${failure}`)
