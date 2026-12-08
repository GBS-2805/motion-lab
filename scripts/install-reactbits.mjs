#!/usr/bin/env node
/*
  Install the React Bits TypeScript + Tailwind registry (one variant per
  component) into this Vite project and generate the catalogue entries plus
  the lazy preview map.

  Every item is fetched from https://reactbits.dev/r/<name>.json. Components
  whose imports are not installed in this project are written to
  src/vendor/reactbits and marked source-only; they remain readable in the
  catalogue but are not mounted. Run:

    node scripts/install-reactbits.mjs          # install + generate
    node scripts/install-reactbits.mjs --verify # also tsc-fallback failures
*/
import { mkdir, readFile, readdir, rm, rename, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/* These need data the catalogue does not supply; the source stays readable. */
const RUNTIME_SOURCE_ONLY = new Set(['LogoLoop', 'CountUp', 'RotatingText', 'RubberSegment'])
const CACHE = '/tmp/reactbits.dev.json'
const ITEMS_CACHE = '/tmp/rb-items'
const registry = JSON.parse(await readFile(CACHE, 'utf8'))
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
const installed = new Set([
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.devDependencies ?? {}),
])

const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const packageName = (dep) =>
  dep.startsWith('@') ? dep.split('@').slice(0, 2).join('@') : dep.split('@')[0]

/* These four are already installed by hand as the brand's opening set. */
const ALREADY = new Set(['SplitText', 'BlurText', 'ShinyText', 'Dock'])

const CATEGORY = [
  [/text|type|word|letter|scramble|decrypt|split|blur|shiny|count|glitch|rotating/i, 'Text'],
  [
    /background|particle|wave|grid|aurora|beam|noise|gradient|shader|star|galaxy|matrix|dither|veil|slats|cube|ball|eye|logo|pattern|hyperspeed|aero|shape/i,
    'Backgrounds',
  ],
  [
    /card|button|menu|nav|carousel|slider|toggle|input|modal|dock|list|gallery|accordion|tab|tooltip|magnet|click|hover|popover|drawer|chip|switch|loader/i,
    'Components',
  ],
]
const categoryOf = (item) => {
  const haystack = `${item.title} ${item.description ?? ''}`
  return CATEGORY.find(([pattern]) => pattern.test(haystack))?.[1] ?? 'Animations'
}

const barePackage = (spec) => {
  if (spec.startsWith('.') || spec.startsWith('/')) return null
  if (spec.startsWith('@/')) return null
  if (spec.startsWith('@')) return spec.split('/').slice(0, 2).join('/')
  return spec.split('/')[0]
}

const items = registry.items.filter((item) => item.name.endsWith('-TS-TW'))
const written = []
const skipped = []
const findings = []
const entries = []

if (!existsSync(ITEMS_CACHE)) await mkdir(ITEMS_CACHE, { recursive: true })

/* Existing vendored item directories stay source-only across reruns. */
const vendoredOnDisk = new Set(
  existsSync(path.join(root, 'src/vendor/reactbits'))
    ? await readdir(path.join(root, 'src/vendor/reactbits'))
    : [],
)

for (const item of items) {
  if (ALREADY.has(item.title)) {
    skipped.push(item.title)
    continue
  }

  const cacheFile = path.join(ITEMS_CACHE, `${item.name}.json`)
  if (!existsSync(cacheFile)) {
    const response = await fetch(`https://reactbits.dev/r/${item.name}.json`)
    if (!response.ok) {
      findings.push(`${item.name}: registry returned ${response.status}`)
      continue
    }
    await writeFile(cacheFile, await response.text())
  }
  const full = JSON.parse(await readFile(cacheFile, 'utf8'))
  const files = (full.files ?? []).filter((file) => typeof file.content === 'string')
  if (!files.length) {
    findings.push(`${item.name}: no inline files`)
    continue
  }

  const missing = new Set()
  for (const file of files) {
    for (const match of file.content.matchAll(/from ['"]([^'"]+)['"]/g)) {
      const name = barePackage(match[1])
      if (name && !installed.has(name) && name !== 'react' && name !== 'react-dom') {
        missing.add(name)
      }
    }
  }

  const titleSlug = slug(full.title ?? item.title)
  const sourceOnly = missing.size > 0 || vendoredOnDisk.has(titleSlug)
  const directory = sourceOnly
    ? path.join(root, 'src/vendor/reactbits', titleSlug)
    : path.join(root, 'src/components/reactbits', titleSlug)

  /* A previous tsc-fallback run may have left the other copy behind. */
  const other = sourceOnly
    ? path.join(root, 'src/components/reactbits', titleSlug)
    : path.join(root, 'src/vendor/reactbits', titleSlug)
  if (existsSync(other)) await rm(other, { recursive: true, force: true })

  for (const file of files) {
    const destination = path.join(directory, file.path)
    await mkdir(path.dirname(destination), { recursive: true })
    await writeFile(destination, file.content)
    written.push(path.relative(root, destination))
  }

  const tsx = files.filter((file) => file.path.endsWith('.tsx'))
  const main =
    tsx.find(
      (file) =>
        path.basename(file.path, '.tsx').toLowerCase() ===
        (full.title ?? item.title).toLowerCase(),
    ) ?? tsx[0]
  if (!main) {
    findings.push(`${item.name}: no .tsx entry file`)
    continue
  }
  if (!/export default/.test(main.content)) {
    findings.push(`${item.name}: ${main.path} has no default export`)
    continue
  }

  const sourcePath = path.join(directory, main.path)
  const source = path.relative(root, sourcePath).split(path.sep).join('/')
  const importPath = `../${source.replace(/^src\//, '').replace(/\.tsx$/, '')}`
  const demo = {}
  if (/\bchildren\??\s*:/.test(main.content)) demo.children = true
  if (/\btext\??\s*:/.test(main.content)) demo.text = true

  entries.push({
    id: `reactbits-${titleSlug}`,
    name: full.title ?? item.title,
    category: categoryOf(full),
    description: (full.description ?? item.description ?? '').replace(/\.$/, '') + '.',
    install: `npx shadcn@latest add @react-bits/${item.name}`,
    deps: [...new Set((full.dependencies ?? item.dependencies ?? []).map(packageName))],
    source,
    importPath,
    demo,
    preview: !sourceOnly && !RUNTIME_SOURCE_ONLY.has(full.title ?? item.title),
  })

  if (missing.size) {
    findings.push(`${item.name}: source-only, needs ${[...missing].join(', ')}`)
  }
}

const quote = (value) => JSON.stringify(value)
const generate = async () => {
  const previews = entries.filter((entry) => entry.preview)
  const lines = [
    '/*',
    '  Generated by scripts/install-reactbits.mjs. Do not edit by hand.',
    '  Every React Bits component is installed as its TypeScript + Tailwind',
    '  registry source. Components needing packages this project does not have',
    '  stay readable under src/vendor/reactbits and are not mounted.',
    '*/',
    "import { Component, lazy, Suspense, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'",
    "import type { StudioItem } from '../studio'",
    '',
    'type InstalledComponent = ComponentType<Record<string, unknown>>',
    'type Loader = () => Promise<{ default: InstalledComponent }>',
    '',
    'const INSTALLED: Record<string, Loader> = {',
  ]
  for (const entry of previews) {
    lines.push(
      `  '${entry.id}': () => import('${entry.importPath}').then((m) => ({ default: m.default as unknown as InstalledComponent })),`,
    )
  }
  lines.push('}', '', 'export const REACTBITS_ITEMS: StudioItem[] = [')
  for (const entry of entries) {
    lines.push(
      '  {',
      `    id: ${quote(entry.id)},`,
      "    brand: 'reactbits',",
      `    name: ${quote(entry.name)},`,
      "    kind: 'block',",
      `    category: ${quote(entry.category)},`,
      `    description: ${quote(entry.description)},`,
      `    install: ${quote(entry.install)},`,
      `    deps: ${quote(entry.deps)},`,
      `    source: ${quote(entry.source)},`,
      '    acceptsContent: false,',
      '    frame: 720,',
      '    align: "center",',
      `    preview: ${entry.preview ? 'true' : 'false'},`,
      '  },',
    )
  }
  lines.push(']', '')
  lines.push('const DEMO: Record<string, Record<string, unknown>> = {')
  for (const entry of previews) {
    if (!entry.demo.children && !entry.demo.text) continue
    const props = [
      entry.demo.children
        ? 'children: <span className="text-2xl font-semibold tracking-tight">React Bits</span>'
        : '',
      entry.demo.text ? 'text: "React Bits"' : '',
    ]
      .filter(Boolean)
      .join(', ')
    lines.push(`  '${entry.id}': { ${props} },`)
  }
  lines.push('};', '')
  lines.push(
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
    '/* Mount only near the viewport: 200 effects must not all run at once. */',
    'export function ReactBitsPreview({ id }: { id: string }) {',
    '  const host = useRef<HTMLDivElement>(null)',
    '  const [near, setNear] = useState(false)',
    '  useEffect(() => {',
    '    const el = host.current',
    '    if (!el) return',
    '    const observer = new IntersectionObserver((records) => {',
    '      if (records.some((record) => record.isIntersecting)) {',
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
    '  const demo = DEMO[id] ?? {}',
    '  return (',
    '    <div',
    '      ref={host}',
    '      data-preview-pending={Block ? undefined : ""}',
    '      className="relative min-h-[300px] w-full overflow-hidden [transform:translateZ(0)]"',
    '    >',
    '      {Block ? (',
    '        <PreviewBoundary>',
    '          <Suspense fallback={<p data-preview-pending className="p-4 text-[12px] opacity-60">Loading the installed block…</p>}>',
    '            <Block {...demo} />',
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
  await writeFile(path.join(root, 'src/studio/reactbits.tsx'), lines.join('\n'))
}

await generate()

if (process.argv.includes('--verify')) {
  /* Any preview that fails this project's strict tsc is moved to vendor and
     marked source-only; types stay on, the catalogue keeps the source. */
  for (let pass = 0; pass < 3; pass += 1) {
    let output = ''
    try {
      execFileSync('npx', ['tsc', '--noEmit'], {
        cwd: root,
        encoding: 'utf8',
        stdio: 'pipe',
      })
      break
    } catch (error) {
      output = `${error.stdout ?? ''}${error.stderr ?? ''}`
    }
    const failed = new Set(
      [...output.matchAll(/^src\/components\/reactbits\/([^/]+)\//gm)].map((match) => match[1]),
    )
    if (!failed.size) {
      console.log('\ntsc still reports errors outside React Bits:')
      console.log(output.split('\n').slice(0, 12).join('\n'))
      break
    }
    for (const entry of entries) {
      const titleSlug = entry.id.replace(/^reactbits-/, '')
      if (!failed.has(titleSlug) || !entry.preview) continue
      entry.preview = false
      entry.source = entry.source.replace('src/components/reactbits/', 'src/vendor/reactbits/')
      const from = path.join(root, 'src/components/reactbits', titleSlug)
      const to = path.join(root, 'src/vendor/reactbits', titleSlug)
      await rm(to, { recursive: true, force: true })
      await rename(from, to)
      console.log(`source-only after tsc: ${entry.name}`)
    }
    await generate()
  }
}

console.log(`installed ${entries.length} React Bits items, ${written.length} files`)
console.log(`live previews ${entries.filter((entry) => entry.preview).length}, source-only ${entries.filter((entry) => !entry.preview).length}`)
if (skipped.length) console.log(`already installed: ${skipped.join(', ')}`)
if (findings.length) {
  console.log(`\n${findings.length} finding(s):`)
  for (const finding of findings) console.log(`  ${finding}`)
}
