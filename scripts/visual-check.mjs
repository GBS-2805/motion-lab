#!/usr/bin/env node
/*
  Visual check for every block preview, in both themes.

  Opens the lab at phone size (390×844), once in light and once in dark, and
  for each block on the Catalogue and then on the Editor saves a screenshot of
  its card and measures what a screenshot would show as broken:

    - content past the card's right or left edge (a control cut off),
    - an empty band below the content (a card taller than its block),
    - text clipped without an ellipsis (an input too narrow for its value,
      a label cut mid-word).

  It also opens every overlay a block serves — a select, a dialog, a command
  palette — and measures the surface it draws:

    - an overlay that is see-through lets the block's own text show through it
      (a value doubled behind the selected row),
    - an overlay that leaves the screen is clipped where it cannot be
      scrolled,
    - text in the overlay with too little contrast against its own background,
      so a theme that inverts a surface without inverting its text is caught.

  The trigger is anything the card marks with `aria-haspopup` or a combobox
  role, so a block added to the catalogue later is opened without teaching
  this file about that block. The dark run is a fresh browser context whose
  `prefers-color-scheme` is dark; it checks that the app actually applied its
  dark theme before measuring anything.

  True 1:1 is gated. Every card is measured at 320, 343 (the reported phone),
  390 and 430 in both themes. The block must sit in a declared-width frame
  with no host transform and no scale, every pixel must be reachable through
  the stage's horizontal scroll, nothing may spill past the frame, and no
  input, textarea or select value may be truncated at that width. The check
  screenshots both ends of every scrollable block at 343.

  Fidelity is gated too. Before the browser opens, every ITEMS entry is
  checked against the file it names: the file must exist, be imported by the
  bench and have a case there, so a preview cannot be a stand-in.

  Usage: start the preview first (`npm run dev`), then

    npm run visual                        every block, both themes
    npm run visual -- --theme dark        one theme (light or dark)
    npm run visual -- --only file-upload  one block, by its card title
    npm run visual -- --surface editor    one surface only
    npm run visual -- --widths 343        one viewport width
    npm run visual -- --workers 4         parallel browser workers
    npm run visual -- --shard 0/16        one slice of the card list

  The card list is split across browser workers, each with its own browser
  tab. --shard splits the same card list across CI jobs; together they cover
  every card, both themes, all requested widths and both surfaces. A coverage
  manifest can be written with --coverage-file and checked with
  --verify-coverage <dir>.

  Screenshots land in artifacts/visual/<surface>/ in light and
  artifacts/visual/dark/<surface>/ in dark, with overlay shots beside them.
  The Chromium Playwright downloads is used by default; set CHROME_PATH to use
  another Chrome. Any finding, low contrast included, exits 1.
*/
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { availableParallelism, homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'artifacts', 'visual')

/* Some cloud VMs ship the browser system libraries in the repo sysroot. */
const sysrootLibs = path.join(root, 'artifacts', 'sysroot', 'root', 'usr', 'lib', 'x86_64-linux-gnu')
if (existsSync(sysrootLibs)) {
  process.env.LD_LIBRARY_PATH = process.env.LD_LIBRARY_PATH ? `${sysrootLibs}:${process.env.LD_LIBRARY_PATH}` : sysrootLibs
}
const sysrootFonts = path.join(root, 'artifacts', 'sysroot', 'fonts.conf')
if (existsSync(sysrootFonts)) {
  process.env.FONTCONFIG_FILE = sysrootFonts
  process.env.FONTCONFIG_PATH = path.dirname(sysrootFonts)
}

const args = process.argv.slice(2)
const flag = (name) => {
  const i = args.indexOf(`--${name}`)
  return i === -1 ? undefined : args[i + 1]
}
const base = (flag('base') ?? 'http://127.0.0.1:3000').replace(/\/$/, '')
const only = flag('only')?.toLowerCase()
const brandFilter = flag('brand')?.toLowerCase()
const offset = Number(flag('offset') ?? 0)
const limit = Number(flag('limit') ?? 0)
const noShots = args.includes('--no-shots')
const surfaceArg = flag('surface')
const themeArg = flag('theme')
const widthArg = flag('widths')
const verifyCoverageArg = flag('verify-coverage')
/* Coverage verification reads JSON manifests only; load the browser driver
   lazily so that job does not need installed dependencies or Chromium. */
const chromium = verifyCoverageArg ? null : (await import('playwright-core')).chromium
const WIDTHS = widthArg
  ? widthArg.split(',').map(Number).filter((width) => width > 0)
  : [320, 343, 390, 430]
const THEMES = themeArg ? [themeArg] : ['light', 'dark']
if (THEMES.some((theme) => theme !== 'light' && theme !== 'dark')) {
  console.error(`--theme must be light or dark, not ${themeArg}.`)
  process.exit(2)
}
const shardFlag = flag('shard')
let shard = null
if (shardFlag !== undefined) {
  const match = /^(\d+)\/(\d+)$/.exec(shardFlag)
  const index = Number(match?.[1])
  const count = Number(match?.[2])
  if (!match || !Number.isInteger(count) || count < 1 || index >= count) {
    console.error(`--shard must be i/n with 0 <= i < n, not ${shardFlag}.`)
    process.exit(2)
  }
  shard = { index, count }
}
/* A block may be skipped explicitly for a documented reason (for example a
   shader that stalls CI's software renderer). Skips are never silent: each
   one is printed and stored in the item report. */
const skipReasons = new Map()
const skipReason = flag('skip-reason') ?? process.env.VISUAL_SKIP_REASON ?? 'Skipped by configuration'
for (const id of [flag('skip') ?? '', process.env.VISUAL_SKIP_ITEMS ?? '']
  .flatMap((value) => value.split(','))
  .map((value) => value.trim())
  .filter(Boolean)) {
  skipReasons.set(id, skipReason)
}
const workerTimeoutFlag = flag('timeout') ?? process.env.VISUAL_WORKER_TIMEOUT
const workerTimeoutSec = workerTimeoutFlag === undefined ? 600 : Number(workerTimeoutFlag)
if (!Number.isFinite(workerTimeoutSec) || workerTimeoutSec <= 0) {
  console.error(`--timeout must be a positive number of seconds, not ${workerTimeoutFlag}.`)
  process.exit(2)
}
const targeted = Boolean(only || brandFilter || offset || limit)
const workersFlag = flag('workers') ?? process.env.VISUAL_WORKERS
const fallbackWorkers = typeof availableParallelism === 'function' ? availableParallelism() : 1
const workers = workersFlag === undefined
  ? (targeted ? 1 : Math.max(1, Math.min(4, Math.floor(fallbackWorkers / 2))))
  : Number(workersFlag)
if (!Number.isInteger(workers) || workers < 1) {
  console.error(`--workers must be a positive integer, not ${workersFlag}.`)
  process.exit(2)
}
const SURFACES = surfaceArg ? [surfaceArg] : ['catalogue', 'editor']
/* A slice of the card list, so a brand with hundreds of blocks can be checked
   in runs that each finish. Shards take every Nth card instead of a
   contiguous block: slow shader-heavy blocks sit together in catalogue order,
   and interleaving gives every runner a similar mix. Each browser worker then
   takes its own interleaved part of the shard list. */
const indicesOf = (total, workerSlice) => {
  const start = offset > 0 ? Math.min(offset, total) : 0
  const end = limit > 0 ? Math.min(total, start + limit) : total
  let indices = Array.from({ length: Math.max(0, end - start) }, (_, i) => start + i)
  if (shard) {
    indices = indices.filter((_, position) => position % shard.count === shard.index)
  }
  if (workerSlice) {
    indices = indices.filter(
      (_, position) => position % workerSlice.count === workerSlice.index,
    )
  }
  return indices
}

async function findChromium() {
  const candidates = [process.env.CHROME_PATH]
  const cache = path.join(homedir(), '.cache', 'ms-playwright')
  if (existsSync(cache)) {
    const entries = await readdir(cache)
    /* The headless shell is the same browser with fewer system libraries, so
       prefer it over the full build for a headless check. */
    for (const entry of entries.filter((name) => name.startsWith('chromium_headless_shell-')).reverse()) {
      candidates.push(
        /* layout of the current Playwright, then the older one */
        path.join(cache, entry, 'chrome-headless-shell-linux64', 'chrome-headless-shell'),
        path.join(cache, entry, 'chrome-linux', 'headless_shell'),
      )
    }
    for (const entry of entries.filter((name) => name.startsWith('chromium-')).reverse()) {
      candidates.push(
        path.join(cache, entry, 'chrome-linux64', 'chrome'),
        path.join(cache, entry, 'chrome-linux', 'chrome'),
        path.join(cache, entry, 'chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'),
      )
    }
  }
  candidates.push(
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  )
  return candidates.find((candidate) => candidate && existsSync(candidate))
}

/* A card's height and the furthest its content reaches, both read from the
   rendered page so the check follows whatever the block actually drew. */
function measureCard(card) {
  if (card.hasAttribute('data-preview-skip') || card.querySelector('[data-no-preview]')) return { skip: true }
  const block = card.querySelector('[data-brand]') ?? card
  const stage = block.querySelector('[data-preview-stage]')
  const frame = block.querySelector('[data-preview-frame]')
  const box = block.getBoundingClientRect()
  const frameRect = frame?.getBoundingClientRect()
  const stageRect = stage?.getBoundingClientRect()
  const declared = Number(frame?.getAttribute('data-preview-width')) || 0
  const padBottom = Number.parseFloat(getComputedStyle(block).paddingBottom) || 0
  const fidelity = []
  const cuts = []
  let bottom = box.top
  let rightSpill = 0
  let leftSpill = 0
  let below = 0
  let rightDetail = ''
  let leftDetail = ''
  /* Name the node that reaches furthest, so a report says what to fix. */
  const nodeDetail = (node, rect) => {
    const id = `${node.tagName.toLowerCase()}${typeof node.className === 'string' && node.className.trim() ? `.${node.className.trim().split(/\s+/).slice(0, 3).join('.')}` : ''}`
    const text = node.children.length ? '' : (node.textContent ?? '').trim().slice(0, 24)
    return `${id}${text ? ` "${text}"` : ''} at ${Math.round(rect.left)}..${Math.round(rect.right)} (w${Math.round(rect.width)})`
  }

  /* A coverflow or a burst can paint its layers outside the frame on purpose.
     Those layers are positioned or transformed; static layout content is not.
     Only static content is checked against the frame and the block's height,
     so the Timeline's off-stage cards do not count as a spill. */
  /* Content inside a scroller the frame owns is reachable by dragging it; only
     content that is cut with no way to scroll to it is a fidelity problem. */
  const scrollReachable = (node) => {
    for (let el = node.parentElement; el && el !== frame; el = el.parentElement) {
      const style = getComputedStyle(el)
      const scrollsX = (style.overflowX === 'auto' || style.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 1
      const scrollsY = (style.overflowY === 'auto' || style.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1
      if (scrollsX && Math.round(node.getBoundingClientRect().right - el.getBoundingClientRect().right) > 0) return true
      if (scrollsY && Math.round(node.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom) > 0) return true
    }
    return false
  }

  const offstage = (node) => {
    for (let el = node; el && el !== frame; el = el.parentElement) {
      const style = getComputedStyle(el)
      if (style.position === 'absolute' || style.position === 'fixed' || style.transform !== 'none') return true
    }
    return false
  }

  /* 1:1: the host may translate the block, never scale it — including a
     uniform fit-scale that pretends a wide block fits a narrow card. */
  for (let node = block; node && node !== card; node = node.parentElement) {
    const match = getComputedStyle(node).transform.match(/^matrix\(([^)]+)\)$/)
    if (!match) continue
    const [a, b, c, d] = match[1].split(',').map(Number)
    if (Math.abs(a - 1) > 0.001 || Math.abs(d - 1) > 0.001 || Math.abs(b) > 0.001 || Math.abs(c) > 0.001) {
      fidelity.push(`host scales the block to ${Number(a.toFixed(2))}×${Number(d.toFixed(2))}, not 1:1`)
      break
    }
  }

  if (!stage || !frame || !frameRect || !stageRect) {
    fidelity.push('no 1:1 stage around the block')
  } else {
    if (Math.abs(frameRect.width - declared) > 1) {
      fidelity.push(`frame draws at ${Math.round(frameRect.width)}px, declared ${declared}px`)
    }
    const reach = Math.round(stage.scrollWidth - stage.clientWidth)
    const overflow = getComputedStyle(stage).overflowX
    if (reach > 1 && overflow !== 'auto' && overflow !== 'scroll') {
      fidelity.push(`stage hides ${reach}px it cannot scroll to`)
    }
    /* The preview itself must fit the phone: the frame is never wider than the
       space its card gives it, so the whole block is on screen at once. */
    if (frameRect.width > stageRect.width + 1) {
      fidelity.push(`frame is ${Math.round(frameRect.width - stageRect.width)}px wider than its card`)
    }
  }

  for (const node of block.querySelectorAll('*')) {
    const rect = node.getBoundingClientRect()
    if (!rect.width || !rect.height) continue
    bottom = Math.max(bottom, rect.bottom)
    /* Geometry inside an <svg> is clipped by the SVG viewport (charts set
       overflow: hidden), and an entry animation such as Recharts' area draw
       can briefly overshoot it. The <svg> box itself is still measured, so a
       chart that is wider than its frame is still reported. */
    if (frameRect && !offstage(node) && !scrollReachable(node) && !node.ownerSVGElement) {
      const spill = Math.round(rect.right - frameRect.right)
      if (spill > rightSpill) {
        rightSpill = spill
        rightDetail = nodeDetail(node, rect)
      }
      const left = Math.round(frameRect.left - rect.left)
      if (left > leftSpill) {
        leftSpill = left
        leftDetail = nodeDetail(node, rect)
      }
      below = Math.max(below, Math.round(rect.bottom - (box.bottom - padBottom)))
    }

    /* A field scrolls its value with no ellipsis: a value wider than the
       field is cut, which is the one thing a text check must catch. */
    if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) {
      if (node.value && node.scrollWidth > node.clientWidth + 1) {
        cuts.push(`${node.tagName.toLowerCase()} cuts "${node.value.slice(0, 32)}" by ${node.scrollWidth - node.clientWidth}px`)
      }
      continue
    }
    /* A select shows its value through one clipped span; a squeezed trigger
       ellipsises the chosen name instead of showing it. */
    if (node.getAttribute('data-slot') === 'select-value') {
      const text = node.textContent.trim()
      if (text && node.scrollWidth > node.clientWidth + 1) {
        cuts.push(`select cuts "${text.slice(0, 32)}" by ${node.scrollWidth - node.clientWidth}px`)
      }
      continue
    }
    /* Only text that is clipped while it could have been shown in full:
       an ellipsis, or a line clamp, is the block saying it is long. */
    const style = getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden') continue
    /* Screen-reader-only text is clipped to a pixel by design: `sr-only`
       hides it with a clip path, and its padding can still leave a wider
       client box, so the clip is the reliable signal. */
    if (node.clientWidth <= 1) continue
    if (style.clipPath && style.clipPath.includes('inset(50%)')) continue
    const clipped = node.scrollWidth - node.clientWidth
    if (clipped <= 1 || style.textOverflow === 'ellipsis') continue
    if (style.webkitLineClamp && style.webkitLineClamp !== 'none') continue
    /* A leaf holds the text itself; a wrapper clips its own animated or
       absolutely placed children, which is the animation, not cut text. */
    if (node.children.length) continue
    const own = Array.from(node.childNodes)
      .filter((child) => child.nodeType === Node.TEXT_NODE)
      .map((child) => child.textContent.trim())
      .join(' ')
    if (!own) continue
    cuts.push(`${node.tagName.toLowerCase()} cuts "${own.slice(0, 32)}" by ${clipped}px`)
  }

  if (rightSpill > 1) fidelity.push(`content spills ${rightSpill}px past the frame's right edge: ${rightDetail}; frame ${Math.round(frameRect.left)}..${Math.round(frameRect.right)}`)
  if (leftSpill > 1) fidelity.push(`content spills ${leftSpill}px past the frame's left edge: ${leftDetail}; frame ${Math.round(frameRect.left)}..${Math.round(frameRect.right)}`)
  if (below > 1) fidelity.push(`content is clipped ${below}px below the block`)

  return {
    title: (card.getAttribute('data-studio-title') ?? card.querySelector('h3')?.textContent ?? '').trim().slice(0, 24),
    item: card.getAttribute('data-studio-item') ?? '',
    width: Math.round(box.width),
    height: Math.round(box.height),
    content: Math.round(bottom - box.top),
    frame: declared,
    'empty below': Math.max(0, Math.round(box.bottom - padBottom - bottom)),
    cuts: cuts.slice(0, 4),
    fidelity: fidelity.slice(0, 4),
  }
}

/* The topmost popup surface on the page, measured in the page itself. A
   transparent surface is the bug behind doubled text: the block's own label
   sits under the popup and shows through the row drawn over it. Contrast is
   read from the surface's own colours, so a dark theme that misses a text
   token fails here even though the surface is opaque. */
function measureOverlay(controlledId) {

  /* Tailwind v4 emits color-mix() results as oklab(), so a plain rgba()
     reader would call every one of them black. */
  const oklabToRgb = ([L, a, b]) => {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
    const linear = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ]
    return linear.map((value) => {
      const v = Math.min(1, Math.max(0, value))
      const srgb = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055
      return Math.round(srgb * 255)
    })
  }
  const parse = (color) => {
    const rgb = color.match(/rgba?\(([^)]+)\)/)
    if (rgb) {
      const parts = rgb[1].split(/[,\s/]+/).filter(Boolean).map(Number)
      return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0, parts.length > 3 ? parts[3] : 1]
    }
    const lab = color.match(/oklab\(([^)]+)\)/)
    if (lab) {
      const parts = lab[1].split(/[\s/]+/).filter(Boolean).map(Number)
      const [r, g, b] = oklabToRgb([parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0])
      return [r, g, b, parts.length > 3 ? parts[3] : 1]
    }
    /* Chrome serialises a resolved color-mix() as color(srgb ...), with the
       channels in 0–1. Reading those as 0–255 turned every mixed colour into
       near-black and reported false contrast failures. */
    const srgb = color.match(/color\(srgb\s+([^)]+)\)/)
    if (srgb) {
      const parts = srgb[1].split(/[\s/]+/).filter(Boolean).map(Number)
      return [
        Math.round((parts[0] ?? 0) * 255),
        Math.round((parts[1] ?? 0) * 255),
        Math.round((parts[2] ?? 0) * 255),
        parts.length > 3 ? parts[3] : 1,
      ]
    }
    return [0, 0, 0, 1]
  }

  const visible = (el) => {
    const rect = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    return (
      rect.width > 1 &&
      rect.height > 1 &&
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      /* A panel fading out is still in the DOM but is not the one this
         trigger opened. */
      Number(style.opacity) > 0.05
    )
  }
  /* The trigger names its panel. Use that panel, so a menu left open by an
     earlier card in the deck cannot be measured as this trigger's surface. */
  let controlled = null
  if (controlledId) {
    const named = document.getElementById(controlledId)
    const surface = named?.closest(
      '[data-slot$="-content"], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]',
    ) ?? named
    if (surface && visible(surface)) controlled = surface
  }
  /* Prefer the actual popup surface. A dialog can contain a nested
     role="dialog" wrapper with no background; measuring that instead of the
     painted content reports a false 0% opacity. */
  const content = [
    ...document.querySelectorAll(
      '[data-slot="select-content"], [data-slot="dialog-content"], [data-slot="alert-dialog-content"], [data-slot="popover-content"], [data-slot="dropdown-menu-content"], [data-slot="menu-content"]',
    ),
  ].filter(visible)
  const dialogs = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].filter(visible)
  const menus = [...document.querySelectorAll('[role="menu"], [role="listbox"]')].filter(visible)
  /* A morphing panel can open a form without any dialog role. Its message
     field is the thing the panel exists for, so measure that panel. */
  const fields = [...document.querySelectorAll('textarea, input[type="text"], input:not([type])')]
    .filter(visible)
    .map((field) => {
      /* The field's own well is a translucent tint; the first opaque ancestor
         above it is the panel the form is drawn on. */
      let panel = field.parentElement
      for (let depth = 0; depth < 6 && panel; depth += 1) {
        const r = panel.getBoundingClientRect()
        const bg = parse(getComputedStyle(panel).backgroundColor)[3]
        if (r.width > 160 && r.height > 100 && bg > 0.9) return panel
        panel = panel.parentElement
      }
      return null
    })
    .filter(Boolean)
  /* A dialog's inner listbox is not the painted surface; prefer the dialog.
     Long catalogues keep other cards' (closed) popups mounted, so filter each
     group to the surfaces on screen before choosing. A stale off-screen
     `data-slot` panel must not hide the dialog this trigger just opened. */
  const onScreen = (list) =>
    list.filter((el) => {
      const r = el.getBoundingClientRect()
      /* A page-sized role="menu" (an app shell) is not a popup: require the
         panel's own top edge to be on screen. */
      return r.top > -8 && r.top < innerHeight && r.bottom > 0 && r.right > 0 && r.left < innerWidth
    })
  const groups = [content, dialogs, menus, fields].map(onScreen)
  const surfaces = controlled ? [controlled] : (groups.find((list) => list.length) ?? [])
  if (!surfaces.length) return null
  let surface = surfaces[surfaces.length - 1]
  /* Some panels animate their surface on an inner layer and keep the dialog
     wrapper itself transparent, so read the layer that actually paints. */
  const painted = (el) => {
    const style = getComputedStyle(el)
    const alpha = parse(style.backgroundColor)[3] * (Number(style.opacity) || 1)
    return alpha >= 0.99
  }
  if (!painted(surface)) {
    const box = surface.getBoundingClientRect()
    const cover = [...surface.querySelectorAll('*')].find((child) => {
      const r = child.getBoundingClientRect()
      return (
        r.width >= box.width * 0.9 &&
        r.height >= box.height * 0.9 &&
        Math.abs(r.top - box.top) < 2 &&
        Math.abs(r.left - box.left) < 2 &&
        painted(child)
      )
    })
    if (cover) surface = cover
  }
  /* A listbox or menu body often sits inside the painted popover shell. */
  if (!painted(surface)) {
    let parent = surface.parentElement
    for (let depth = 0; depth < 6 && parent && parent !== document.body; depth += 1) {
      const r = parent.getBoundingClientRect()
      if (r.width > 40 && r.height > 40 && painted(parent)) {
        surface = parent
        break
      }
      parent = parent.parentElement
    }
  }
  /* A full-bleed viewer paints a scrim behind the dialog rather than around
     it: the text sits on that layer, so that is what it is measured against. */
  let scrim = null
  if (!painted(surface)) {
    const box = surface.getBoundingClientRect()
    scrim = [...document.querySelectorAll('[class*="fixed"], [class*="absolute"]')].find((el) => {
      if (el === surface || surface.contains(el)) return false
      const r = el.getBoundingClientRect()
      const alpha = parse(getComputedStyle(el).backgroundColor)[3]
      return (
        alpha >= 0.5 &&
        r.width >= box.width * 0.98 &&
        r.height >= box.height * 0.98 &&
        r.top <= box.top + 1 &&
        r.left <= box.left + 1
      )
    })
    if (scrim && painted(scrim)) surface = scrim
  }
  const rect = surface.getBoundingClientRect()
  const style = getComputedStyle(surface)
  const findings = []
  const lum = ([r, g, b]) => {
    const f = (value) => {
      const v = value / 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const contrast = (a, b) => {
    const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x)
    return (l1 + 0.05) / (l2 + 0.05)
  }
  /* The colour actually behind the text: the nearest ancestor that paints an
     opaque background, ending at the page. */
  const backdrop = (el) => {
    let base = null
    for (let node = el; node; node = node.parentElement) {
      const [r, g, b, a] = parse(getComputedStyle(node).backgroundColor)
      if (a >= 0.99) {
        base = [r, g, b]
        break
      }
    }
    if (!base) {
      const [r, g, b, a] = parse(getComputedStyle(document.body).backgroundColor)
      base = a >= 0.99 ? [r, g, b] : [255, 255, 255]
    }
    /* Text inside a dialog over a dimming scrim sits on the scrim, not on the
       page underneath it, so mix the two the way the browser draws them. */
    if (scrim) {
      const [r, g, b, a] = parse(getComputedStyle(scrim).backgroundColor)
      if (a >= 0.5) return [0, 1, 2].map((i) => Math.round([r, g, b][i] * a + base[i] * (1 - a)))
    }
    return base
  }

  /* A dialog over a dimming scrim is not see-through: the two layers together
     are what a reader sees, so judge their combined opacity. */
  const ownAlpha = parse(style.backgroundColor)[3] * (Number(style.opacity) || 1)
  const scrimAlpha = scrim ? parse(getComputedStyle(scrim).backgroundColor)[3] : 0
  const opacity = 1 - (1 - ownAlpha) * (1 - scrimAlpha)
  /* A dimming scrim at 85% or more is the standard way to put a full-bleed
     viewer over a page: it reads as opaque, so it is not a see-through bug. */
  const dimmed = scrimAlpha >= 0.85
  /* A blurred glass panel is meant to show the page through it. Its 55% fill
     is a design choice, not an accidental transparent surface. */
  const glass =
    (style.backdropFilter && style.backdropFilter !== 'none') ||
    (scrim && getComputedStyle(scrim).backdropFilter !== 'none')
  if (opacity < 0.99 && !dimmed && !glass) {
    findings.push(
      `surface is ${Math.round(opacity * 100)}% opaque, so the block shows through it`,
    )
  }

  const off = []
  if (rect.left < -1) off.push(`${Math.round(-rect.left)}px past the left edge`)
  if (rect.right > innerWidth + 1) off.push(`${Math.round(rect.right - innerWidth)}px past the right edge`)
  if (rect.top < -1) off.push(`${Math.round(-rect.top)}px above the top`)
  if (rect.bottom > innerHeight + 1) off.push(`${Math.round(rect.bottom - innerHeight)}px below the bottom`)
  if (off.length) findings.push(`overlay runs ${off.join(', ')} of the screen`)

  for (const node of surface.querySelectorAll('*')) {
    const box = node.getBoundingClientRect()
    if (!box.width || !box.height) continue
    if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) {
      if (node.value && node.scrollWidth > node.clientWidth + 1) {
        findings.push(`${node.tagName.toLowerCase()} cuts "${node.value.slice(0, 32)}" by ${node.scrollWidth - node.clientWidth}px`)
      }
      continue
    }
    const own = getComputedStyle(node)
    if (own.display === 'none' || own.visibility === 'hidden' || node.clientWidth <= 1) continue
    /* `sr-only` text is clipped on purpose; its padding can still leave a
       wider client box than the clip suggests. */
    if (own.clipPath && own.clipPath.includes('inset(50%)')) continue
    const clipped = node.scrollWidth - node.clientWidth
    if (clipped > 1 && own.textOverflow !== 'ellipsis' && !(own.webkitLineClamp && own.webkitLineClamp !== 'none') && !node.children.length) {
      const text = Array.from(node.childNodes)
        .filter((child) => child.nodeType === Node.TEXT_NODE)
        .map((child) => child.textContent.trim())
        .join(' ')
      if (text) findings.push(`${node.tagName.toLowerCase()} cuts "${text.slice(0, 32)}" by ${clipped}px`)
    }

    if (node.children.length) continue
    const text = Array.from(node.childNodes)
      .filter((child) => child.nodeType === Node.TEXT_NODE)
      .map((child) => child.textContent.trim())
      .join(' ')
    if (!text) continue
    const ratio = contrast(parse(own.color), backdrop(node))
    const size = Number.parseFloat(own.fontSize) || 16
    const weight = Number(own.fontWeight) || 400
    const large = size >= 24 || (size >= 18.66 && weight >= 700)
    const minimum = large ? 3 : 4.5
    if (ratio < minimum) {
      findings.push(
        `${node.tagName.toLowerCase()} text "${text.slice(0, 24)}" is ${ratio.toFixed(1)}:1 on its background`,
      )
    }
  }

  return {
    rect: {
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    },
    findings: findings.slice(0, 6),
  }
}

/* Whether a popup is still on the page, read with the same rule as above. */
function overlayIsOpen() {
  return Boolean(
    [...document.querySelectorAll(
      '[data-slot="select-content"], [data-slot="dialog-content"], [data-slot="alert-dialog-content"], [data-slot="popover-content"], [data-slot="dropdown-menu-content"], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]',
    )].find((el) => {
      const rect = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      return rect.width > 1 && rect.height > 1 && style.display !== 'none' && style.visibility !== 'hidden'
    }),
  )
}

const chromiumPath = verifyCoverageArg ? null : await findChromium()
if (!verifyCoverageArg && !chromiumPath) {
  console.error(
    'No Chromium found. Run `npx playwright-core install chromium` or set CHROME_PATH.',
  )
  process.exit(2)
}

const lab = verifyCoverageArg ? null : await fetch(`${base}/lab`).catch(() => null)
if (!verifyCoverageArg && !lab?.ok) {
  console.error(`The preview is not answering at ${base}/lab. Run \`npm run dev\` first.`)
  process.exit(2)
}

const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'block'

/* Resolve the bench's import specifier the way Vite does for this app. */
const resolveImport = (spec) => {
  const base = spec.startsWith('@/')
    ? path.join(root, 'src', spec.slice(2))
    : spec.startsWith('.')
      ? path.resolve(root, 'src/app/studio', spec)
      : null
  if (!base) return null
  for (const candidate of [base, `${base}.tsx`, `${base}.ts`, path.join(base, 'index.tsx')]) {
    if (existsSync(candidate)) return path.resolve(candidate)
  }
  return path.resolve(base)
}

/* A preview is the installed file or it is not checked: every ITEMS source
   must exist, be imported by the bench, and be reached by a bench case. */
async function checkFidelity() {
  const studio = await readFile(path.join(root, 'src/studio.ts'), 'utf8')
  const bench = await readFile(path.join(root, 'src/app/studio/Block.tsx'), 'utf8')
  const start = studio.indexOf('export const ITEMS')
  const end = studio.indexOf('export const TOTALS')
  const items = [...studio.slice(start, end).matchAll(/\bid:\s*'([^']+)'[\s\S]*?\bsource:\s*'([^']+)'/g)]
    .map((match) => ({ id: match[1], source: match[2] }))
  const imports = [...bench.matchAll(/import\s+(?:([A-Za-z0-9_$]+)|\{([^}]+)\})\s+from\s+'([^']+)'/g)]
    .map((match) => ({
      names: (match[1] ?? match[2] ?? '')
        .split(',')
        .map((name) => name.trim().split(/\s+as\s+/).pop())
        .filter(Boolean),
      file: resolveImport(match[3]),
    }))
  /* The import lines themselves must not count as a render. */
  const rendered = bench.replace(/^import[^\n]*\n/gm, '')
  const findings = []
  for (const item of items) {
    const file = path.resolve(root, item.source)
    const text = await readFile(file, 'utf8').catch(() => null)
    if (text === null) {
      findings.push(`${item.id}: ${item.source} does not exist`)
      continue
    }
    if (!text.trim()) findings.push(`${item.id}: ${item.source} is empty`)
    const imported = imports.find((entry) => entry.file === file)
    if (!imported) {
      findings.push(`${item.id}: the preview does not import ${item.source}`)
    } else if (!imported.names.some((name) => rendered.includes(name))) {
      findings.push(`${item.id}: ${item.source} is imported but never rendered`)
    }
    if (!rendered.includes(`case '${item.id}'`)) {
      findings.push(`${item.id}: no bench case, so the preview renders nothing`)
    }
  }

  /* Some blocks cannot render from their file alone: the beUI sounds are audio
     recipes, and the charts and data components need their own sample rows.
     Those live in the demo registry (src/app/studio/sounds.tsx and demos-*),
     which the bench renders; their ids are that registry's keys. */
  const demoCovered = new Set()
  for (const file of (await readdir(path.join(root, 'src/app/studio'))).filter(
    (name) => name === 'sounds.tsx' || name.startsWith('demos-'),
  )) {
    const text = await readFile(path.join(root, 'src/app/studio', file), 'utf8').catch(() => '')
    for (const match of text.matchAll(/^\s*['"]([a-z0-9-]+)['"]\s*:\s*\{?\s*/gm)) demoCovered.add(match[1])
    for (const match of text.matchAll(/^\s*['"]([a-z0-9-]+)['"]\s*:\s*[A-Z]/gm)) demoCovered.add(match[1])
  }
  /* A curated bench case renders the block itself, with no lazy map entry. */
  for (const match of bench.matchAll(/case '([a-z0-9-]+)'/g)) demoCovered.add(match[1])

  /* Generated blocks render through a lazy map rather than a hand-written
     bench case; the map must load the same file the item names. */
  const generated = []
  const modules = [
    ['blocksso', 'InstalledBlock'],
    ['beui', 'BeuiPreview'],
    ['reactbits', 'ReactBitsPreview'],
    ['bencho', 'BenchoPreview'],
  ]
  for (const [brand, previewName] of modules) {
    const generatedText = await readFile(path.join(root, `src/studio/${brand}.tsx`), 'utf8').catch(() => '')
    if (!generatedText) {
      findings.push(`${brand}: src/studio/${brand}.tsx is missing`)
      continue
    }
    /* Split on item boundaries: a single cross-item regex silently swallows
       entries after any item whose fields are ordered differently. */
    const entries = generatedText
      .split(/\n  \{\n/)
      .slice(1)
      .map((block) => {
        const id = block.match(/id: "([^"]+)"/)?.[1]
        const source = block.match(/source: "([^"]*)"/)?.[1]
        if (!id || source === undefined) return null
        return { id, source, preview: /preview: true,/.test(block) }
      })
      .filter(Boolean)
    const mapLoads = new Set(
      [...generatedText.matchAll(/import\((['"])([^'"]+)\1\)/g)].map((match) =>
        path.resolve(root, 'src/studio', match[2]).replace(/\.(tsx|ts|json)$/, '').replace(/\/index$/, ''),
      ),
    )
    const wired = bench.includes(`from '../../studio/${brand}'`) && bench.includes(`<${previewName}`)
    for (const item of entries) {
      if (!item.source) {
        /* Sound and other source-only assets carry no component file. */
        if (item.preview) findings.push(`${item.id}: preview is enabled without a source file`)
        continue
      }
      const file = path.resolve(root, item.source)
      const text = await readFile(file, 'utf8').catch(() => null)
      if (text === null) {
        findings.push(`${item.id}: ${item.source} does not exist`)
        continue
      }
      if (!text.trim()) findings.push(`${item.id}: ${item.source} is empty`)
      if (item.preview && demoCovered.has(item.id)) continue
      if (item.preview) {
        const normalized = file.replace(/\.(tsx|ts|json)$/, '').replace(/\/index$/, '')
        if (!wired || !mapLoads.has(normalized)) {
          findings.push(`${item.id}: not loaded by the ${brand} preview map`)
        }
      }
    }
    generated.push(...entries)
  }
  const allItems = [...items, ...generated]
  console.log(`\nFIDELITY`)
  console.log(
    `  ${allItems.length} items · ${allItems.length - new Set(findings.map((f) => f.split(':')[0])).size} source-true`,
  )
  for (const finding of findings) console.log(`  ${finding}`)
  return findings
}

/* A select, a dialog or a command palette: the accessibility tree names the
   popup, so every block that serves one is opened here. */
const OVERLAY_TRIGGER = '[aria-haspopup], [role="combobox"]'

const checkSlice = async (theme, slice, progress = { items: [], last: '' }) => {
  /* Start same-host workers a few seconds apart: two pages mounting the whole
     catalogue at the same moment can exhaust software WebGL resources. */
  if (slice.index > 0) {
    await new Promise((resolve) => setTimeout(resolve, slice.index * 4000))
  }
  const browser = await chromium.launch({
    executablePath: chromiumPath,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  })
  try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    /* CSS layout is identical at 1x, and software WebGL on CI runners has
       four times fewer pixels to draw for the shader blocks. */
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    /* The app follows this when no theme is stored, which is how the dark
       run gets the same code path a dark-mode visitor gets. */
    colorScheme: theme,
  })
  const page = await context.newPage()
  /* A page with many shader blocks mounted is slow under software WebGL; a
     sweep can raise this when the default 30s is not enough to reach a card. */
  const actionTimeout = Number(process.env.GATE_TIMEOUT ?? 0)
  /* Heavy WebGL previews block their page for tens of seconds while shaders
     compile on a software renderer, so an action can wait longer than a minute. */
  const defaultTimeout = actionTimeout > 0 ? actionTimeout : 180000
  page.setDefaultTimeout(defaultTimeout)
  const errors = []
  let lastMeasured = 'startup'
  page.on('pageerror', (error) => {
    const where = error?.stack?.split('\n').find((line) => line.trim().startsWith('at '))?.trim() ?? 'no stack'
    errors.push(`${theme} [${lastMeasured}]: ${String(error).slice(0, 150)} @ ${where}`)
  })
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    /* A registry demo mounts an <img> with an empty src for one frame. React
       warns about the transient attribute; nothing is left in the DOM and the
       card still renders, so it is not a visual failure. */
    if (text.includes('An empty string (""')) return
    errors.push(`${theme} [${lastMeasured}]: ${text.slice(0, 150)}`)
  })

  const tap = async (locator) => {
    /* Animated blocks never satisfy Playwright's stability wait; scroll the
       element directly instead of waiting for its transforms to settle. */
    await locator.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await page.waitForTimeout(120)
    const box = await locator.boundingBox().catch(() => null)
    /* A trigger inside a clipped preview frame can report no box at all; there
       is nothing for a finger to land on, so leave it to the caller. */
    if (!box) return false
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForTimeout(250)
    return true
  }
  const hold = async (locator) => {
    /* The trigger can be replaced or unmounted between the visibility check
       and the press (a demo that closes its own popup); a missing element is
       simply nothing to hold. */
    const ready = await locator
      .evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
      .then(() => true)
      .catch(() => false)
    if (!ready) return false
    await page.waitForTimeout(120)
    const box = await locator.boundingBox().catch(() => null)
    if (!box) return false
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await page.touchscreen.tap(x, y)
    /* touchscreen.tap cannot be held, so drive the long press through the
       pointer events a finger produces. */
    const pressed = await locator.evaluate(
      (el, point) => {
        /* A real pointer carries page coordinates too; a synthetic event that
           leaves them off reports the client point as a page point, and a
           menu that anchors to pageX/pageY lands far above the card. */
        const page = { pageX: point.x + window.scrollX, pageY: point.y + window.scrollY }
        const init = { bubbles: true, cancelable: true, clientX: point.x, clientY: point.y, ...page, pointerType: 'touch', pointerId: 1, isPrimary: true, buttons: 1 }
        el.dispatchEvent(new PointerEvent('pointerdown', init))
        window.__holdRelease = () =>
          el.dispatchEvent(new PointerEvent('pointerup', { ...init, buttons: 0 }))
      },
      { x, y },
    ).then(() => true).catch(() => false)
    if (!pressed) return false
    await page.waitForTimeout(800)
    await page.evaluate(() => window.__holdRelease?.())
    return true
  }
  const tab = (name) => page.getByRole('button', { name, exact: true }).first()
  /* Catalogue cards only: a block can render its own <li> (the Timeline does),
     and those are not previews to measure. */
  const cards = () =>
    brandFilter
      ? page.locator(`[data-catalogue-item][data-brand="${brandFilter}"]`)
      : page.locator('[data-catalogue-item]')
  const rows = () => page.locator('main [data-studio-block]')

  /* The app's sticky header and tab bar sit over the top of a card when
     Playwright scrolls it into view; hide them only while a card is shot, so
     the screenshot starts at the card's own top edge. */
  const hideChrome = (hidden) =>
    page.evaluate((on) => {
      document.documentElement.classList.toggle('gate-shots', on)
    }, hidden)

  const closeOverlay = async () => {
    await page.keyboard.press('Escape').catch(() => {})
    await page.waitForTimeout(250)
    if (!(await page.evaluate(overlayIsOpen))) return
    /* A surface that ignores Escape still closes on a tap outside it. */
    await page.mouse.click(4, 12).catch(() => {})
    await page.waitForTimeout(300)
    /* Radix keeps the portal until its exit animation ends; a trigger inside
       it is not clickable during that window. Wait it out. */
    for (let attempt = 0; attempt < 10; attempt += 1) {
      if (!(await page.evaluate(overlayIsOpen))) return
      await page.waitForTimeout(100)
    }
  }

  /* Opening a control inside a card can scroll an inner container (for
     example a table wrapper) to bring the control into view. Reset those
     scrollers after the overlay checks so the next width measures the card at
     its real left edge instead of a scrolled position. */
  const resetCardScroll = async (card) => {
    await card
      .evaluate((el) => {
        for (const node of [el, ...el.querySelectorAll('*')]) {
          if (node.scrollLeft) node.scrollLeft = 0
          if (node.scrollTop) node.scrollTop = 0
        }
      })
      .catch(() => {})
  }

  const openOverlays = async (card, dir, prefix) => {
    const triggers = card.locator(OVERLAY_TRIGGER)
    const total = await triggers.count()
    const overlays = []
    for (let i = 0; i < total; i += 1) {
      const trigger = triggers.nth(i)
      if (!(await trigger.isVisible()) || !(await trigger.isEnabled())) continue
      /* An input inside an already-open dialog is part of that dialog, not a
         popup trigger. The dialog demo below mounts open, so skip it. */
      const insideDialog = await trigger
        .evaluate((el) => Boolean(el.closest('[role="dialog"], [role="alertdialog"]')))
        .catch(() => false)
      if (insideDialog) continue
      /* A panel from the card before can still be fading over this one and
         swallow the tap. Put the page back to rest first, unless this trigger
         is already showing its own panel. */
      const alreadyOpen = (await trigger.getAttribute('aria-expanded')) === 'true'
      if (!alreadyOpen && (await page.evaluate(overlayIsOpen))) await closeOverlay()
      /* A trigger can be visible to Playwright but sit outside the viewport;
         its menu would then open off screen. Center it and skip it if the page
         cannot bring it on screen. */
      await trigger.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' })).catch(() => {})
      await page.waitForTimeout(120)
      const pre = await trigger.boundingBox().catch(() => null)
      const view = await page.evaluate(() => [innerWidth, innerHeight])
      if (!pre || pre.x < 0 || pre.y < 0 || pre.x + pre.width > view[0] || pre.y + pre.height > view[1]) continue
      /* Hold the element itself: a trigger can be removed when its panel
         opens, and a locator would then wait for a replacement. */
      const triggerEl = await trigger.elementHandle().catch(() => null)
      const kind =
        (await trigger.getAttribute('aria-haspopup')) ??
        (await trigger.getAttribute('role')) ??
        'popup'
      /* A demo can mount with its popup already open. Tapping the trigger then
         closes it and measures a fading-out surface; measure what the card is
         showing instead. */
      if (!alreadyOpen) await tap(trigger)
      /* A surface off the screen is a menu left behind by an earlier card, not
         this trigger's panel. */
      const onScreen = (found) => {
        if (!found) return null
        const r = found.rect
        return r.y > -8 && r.y < 900 && r.x + r.width > 0 && r.x < 343 ? found : null
      }
      /* A busy catalogue can take more than a second to mount a panel. Poll
         for it instead of measuring once at a fixed delay. */
      let overlay = null
      let controls = null
      const deadline = Date.now() + 20000
      while (!overlay && Date.now() < deadline) {
        controls = await triggerEl
          ?.evaluate((el) => el.getAttribute('aria-controls'))
          .catch(() => null) ?? null
        overlay = onScreen(await page.evaluate(measureOverlay, controls))
        if (!overlay) await page.waitForTimeout(200)
      }
      /* The last poll can land a frame before a slow panel mounts. Give it one
         settle beat and check again before calling the trigger dead. */
      if (!overlay) {
        await page.waitForTimeout(600)
        overlay = onScreen(await page.evaluate(measureOverlay, controls))
      }
      /* Last resort for a dialog: let Playwright read the visible role=dialog
         boxes directly. A hidden app sidebar is full height, so it is skipped. */
      if (!overlay && kind === 'dialog') {
        const openDialogs = page.locator('[role="dialog"]:visible')
        const count = await openDialogs.count()
        for (let j = count - 1; j >= 0; j -= 1) {
          const box = await openDialogs.nth(j).boundingBox().catch(() => null)
          if (!box || box.width < 2 || box.height < 2) continue
          if (box.y < -8 || box.y >= 844 || box.x < 0 || box.x >= 343) continue
          if (box.height >= 840) continue
          overlay = {
            rect: {
              x: Math.round(box.x),
              y: Math.round(box.y),
              width: Math.round(box.width),
              height: Math.round(box.height),
            },
            findings: [],
          }
          break
        }
      }
      /* A dialog opens on a tap. The long-press and right-click fallbacks are
         for context menus; on a dialog they scroll the page and can turn a
         stale panel from another card into a false finding. */
      if (!overlay && kind !== 'dialog') {
        /* The trigger can be replaced (or unmount) when its panel opens, so
           only a trigger still in the document can take the long press. */
        const attached = await trigger.evaluate((el) => el.isConnected).catch(() => false)
        if (attached) await hold(trigger)
        await page.waitForTimeout(700)
        overlay = onScreen(await page.evaluate(measureOverlay, controls))
      }
      if (!overlay && kind !== 'dialog') {
        /* A context menu also opens on a right click, which is what a
           long press stands in for on a phone. */
        const box = await trigger.boundingBox().catch(() => null)
        if (box) {
          await trigger.evaluate((el, point) => {
            el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: point.x, clientY: point.y, button: 2 }))
          }, { x: box.x + box.width / 2, y: box.y + box.height / 2 })
          await page.waitForTimeout(700)
          overlay = onScreen(await page.evaluate(measureOverlay, controls))
        }
      }
      if (!overlay) {
        overlays.push({ label: kind, shot: null, findings: [`${kind} trigger opened nothing`] })
        await closeOverlay()
        continue
      }
      let shot = null
      if (!noShots) {
        const file = path.join(dir, `${prefix}-${kind}.png`)
        /* The surface is portalled to the body, so the shot is the phone view
           the block's card sits in, not just the card. */
        /* An endless animation never becomes stable, so the screenshot waits
           until its timeout. Freeze animations for the evidence shot only; the
           layout was measured before this point. */
        await page.screenshot({ path: file, animations: 'disabled' })
        shot = path.relative(root, file)
      }
      overlays.push({ label: kind, shot, findings: overlay.findings })
      await closeOverlay()
    }
    await resetCardScroll(card)
    return overlays
  }

  /* A block with a script-driven animation never becomes stable, and a plain
     element screenshot then waits until its timeout. The layout was already
     measured, so a bounded wait and a phone-view fallback is enough evidence
     and lets the sweep reach every card. */
  const shoot = async (locator, file) => {
    try {
      await locator.screenshot({ path: file, animations: 'disabled', timeout: 8000 })
    } catch {
      await page.screenshot({ path: file, animations: 'disabled' })
    }
  }
  const itemReports = []
  const recordItem = (entry) => {
    itemReports.push(entry)
    progress.items.push(entry)
    progress.last = `${entry.theme} ${entry.surface} ${entry.title}`
    const detail = entry.reason ? ` · ${entry.reason}` : ''
    console.log(
      `ITEM · ${entry.theme} · ${entry.surface} · ${entry.title} · ${entry.status} · ${entry.seconds.toFixed(1)}s${detail}`,
    )
  }
  const report = async (surface, list, explicitIndices) => {
    const dir = theme === 'light' ? path.join(outDir, surface) : path.join(outDir, theme, surface)
    if (!noShots) await mkdir(dir, { recursive: true })
    const found = []
    const total = await list.count()
    const indices = explicitIndices ?? indicesOf(total, slice)
    for (const i of indices) {
      const card = list.nth(i)
      const meta = await card.evaluate((el) => ({
        skip: el.hasAttribute('data-preview-skip') || Boolean(el.querySelector('[data-no-preview]')),
        item: el.getAttribute('data-studio-item') ?? '',
        title: (el.getAttribute('data-studio-title') ?? el.querySelector('h3')?.textContent ?? '')
          .trim()
          .slice(0, 24),
      }))
      if (only && !slug(meta.title).includes(only)) continue
      if (meta.skip) {
        recordItem({ item: meta.item, title: meta.title, surface, theme, status: 'skipped', seconds: 0, reason: 'no preview' })
        continue
      }
      if (skipReasons.has(meta.item)) {
        recordItem({
          item: meta.item,
          title: meta.title,
          surface,
          theme,
          status: 'skipped',
          seconds: 0,
          reason: skipReasons.get(meta.item),
        })
        continue
      }
      const itemStarted = Date.now()
      const rowsBefore = found.length
      /* Measure each width while the card stays near the viewport. A lazy
         shader-heavy preview mounts once per surface instead of once per
         width pass. */
      for (const viewport of WIDTHS) {
        /* GATE_TRACE names the card a stall is sitting on, and page errors
           carry the card that was on screen when they happened. */
        lastMeasured = `${surface} ${viewport} ${i} ${meta.title}`
        if (process.env.GATE_TRACE) {
          console.log(`trace ${surface} ${theme} ${viewport} ${i} ${meta.title}`)
        }
        await page.setViewportSize({ width: viewport, height: 844 })
        await card.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }))
        /* The app header is sticky; leave room for it so the card's own top is
           not hidden under it in the screenshot. */
        await card.evaluate((el) => {
          const rect = el.getBoundingClientRect()
          window.scrollBy(0, rect.top - 132)
        })
        await page.waitForTimeout(200)
        /* A generated block mounts lazily when it comes near the viewport; wait
           for the component to replace its loading state before measuring. */
        const previewDeadline = Date.now() + defaultTimeout
        while (await card.locator('[data-preview-pending]').count()) {
          if (Date.now() >= previewDeadline) break
          await page.waitForTimeout(100)
        }
        const pendingLeft = Boolean(await card.locator('[data-preview-pending]').count())
        const failedToMount = Boolean(await card.locator('[data-preview-failed]').count())
        /* The frame width is set from a ResizeObserver, so give it two frames to
           settle inside the stage before measuring; otherwise a block can be
           measured while its frame is still the design width. A frame that is
           fitted to its stage must fill that stage: a narrower fitted frame is
           a resize still in flight, not a layout to measure. Web fonts are
           awaited too, so a measurement never lands inside a font swap. */
        await card.evaluate(async (el) => {
          await document.fonts.ready
          const stage = el.querySelector('[data-preview-stage]')
          const frame = el.querySelector('[data-preview-frame]')
          if (!stage || !frame) return
          let last = -1
          for (let i = 0; i < 60; i += 1) {
            const width = frame.getBoundingClientRect().width
            const fitted = frame.hasAttribute('data-preview-fit')
            const filled = !fitted || Math.abs(width - stage.clientWidth) <= 1
            if (width <= stage.clientWidth + 1 && width === last && filled) return
            last = width
            await new Promise((resolve) => requestAnimationFrame(() => resolve()))
          }
        })
        /* Let the block's entry animation finish; a label that is still
           expanding is not a clipped label. */
        await page.waitForTimeout(250)
        const row = await card.evaluate(measureCard)
        if (row.skip) continue
        if (pendingLeft) row.fidelity.push('preview did not finish mounting')
        if (failedToMount) row.fidelity.push('preview threw while mounting')
        const itemIndex = itemPosition.get(row.item)
        const prefix = `${String((itemIndex ?? i) + 1).padStart(2, '0')}-${slug(row.title)}`
        let shot = null
        let rightShot = null
        let overlays = []
        if (viewport === 343 && !noShots) {
          const file = path.join(dir, `${prefix}.png`)
          await hideChrome(true)
          await shoot(card, file)
          shot = path.relative(root, file)
          /* A block wider than the card must be reachable: capture the far end
             as well, so the shot proves nothing is hidden behind the card. */
          const scrollable = await card.evaluate((el) =>
            [...el.querySelectorAll('[data-preview-stage]')].some(
              (stage) => stage.scrollWidth - stage.clientWidth > 1,
            ),
          )
          if (scrollable) {
            await card.evaluate((el) => {
              for (const stage of el.querySelectorAll('[data-preview-stage]')) {
                stage.scrollLeft = stage.scrollWidth
              }
            })
            await page.waitForTimeout(200)
            const rightFile = path.join(dir, `${prefix}-right.png`)
            await shoot(card, rightFile)
            rightShot = path.relative(root, rightFile)
            await hideChrome(false)
            await card.evaluate((el) => {
              for (const stage of el.querySelectorAll('[data-preview-stage]')) stage.scrollLeft = 0
            })
          }
          await hideChrome(false)
        }
        if (viewport === 343) overlays = await openOverlays(card, dir, prefix)
        found.push({ ...row, viewport, overlays, shot, rightShot })
      }
      const cardRows = found.slice(rowsBefore)
      const failures = []
      for (const row of cardRows) {
        if (row['empty below'] > 16) failures.push(`${row['empty below']}px empty below the block`)
        for (const cut of row.cuts) failures.push(cut)
        for (const finding of row.fidelity) failures.push(finding)
        for (const overlay of row.overlays) {
          for (const finding of overlay.findings) failures.push(`${overlay.label}: ${finding}`)
        }
      }
      if (!cardRows.length) failures.push('not measured at any width')
      const uniqueFailures = [...new Set(failures)]
      recordItem({
        item: meta.item,
        title: meta.title,
        surface,
        theme,
        status: uniqueFailures.length ? 'fail' : 'pass',
        seconds: Number(((Date.now() - itemStarted) / 1000).toFixed(1)),
        reason: uniqueFailures.slice(0, 8).join('; '),
      })
      if (surface === 'catalogue') {
        /* Move the finished card out of the viewport. A heavy preview that
           stays mounted keeps rendering and can block the next card's first
           evaluate until the action timeout. */
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
        await page.waitForTimeout(80)
      }
    }
    for (const viewport of WIDTHS) {
      const rows = found.filter((row) => row.viewport === viewport)
      if (viewport === 343 && !noShots) {
        console.log(`\n${surface.toUpperCase()} · ${theme.toUpperCase()} · ${viewport}px`)
        console.table(
          rows.map(({ cuts, fidelity, overlays, shot, rightShot, ...rest }) => ({
            ...rest,
            cuts: cuts.length,
            '1:1': fidelity.length ? 'no' : 'ok',
            overlays: overlays.length,
            shot,
          })),
        )
      } else {
        const bad = rows.filter(
          (row) => row.cuts.length || row.fidelity.length || row['empty below'] > 16,
        ).length
        console.log(
          `${surface.toUpperCase()} · ${theme.toUpperCase()} · ${viewport}px · ${rows.length} checked, ${bad} broken`,
        )
      }
      for (const row of rows) {
        for (const cut of row.cuts) console.log(`  ${row.title}: ${cut}`)
        for (const finding of row.fidelity) console.log(`  ${row.title}: ${finding}`)
        if (row['empty below'] > 16) console.log(`  ${row.title}: ${row['empty below']}px empty below the block`)
        for (const overlay of row.overlays) {
          for (const finding of overlay.findings) {
            console.log(`  ${row.title} · ${overlay.label}: ${finding}`)
          }
        }
      }
    }
    return found
  }

  /* ?bench=1 opens the bench deck (src/app/studio/Editor.tsx). It is the
     editor surface this gate measures; the product's editor is Ink Studio at
     /studio, where blocks cannot be seeded one card at a time. */
  await page.goto(`${base}/lab?bench=1`, { waitUntil: 'domcontentloaded' })
  await page.addStyleTag({
    content: '.gate-shots [data-gate-chrome]{visibility:hidden!important}',
  })
  await page.waitForTimeout(1800)
  const applied = await page.evaluate(() => document.documentElement.dataset.theme)
  if (applied !== theme) {
    errors.push(`${theme}: the page applied ${applied || 'no theme'}, not ${theme}`)
  }

  /* Every card that has a preview to measure. Both surfaces must cover this
     same set; a card with `data-no-preview` is source-only and is skipped. */
  await tap(tab('Catalogue'))
  await page.waitForTimeout(600)
  const totalCards = await cards().count()
  const indices = indicesOf(totalCards, slice)
  console.log(
    `worker · ${theme} · cards ${indices.length ? `${indices.length} (${indices[0] + 1}..${indices[indices.length - 1] + 1})` : 'none'} of ${totalCards} · slice ${slice.index + 1}/${slice.count}`,
  )
  const catalogue = await page.evaluate(
    ({ indices, brand }) => {
      const all = [...document.querySelectorAll('[data-catalogue-item]')]
      const ordered = brand ? all.filter((card) => card.getAttribute('data-brand') === brand) : all
      const previewable = all
        .filter((card) => !card.querySelector('[data-no-preview]'))
        .map((card) => card.getAttribute('data-studio-item'))
        .filter(Boolean)
      const expected = indices
        .map((index) => ordered[index])
        .filter(Boolean)
        .filter((card) => !card.querySelector('[data-no-preview]'))
        .map((card) => card.getAttribute('data-studio-item'))
        .filter(Boolean)
      const positions = Object.fromEntries(
        all
          .map((card, index) => [card.getAttribute('data-studio-item'), index])
          .filter(([id]) => id),
      )
      const titles = Object.fromEntries(
        all
          .map((card) => [
            card.getAttribute('data-studio-item'),
            (card.getAttribute('data-studio-title') ?? '').trim().slice(0, 24),
          ])
          .filter(([id]) => id),
      )
      return { previewable, expected, positions, titles }
    },
    { indices, brand: brandFilter ?? null },
  )
  const previewable = catalogue.previewable
  const expected = catalogue.expected
  const itemPosition = new Map(Object.entries(catalogue.positions))
  const itemTitles = new Map(Object.entries(catalogue.titles ?? {}))

  const results = []
  /* Seed the editor with catalogue blocks, the way a visitor drops them onto
     the bench. Dropping on the Editor avoids switching tabs for every card:
     each tab switch remounts the whole 584-card catalogue. A slice seeds only
     its own cards, so the deck can be covered in runs that each finish. */
  const seedEditor = async (seedIds) => {
    await page.setViewportSize({ width: 343, height: 844 })
    await tap(tab('Editor'))
    await page.waitForTimeout(300)
    /* Seeding runs inside the page: a role query per card is slow once
       hundreds of previews are mounted, and a DOM event does not need to be
       unobstructed by the sticky header or a demo's backdrop. */
    return page.evaluate(async (ids) => {
      const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()))
      const rowCount = () => document.querySelectorAll('[data-studio-block]').length
      const editorSection = () =>
        [...document.querySelectorAll('section')].find((section) =>
          [...section.querySelectorAll('button')].some(
            (button) => button.textContent.trim() === 'Add a block',
          ),
        )
      for (const id of ids) {
        const section = editorSection()
        if (!section) break
        const transfer = new DataTransfer()
        transfer.setData('application/x-studio-item', id)
        section.dispatchEvent(
          new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }),
        )
        await frame()
        await frame()
      }
      return rowCount()
    }, seedIds)
  }
  if (!surfaceArg || surfaceArg === 'catalogue') {
    await tap(tab('Catalogue'))
    await page.waitForTimeout(500)
    const found = await report('catalogue', cards(), indices)
    results.push(...found.map((row) => ({ ...row, surface: 'catalogue', theme })))
  }
  if (!surfaceArg || surfaceArg === 'editor') {
    await page.setViewportSize({ width: 343, height: 844 })
    /* A skipped item is not seeded: its preview must not mount near the rows
       that are measured. */
    const seedIds = expected.filter((id) => !skipReasons.has(id))
    const seeded = await seedEditor(seedIds)
    await tap(tab('Editor'))
    await page.waitForTimeout(600)
    /* The deck holds exactly the seeded blocks, in catalogue order, so its
       rows start at zero even when the catalogue slice did not. */
    const deckIndices = Array.from({ length: await rows().count() }, (_, i) => i)
    if (seedIds.length && !deckIndices.length) {
      errors.push(`${theme}: the editor did not seed (${seeded} rows after drop)`)
    }
    const found = await report('editor', rows(), deckIndices)
    results.push(...found.map((row) => ({ ...row, surface: 'editor', theme })))
  }

  const scannedSurfaces = []
  if (!surfaceArg || surfaceArg === 'catalogue') scannedSurfaces.push('catalogue')
  if (!surfaceArg || surfaceArg === 'editor') scannedSurfaces.push('editor')
  if (!only) {
    for (const surface of scannedSurfaces) {
      for (const id of expected) {
        if (!skipReasons.has(id)) continue
        if (itemReports.some((entry) => entry.item === id && entry.surface === surface)) continue
        recordItem({
          item: id,
          title: itemTitles.get(id) ?? id,
          surface,
          theme,
          status: 'skipped',
          seconds: 0,
          reason: skipReasons.get(id),
        })
      }
    }
  }

  /* Each worker must measure every previewable card in its own slice on each
     surface. Shards and workers together cover the full list. */
  if (!brandFilter && !only) {
    const measured = { catalogue: new Set(), editor: new Set() }
    for (const row of results) {
      if (row.item && measured[row.surface]) measured[row.surface].add(row.item)
    }
    for (const id of expected) {
      if (skipReasons.has(id)) continue
      if ((!surfaceArg || surfaceArg === 'catalogue') && !measured.catalogue.has(id)) {
        errors.push(`${theme}: the catalogue never measured ${id}`)
      }
      if ((!surfaceArg || surfaceArg === 'editor') && !measured.editor.has(id)) {
        errors.push(`${theme}: the editor never measured ${id}`)
      }
    }
  }

  await context.close()
  return { results, errors, previewable, expected, indices, itemReports }
  } finally {
    await browser.close()
  }
}

async function verifyCoverage(dir) {
  const listing = await readdir(dir, { withFileTypes: true }).catch(() => null)
  if (!listing) {
    console.error(`Coverage directory not found: ${dir}`)
    return false
  }
  const files = listing
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => path.join(dir, entry.name))
    .sort()
  if (!files.length) {
    console.error(`No coverage manifests found in ${dir}.`)
    return false
  }
  const manifests = []
  for (const file of files) {
    try {
      manifests.push(JSON.parse(await readFile(file, 'utf8')))
    } catch (error) {
      console.error(`${path.basename(file)}: cannot read manifest (${error.message})`)
      return false
    }
  }
  const base = manifests[0]
  const expected = Array.isArray(base.previewable) ? base.previewable : []
  if (!expected.length) {
    console.error(`${path.basename(files[0])}: no previewable items in manifest`)
    return false
  }
  const expectedSet = new Set(expected)
  const errors = []
  const union = new Map()
  const skipped = new Map()
  for (const manifest of manifests) {
    if (
      !Array.isArray(manifest.previewable) ||
      manifest.previewable.length !== expected.length ||
      manifest.previewable.some((id, index) => id !== expected[index])
    ) {
      errors.push(`manifest ${manifest.shard ?? '?'} has a different previewable item list`)
    }
    for (const entry of manifest.coverage ?? []) {
      const key = `${entry.surface}|${entry.theme}|${entry.viewport}`
      if (!union.has(key)) union.set(key, new Set())
      for (const id of entry.items ?? []) union.get(key).add(id)
    }
    for (const entry of manifest.items ?? []) {
      if (!entry || entry.status !== 'skipped' || !expectedSet.has(entry.item)) continue
      if (!entry.reason || !String(entry.reason).trim()) {
        errors.push(`${entry.item}: skipped without a reason`)
        continue
      }
      skipped.set(`${entry.surface}|${entry.theme}|${entry.item}`, entry.reason)
    }
  }
  /* CI checks one theme per job, so each manifest covers part of the matrix.
     Every requested surface, theme and width must still be covered, even when
     a whole theme or shard failed to write a manifest. */
  const combinations = []
  for (const surface of SURFACES) {
    for (const theme of THEMES) {
      for (const viewport of WIDTHS) combinations.push({ surface, theme, viewport })
    }
  }
  console.log(
    `\nCOVERAGE · ${manifests.length} manifests · ${expected.length} items · ${combinations.length} combinations`,
  )
  let checks = 0
  for (const { surface, theme, viewport } of combinations) {
    const key = `${surface}|${theme}|${viewport}`
    const got = union.get(key) ?? new Set()
    const skippedIds = expected.filter((id) => skipped.has(`${surface}|${theme}|${id}`))
    const missing = expected.filter((id) => !got.has(id) && !skipped.has(`${surface}|${theme}|${id}`))
    const extra = [...got].filter((id) => !expectedSet.has(id))
    console.log(
      `  ${surface} ${theme} ${viewport}px: ${got.size}/${expected.length - skippedIds.length}` +
        (skippedIds.length ? ` · skipped ${skippedIds.length}` : '') +
        (missing.length ? ` · missing ${missing.length}` : '') +
        (extra.length ? ` · unexpected ${extra.length}` : ''),
    )
    if (missing.length) {
      errors.push(
        `${surface} ${theme} ${viewport}px never measured ${missing.slice(0, 5).join(', ')}` +
          (missing.length > 5 ? ` (+${missing.length - 5} more)` : ''),
      )
    }
    if (extra.length) {
      errors.push(`${surface} ${theme} ${viewport}px measured unexpected ${extra.slice(0, 5).join(', ')}`)
    }
    checks += expected.length - skippedIds.length
  }
  const skippedItems = new Map()
  for (const [key, reason] of skipped) {
    const item = key.split('|')[2]
    if (!skippedItems.has(item)) skippedItems.set(item, reason)
  }
  for (const [item, reason] of skippedItems) console.log(`  SKIPPED ${item}: ${reason}`)
  const required = new Set(
    combinations.map(({ surface, theme, viewport }) => `${surface}|${theme}|${viewport}`),
  )
  for (const key of union.keys()) {
    if (!required.has(key)) console.log(`  extra combination measured: ${key.replaceAll('|', ' ')}`)
  }
  if (errors.length) {
    for (const error of errors) console.error(`  ${error}`)
    console.error(`COVERAGE FAILED: ${errors.length} finding(s)`)
    return false
  }
  console.log(
    `COVERAGE OK: ${expected.length} items × ${combinations.length} combinations = ${checks} card checks` +
      (skippedItems.size ? ` · ${skippedItems.size} skipped: ${[...skippedItems.keys()].join(', ')}` : ''),
  )
  return true
}

async function main() {
  const started = Date.now()
  const fidelity = await checkFidelity()
  const sliceCount = Math.max(1, Math.ceil(workers / THEMES.length))
  const tasks = THEMES.flatMap((theme) =>
    Array.from({ length: sliceCount }, (_, index) => ({
      theme,
      slice: { index, count: sliceCount },
    })),
  )
  const concurrency = Math.min(workers, tasks.length)
  console.log(
    `\nRUN · shard ${shard ? `${shard.index}/${shard.count}` : 'all'} · ` +
      `${workers} worker(s) · ${tasks.length} task(s) · ` +
      `${THEMES.join(' + ')} · ${SURFACES.join(' + ')} · ${WIDTHS.join('/')}px`,
  )
  const settled = new Array(tasks.length)
  const progress = tasks.map(() => ({ items: [], last: '' }))
  let nextTask = 0
  const runQueue = async () => {
    for (;;) {
      const index = nextTask
      nextTask += 1
      if (index >= tasks.length) return
      const task = tasks[index]
      let timer
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new Error(
              `hard timeout after ${workerTimeoutSec}s; last item: ${progress[index].last || 'page load'}`,
            ),
          )
        }, workerTimeoutSec * 1000)
      })
      try {
        settled[index] = {
          status: 'fulfilled',
          value: await Promise.race([
            checkSlice(task.theme, task.slice, progress[index]),
            timeout,
          ]),
        }
      } catch (reason) {
        settled[index] = { status: 'rejected', reason }
      } finally {
        clearTimeout(timer)
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => runQueue()))

  const results = []
  const errors = []
  const itemReports = []
  const previewables = []
  for (const [index, outcome] of settled.entries()) {
    const task = tasks[index]
    if (outcome.status === 'rejected') {
      const detail = outcome.reason?.stack ?? String(outcome.reason)
      errors.push(`worker ${task.theme} ${task.slice.index + 1}/${task.slice.count}: ${detail}`)
      console.error(`worker ${task.theme} ${task.slice.index + 1}/${task.slice.count} failed: ${detail}`)
      itemReports.push(...progress[index].items)
      console.error(
        `TIMEOUT · worker ${task.theme} ${task.slice.index + 1}/${task.slice.count} · last item: ${progress[index].last || 'page load'}`,
      )
      continue
    }
    const run = outcome.value
    results.push(...run.results)
    errors.push(...run.errors)
    itemReports.push(...(run.itemReports ?? []))
    if (run.previewable?.length) previewables.push({ task, previewable: run.previewable })
  }
  const previewable = previewables[0]?.previewable ?? []
  for (const entry of previewables.slice(1)) {
    if (
      entry.previewable.length !== previewable.length ||
      entry.previewable.some((id, index) => id !== previewable[index])
    ) {
      errors.push(
        `worker ${entry.task.theme} ${entry.task.slice.index + 1}/${entry.task.slice.count}: the catalogue item list changed between workers`,
      )
    }
  }

  const coverageSets = new Map()
  for (const row of results) {
    if (!row.item) continue
    const key = `${row.surface}|${row.theme}|${row.viewport}`
    if (!coverageSets.has(key)) coverageSets.set(key, new Set())
    coverageSets.get(key).add(row.item)
  }
  const coverage = [...coverageSets.entries()]
    .map(([key, ids]) => {
      const [surface, theme, viewport] = key.split('|')
      return {
        surface,
        theme,
        viewport: Number(viewport),
        count: ids.size,
        items: [...ids].sort(),
      }
    })
    .sort((a, b) =>
      `${a.surface}|${a.theme}|${String(a.viewport).padStart(4, '0')}`.localeCompare(
        `${b.surface}|${b.theme}|${String(b.viewport).padStart(4, '0')}`,
      ),
    )

  if (process.env.GATE_COVERAGE) {
    for (const entry of coverage) {
      console.log(
        `coverage ${entry.surface} ${entry.theme} ${entry.viewport} ${entry.count} ${JSON.stringify(entry.items)}`,
      )
    }
  }

  const coverageFile = flag('coverage-file')
  if (coverageFile) {
    const file = path.resolve(root, coverageFile)
    await mkdir(path.dirname(file), { recursive: true })
    const manifest = {
      shard: shard ? `${shard.index}/${shard.count}` : null,
      workers,
      themes: THEMES,
      widths: WIDTHS,
      surfaces: SURFACES,
      previewable,
      coverage,
      items: itemReports,
    }
    await writeFile(file, `${JSON.stringify(manifest, null, 2)}\n`)
    console.log(`coverage manifest: ${path.relative(root, file)}`)
  }

  const broken = results.filter(
    (row) =>
      row['empty below'] > 16 ||
      row.cuts.length ||
      row.fidelity.length ||
      row.overlays.some((overlay) => overlay.findings.length),
  )
  const counts = THEMES.map((theme) => {
    const list = results.filter((row) => row.theme === theme)
    const bad = list.filter((row) => broken.includes(row))
    return `${theme} ${list.length} checked, ${bad.length} broken`
  }).join(' · ')
  console.log(
    `\n${results.length} card checks · ${broken.length} broken · ${counts}` +
      `\n  screenshots in ${path.relative(root, outDir)}/`,
  )
  console.log(
    `  elapsed ${((Date.now() - started) / 1000).toFixed(1)}s · shard ${shard ? `${shard.index}/${shard.count}` : 'all'} · ${workers} worker(s)`,
  )
  const reportCounts = ['pass', 'fail', 'skipped'].map(
    (status) => `${itemReports.filter((entry) => entry.status === status).length} ${status}`,
  )
  console.log(`  item report: ${itemReports.length} results · ${reportCounts.join(' · ')}`)
  for (const entry of itemReports) {
    if (entry.status === 'skipped') {
      console.log(`  SKIPPED · ${entry.title} (${entry.item}) · ${entry.surface} · ${entry.theme} · ${entry.reason}`)
    }
  }
  for (const entry of itemReports) {
    if (entry.status === 'fail') {
      console.log(`  FAILED · ${entry.title} (${entry.item}) · ${entry.surface} · ${entry.theme} · ${entry.reason}`)
    }
  }
  if (errors.length) console.log(`page errors: ${JSON.stringify(errors.slice(0, 5))}`)
  if (fidelity.length) console.log(`fidelity: ${fidelity.length} finding(s), see above`)
  process.exitCode = broken.length || errors.length || fidelity.length ? 1 : 0
  if (settled.some((outcome) => outcome.status === 'rejected')) {
    /* A timed-out worker can leave a page or browser handle open. Let the
       report flush, then exit with the failure instead of stalling the job. */
    setTimeout(() => process.exit(process.exitCode ?? 1), 250).unref()
  }
}

if (verifyCoverageArg) {
  const ok = await verifyCoverage(path.resolve(root, verifyCoverageArg))
  process.exitCode = ok ? 0 : 1
} else {
  await main()
}
