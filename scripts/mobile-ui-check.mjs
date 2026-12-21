#!/usr/bin/env node
/*
  Focused Playwright checks for the mobile one-finger editor plan.

  Start the Vite dev server (`npm run dev`), then:

    node scripts/mobile-ui-check.mjs --base http://127.0.0.1:3000 --only frame
    node scripts/mobile-ui-check.mjs --base http://127.0.0.1:3000 --theme light --only frame

  `--theme` is light or dark; when omitted, both run.
  `--only` picks scenarios by name; when omitted, every scenario runs.
  Screenshots land in proof/mobile-ui/. Any failed assertion exits 1.
*/
import { existsSync } from 'node:fs'
import { mkdir, readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'proof', 'mobile-ui')
const args = process.argv.slice(2)
const flag = (name) => {
  const i = args.indexOf(`--${name}`)
  return i === -1 ? undefined : args[i + 1]
}
const base = (flag('base') ?? 'http://127.0.0.1:3000').replace(/\/$/, '')
const only = flag('only')?.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
const themeArg = flag('theme')
const THEMES = themeArg ? [themeArg] : ['light', 'dark']
if (THEMES.some((t) => t !== 'light' && t !== 'dark')) {
  console.error(`--theme must be light or dark, not ${themeArg}.`)
  process.exit(2)
}

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 900 }
const TAG = '[data-testid^="artboard-tag-"]'
const SHEET = 'aside[aria-label="Studio panel"]'

async function findChromium() {
  const candidates = [process.env.CHROME_PATH]
  const cache = path.join(homedir(), '.cache', 'ms-playwright')
  if (existsSync(cache)) {
    const entries = await readdir(cache)
    /* The headless shell needs fewer system libraries, so prefer it. */
    for (const entry of entries.filter((name) => name.startsWith('chromium_headless_shell-')).reverse()) {
      candidates.push(
        path.join(cache, entry, 'chrome-headless-shell-linux64', 'chrome-headless-shell'),
        path.join(cache, entry, 'chrome-linux', 'headless_shell'),
      )
    }
    for (const entry of entries.filter((name) => name.startsWith('chromium-')).reverse()) {
      candidates.push(
        path.join(cache, entry, 'chrome-linux64', 'chrome'),
        path.join(cache, entry, 'chrome-linux', 'chrome'),
      )
    }
  }
  try { candidates.push(chromium.executablePath()) } catch { /* none bundled */ }
  candidates.push('/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser')
  return candidates.find((candidate) => candidate && existsSync(candidate))
}

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

async function visible(locator, message, timeout = 5000) {
  try {
    await locator.waitFor({ state: 'visible', timeout })
  } catch {
    throw new Error(message)
  }
}

async function hidden(locator, message, timeout = 5000) {
  try {
    await locator.waitFor({ state: 'hidden', timeout })
  } catch {
    throw new Error(message)
  }
}

async function eachVisible(locator, run) {
  const count = await locator.count()
  for (let i = 0; i < count; i += 1) {
    const item = locator.nth(i)
    if (await item.isVisible()) await run(item)
  }
}

const controlName = async (locator) =>
  ((await locator.getAttribute('aria-label')) || (await locator.innerText()).trim()).slice(0, 40)

async function waitForAttr(locator, name, value, message, timeout = 5000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if ((await locator.getAttribute(name)) === value) return
    await locator.page().waitForTimeout(50)
  }
  throw new Error(message)
}

function relLum([r, g, b]) {
  const channel = (v) => {
    const s = v / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

function contrastRatio(a, b) {
  const la = relLum(a)
  const lb = relLum(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

function parseColor(value) {
  if (!value) return null
  const text = String(value).trim()
  const rgb = text.match(/^rgba?\(([^)]+)\)$/i)
  if (rgb) {
    const parts = rgb[1].split(',').map((v) => parseFloat(v.trim()))
    if (parts.length >= 3 && parts.slice(0, 3).every(Number.isFinite)) return parts.slice(0, 3)
    return null
  }
  const hex = text.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].split('').map((c) => c + c).join('') : hex[1]
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
  }
  return null
}

async function wordPixelStats(canvas, touch = null, radius = 0) {
  return canvas.evaluate((el, opts) => {
    const ctx = el.getContext('2d')
    if (!ctx || !el.width || !el.height) return null
    const data = ctx.getImageData(0, 0, el.width, el.height).data
    const rect = el.getBoundingClientRect()
    const sx = el.width / rect.width
    const sy = el.height / rect.height
    const cx = opts.touch ? (opts.touch.x - rect.left) * sx : 0
    const cy = opts.touch ? (opts.touch.y - rect.top) * sy : 0
    const R = opts.radius ? opts.radius * ((sx + sy) / 2) : 0
    let grey = 0
    let colored = 0
    let coloredIn = 0
    let coloredOut = 0
    const greys = []
    for (let y = 0; y < el.height; y += 1) {
      for (let x = 0; x < el.width; x += 1) {
        const i = (y * el.width + x) * 4
        if (data[i + 3] < 20) continue
        const r = data[i]
        const g = data[i + 1]
        const b = data[i + 2]
        const spread = Math.max(r, g, b) - Math.min(r, g, b)
        if (spread > 28) {
          colored += 1
          if (opts.touch) {
            const dist = Math.hypot(x - cx, y - cy)
            if (dist <= R + 2) coloredIn += 1
            else coloredOut += 1
          }
        } else {
          grey += 1
          if (data[i + 3] > 200 && spread <= 12) greys.push([r, g, b])
        }
      }
    }
    const greyAvg = greys.length
      ? greys.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0]).map((v) => v / greys.length)
      : null
    return { width: el.width, height: el.height, grey, colored, coloredIn, coloredOut, greyAvg, rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height } }
  }, { touch, radius })
}

async function pixelBytes(canvas) {
  return canvas.evaluate((el) => Array.from(el.getContext('2d').getImageData(0, 0, el.width, el.height).data))
}

async function unchangedOutsideDisc(canvas, before, touch, radius) {
  return canvas.evaluate((el, { before: prev, touch: at, radius: r }) => {
    const ctx = el.getContext('2d')
    const now = ctx.getImageData(0, 0, el.width, el.height).data
    const rect = el.getBoundingClientRect()
    const sx = el.width / rect.width
    const sy = el.height / rect.height
    const cx = (at.x - rect.left) * sx
    const cy = (at.y - rect.top) * sy
    const R = r * ((sx + sy) / 2)
    let checked = 0
    let changed = 0
    for (let y = 0; y < el.height; y += 1) {
      for (let x = 0; x < el.width; x += 1) {
        if (Math.hypot(x - cx, y - cy) <= R + 2) continue
        const i = (y * el.width + x) * 4
        checked += 1
        if (prev[i] !== now[i] || prev[i + 1] !== now[i + 1] || prev[i + 2] !== now[i + 2] || prev[i + 3] !== now[i + 3]) changed += 1
      }
    }
    return { checked, changed }
  }, { before, touch, radius })
}

const shotPath = (theme, name) => path.join(outDir, theme === 'dark' ? name : name.replace(/\.png$/, '-light.png'))

async function openStudio(browser, { theme, viewport = PHONE, mobile = true, canvas = true, reducedMotion = 'no-preference', freshGuide = false }) {
  const context = await browser.newContext({
    viewport,
    hasTouch: mobile,
    isMobile: mobile,
    deviceScaleFactor: 1,
    colorScheme: theme,
    reducedMotion,
  })
  await context.addInitScript(({ theme: nextTheme, canvas: nextCanvas, freshGuide: fresh }) => {
    try {
      localStorage.setItem('lab:theme', nextTheme)
      if (nextCanvas) sessionStorage.setItem('ink-studio-restore-nav', 'canvas')
      /* Returning checks skip the first-run guide; guide checks clear it once,
         then let a reload keep the persisted done value. */
      if (fresh) {
        if (!sessionStorage.getItem('ink-mobile-guide-fresh')) {
          localStorage.removeItem('ink-mobile-guide-v1')
          sessionStorage.setItem('ink-mobile-guide-fresh', '1')
        }
      } else {
        localStorage.setItem('ink-mobile-guide-v1', 'done')
      }
    } catch { /* storage off */ }
  }, { theme, canvas, freshGuide })
  const page = await context.newPage()
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(String(error)))
  await page.goto(`${base}/`, { waitUntil: 'domcontentloaded' })
  await visible(page.locator(TAG).first(), 'Studio canvas did not load', 15000)
  await page.waitForTimeout(350)
  return { context, page, pageErrors }
}

async function scenarioFrame(browser, theme) {
  const { context, page, pageErrors } = await openStudio(browser, { theme })
  try {
    const tag = page.locator(TAG).first()
    await tag.tap()

    const sheet = page.locator(SHEET)
    const frameTab = page.getByRole('button', { name: 'Frame', exact: true })
    const head = page.locator('[data-testid="frame-current-head"]')
    const boardOptions = page.getByRole('button', { name: 'Board options...', exact: true })
    await visible(frameTab, 'Tag chip did not open a sheet with a Frame tab')
    await visible(page.getByRole('button', { name: 'No frame', exact: true }), 'Frame tab has no "No frame" row')
    await visible(boardOptions, 'Frame tab has no "Board options..." row')
    await visible(head, 'Frame tab has no current frame/name header')
    assert(!(await page.locator('#artboard-panel').isVisible().catch(() => false)), 'Tag chip opened ArtboardPanel instead of the Frame tab')

    await eachVisible(sheet.locator('.ns-body button'), async (button) => {
      const box = await button.boundingBox()
      assert(box && box.height >= 44, `Frame tab control "${await controlName(button)}" is ${box?.height ?? 0}px tall, expected at least 44px`)
    })

    const iphoneRow = page.getByRole('button', { name: 'iPhone 16 Pro', exact: true })
    await iphoneRow.scrollIntoViewIfNeeded()
    await page.waitForTimeout(150)
    await iphoneRow.tap()
    await hidden(sheet, 'Picking a frame did not close the Frame sheet')

    const title = page.getByRole('button', { name: 'Board name and frame for iPhone 16 Pro' })
    await visible(title, 'Phone title did not update after picking iPhone 16 Pro')
    const titleText = (await title.innerText()).trim()
    assert(titleText === 'iPhone 16 Pro', `Phone title says "${titleText}"`)
    assert(await title.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), `Phone title is cut off at 390px: "${titleText}"`)

    assert((await tag.locator('text').textContent()).trim() === 'IPHONE', 'Tag label did not update to IPHONE')
    const tagBox = await tag.boundingBox()
    assert(tagBox && tagBox.height >= 44, `Tag chip hit area is ${tagBox?.height ?? 0}px tall, expected at least 44px`)

    await title.tap()
    await visible(frameTab, 'Phone title did not open the Frame tab')
    await visible(head, 'Frame tab header missing after reopening from title')
    const headText = (await head.innerText()).replace(/\s+/g, ' ')
    assert(headText.includes('iPhone 16 Pro') && headText.includes('402×874'), `Frame header is wrong: "${headText}"`)

    const recent = page.locator('[data-testid="frame-recent"]')
    await visible(recent, 'Frame tab has no Recent section')
    await visible(recent.getByRole('button', { name: 'iPhone 16 Pro', exact: true }), 'Recent does not list iPhone 16 Pro')

    await page.screenshot({ path: path.join(outDir, theme === 'dark' ? 'phase1-web-frame.png' : 'phase1-web-frame-light.png') })

    await boardOptions.scrollIntoViewIfNeeded()
    /* The sheet ignores clicks for 300ms after it opens to drop the ghost
       click of the tap that opened it. Wait that window out, or this tap is
       swallowed and the panel never opens. */
    await page.waitForTimeout(350)
    await boardOptions.tap()
    await visible(page.locator('#artboard-panel'), 'Board options did not open ArtboardPanel')
    await hidden(sheet, 'Frame sheet did not close before opening Board options')
    await page.getByRole('button', { name: 'Close artboard options' }).tap()
    await hidden(page.locator('#artboard-panel'), 'ArtboardPanel did not close')

    await page.getByRole('button', { name: 'More studio actions' }).tap()
    const layersRow = page.locator('header').getByRole('button', { name: 'Layers', exact: true })
    await page.waitForTimeout(150)
    await layersRow.scrollIntoViewIfNeeded()
    await page.waitForTimeout(150)
    await layersRow.tap()
    const layerFrameRow = page.locator('[data-testid="layers-frame-row"]')
    await visible(layerFrameRow, 'Layers tab has no Frame shortcut row')
    await page.waitForTimeout(200)
    assert((await layerFrameRow.innerText()).replace(/\s+/g, ' ').includes('Frame · iPhone 16 Pro'), 'Layers Frame row has the wrong label')
    const layerFrameBox = await layerFrameRow.boundingBox()
    assert(layerFrameBox && layerFrameBox.height >= 44, `Layers Frame row is ${layerFrameBox?.height ?? 0}px tall, expected at least 44px`)
    assert((await page.getByText('Artboard Frame', { exact: true }).count()) === 0, 'Layers tab still shows the Artboard Frame preset grid')

    await eachVisible(sheet.locator('button[aria-label]'), async (button) => {
      const label = await button.getAttribute('aria-label')
      if (!/^(Move |Hide |Show |Lock |Unlock )/.test(label || '')) return
      const box = await button.boundingBox()
      assert(box && box.width >= 44 && box.height >= 44, `Layers control "${label}" is ${box?.width ?? 0}×${box?.height ?? 0}px, expected at least 44×44px`)
      assert(!/^Move layer /.test(label || ''), `Layers arrow label "${label}" does not name the layer`)
    })
    assert((await sheet.locator('button[aria-label^="Move "]').count()) > 0, 'Layers tab has no reorder arrows')

    await layerFrameRow.scrollIntoViewIfNeeded()
    await page.waitForTimeout(150)
    await layerFrameRow.tap()
    await visible(frameTab, 'Layers Frame row did not open the Frame tab')
    await visible(head, 'Layers Frame row did not show the Frame tab body')

    assert(pageErrors.length === 0, `Page errors: ${pageErrors.join(' | ')}`)
  } finally {
    await context.close()
  }

  const desktop = await openStudio(browser, { theme, viewport: DESKTOP, mobile: false, canvas: false })
  try {
    const { page } = desktop
    await page.locator('header button').filter({ hasText: 'My first board' }).first().click()
    await visible(page.getByRole('button', { name: /My first board.*390×700/ }), 'Desktop board menu lost its presets')
    await page.getByRole('button', { name: 'Frame...', exact: true }).click()
    await visible(page.getByRole('button', { name: 'Frame', exact: true }), 'Desktop Frame... row did not open the Frame tab')
    await visible(page.locator('[data-testid="frame-current-head"]'), 'Desktop Frame tab body did not render')
    assert(desktop.pageErrors.length === 0, `Desktop page errors: ${desktop.pageErrors.join(' | ')}`)
  } finally {
    await desktop.context.close()
  }
}

async function scenarioWheels(browser, theme) {
  const { context, page, pageErrors } = await openStudio(browser, { theme })
  try {
    const add = page.locator('[data-testid="corner-add-button"]')
    const tools = page.locator('[data-testid="corner-tools-button"]')
    await visible(add, 'No compact Add corner button')
    await visible(tools, 'No compact Tools corner button')
    for (const [name, button] of [['Add', add], ['Tools', tools]]) {
      const box = await button.boundingBox()
      assert(box && box.width >= 44 && box.height >= 44, `Compact ${name} button is ${box?.width ?? 0}×${box?.height ?? 0}px, expected at least 44×44px`)
      assert((await button.getAttribute('aria-label')) === name, `Compact ${name} button has the wrong aria-label`)
      assert((await button.getAttribute('aria-expanded')) === 'false', `Compact ${name} button needs aria-expanded="false"`)
    }
    await hidden(page.locator('[aria-label="Tools magnetic thermal wheel"]'), 'Full Tools wheel should be hidden at start')
    await hidden(page.locator('[aria-label="Assets magnetic thermal wheel"]'), 'Full Assets wheel should be hidden at start')
    await add.focus()
    await page.keyboard.press('Tab')
    const afterAdd = await page.evaluate(() => document.activeElement?.getAttribute('data-testid') || document.activeElement?.tagName || '')
    assert(afterAdd === 'corner-tools-button', `Tab from compact Add lands on ${afterAdd}, expected compact Tools next`)
    await page.evaluate(() => { const el = document.activeElement; if (el instanceof HTMLElement) el.blur() })

    const toolsWord = page.locator('[data-testid="corner-tools-word"]')
    const addWord = page.locator('[data-testid="corner-add-word"]')
    await visible(toolsWord, 'Compact Tools label is not a tool-word canvas')
    await visible(addWord, 'Compact Add label is not a tool-word canvas')
    await waitForAttr(toolsWord, 'data-ready', '1', 'Tools word canvas did not draw')
    await waitForAttr(addWord, 'data-ready', '1', 'Add word canvas did not draw')
    const bg = theme === 'dark' ? [23, 24, 27] : [255, 255, 255]
    for (const [name, word] of [['Tools', toolsWord], ['Add', addWord]]) {
      const rest = await wordPixelStats(word)
      assert(rest && rest.grey > 0, `${name} tool word has no grey pixels at rest`)
      assert(rest.colored === 0, `${name} tool word shows LUT color at rest`)
      const ratio = contrastRatio(rest.greyAvg, bg)
      assert(ratio >= 4.5, `${name} rest grey contrast is ${ratio.toFixed(2)}:1, expected at least 4.5:1`)
    }

    const wordBox = await toolsWord.boundingBox()
    assert(wordBox, 'Tools tool-word canvas has no box')
    const beforeBytes = await pixelBytes(toolsWord)
    const partialX = wordBox.x + wordBox.width * 0.72
    const partialY = wordBox.y + wordBox.height * 0.34
    await page.mouse.move(partialX, partialY)
    await page.waitForTimeout(120)
    const partial = await wordPixelStats(toolsWord, { x: partialX, y: partialY }, 22)
    const outsidePartial = await unchangedOutsideDisc(toolsWord, beforeBytes, { x: partialX, y: partialY }, 22)
    assert(partial && partial.coloredIn > 0, 'Tools word shows no LUT color under a partial pointer reveal')
    assert(partial.coloredOut === 0, 'Tools word shows LUT color outside the reveal disc')
    assert(outsidePartial.changed === 0, 'Tools word changed grey pixels outside the reveal disc')
    await page.screenshot({ path: shotPath(theme, 'phase2-web-wheels-lut-partial.png') })

    const fullX = wordBox.x + wordBox.width * 0.5
    const fullY = wordBox.y + wordBox.height * 0.5
    await page.mouse.move(fullX, fullY)
    await page.waitForTimeout(120)
    const full = await wordPixelStats(toolsWord, { x: fullX, y: fullY }, 22)
    assert(full && full.coloredIn > partial.coloredIn, 'Tools word did not reveal more LUT color at the centre')
    await page.screenshot({ path: shotPath(theme, 'phase2-web-wheels-lut-full.png') })

    await page.mouse.move(195, 500)
    await page.waitForTimeout(100)
    const cooled = await wordPixelStats(toolsWord)
    assert(cooled && cooled.colored === 0 && cooled.grey > 0, 'Tools word did not cool back to grey after pointer leave')

    await toolsWord.dispatchEvent('pointerdown', { pointerId: 9, pointerType: 'touch', clientX: fullX, clientY: fullY, bubbles: true })
    await toolsWord.dispatchEvent('pointermove', { pointerId: 9, pointerType: 'touch', clientX: fullX, clientY: fullY, bubbles: true })
    await page.waitForTimeout(80)
    const touched = await wordPixelStats(toolsWord, { x: fullX, y: fullY }, 22)
    assert(touched && touched.coloredIn > 0, 'Tools word shows no LUT color on touch down')
    await toolsWord.dispatchEvent('pointerup', { pointerId: 9, pointerType: 'touch', clientX: fullX, clientY: fullY, bubbles: true })
    await page.waitForTimeout(80)
    const released = await wordPixelStats(toolsWord)
    assert(released && released.colored === 0, 'Tools word did not cool back to grey on touch release')

    await tools.tap()
    const toolsWheel = page.locator('[aria-label="Tools magnetic thermal wheel"]')
    await visible(toolsWheel, 'Tapping Tools did not open its wheel')
    await waitForAttr(toolsWheel, 'aria-expanded', 'true', 'Expanded Tools wheel needs aria-expanded="true"')
    await hidden(tools, 'Compact Tools button stayed visible while its wheel is open')
    const pen = page.getByRole('button', { name: 'Pen Tool', exact: true })
    await visible(pen, 'Open Tools wheel has no Pen Tool item')
    await page.screenshot({ path: shotPath(theme, 'phase2-web-wheels.png') })

    await page.mouse.move(195, 560)
    await page.mouse.down()
    await page.mouse.move(225, 580, { steps: 3 })
    await page.waitForTimeout(120)
    await hidden(toolsWheel, 'Tools wheel did not hide while the canvas pointer is down')
    await hidden(tools, 'Compact Tools button showed during a canvas drag')
    await page.mouse.up()
    await page.waitForTimeout(150)
    await visible(toolsWheel, 'Tools wheel did not return after the canvas pointer was released')

    await page.mouse.click(195, 560)
    await page.waitForTimeout(120)
    await visible(tools, 'Outside tap did not collapse the wheel to compact buttons')
    await hidden(toolsWheel, 'Tools wheel stayed open after an outside tap')

    await tools.tap()
    await visible(toolsWheel, 'Tools wheel did not reopen')
    const selectTool = page.getByRole('button', { name: /^Select \(double-tap for Direct Select\)$/ })
    await visible(selectTool, 'Tools wheel has no Select item')
    await selectTool.tap()
    await page.waitForTimeout(150)
    await visible(tools, 'Picking a wheel item did not collapse back to the compact corner button')
    await hidden(toolsWheel, 'Tools wheel stayed open after a pick')

    // A mouse pick must not leave a stale ghost-click guard that swallows the
    // next compact button click.
    await tools.tap()
    await visible(toolsWheel, 'Tools wheel did not reopen before the mouse pick')
    await visible(selectTool, 'Tools wheel has no Select item for the mouse pick')
    await selectTool.click()
    await visible(tools, 'A mouse wheel pick did not collapse to the compact Tools button')
    await hidden(toolsWheel, 'Tools wheel stayed open after a mouse pick')
    await tools.click()
    await visible(toolsWheel, 'Compact Tools button did not open after a mouse wheel pick')
    await page.mouse.click(195, 560)
    await visible(tools, 'Outside click did not collapse the wheel after the mouse pick reopen')

    const fitBar = page.locator('[data-testid="thumb-bar-fit"]')
    await fitBar.tap()
    const thumbBar = page.locator('[data-testid="mobile-thumb-bar"]')
    const toast = page.locator('[role="status"]')
    await visible(toast, 'Zoom to fit did not show the status toast')
    const more = page.getByRole('button', { name: 'More studio actions', exact: true })
    await more.tap()
    await page.getByRole('button', { name: 'Focus mode', exact: true }).tap()
    const exit = page.getByRole('button', { name: 'Exit Focus mode' })
    await visible(exit, 'Focus mode did not show the Exit Focus button')
    const exitBox = await exit.boundingBox()
    assert(exitBox && exitBox.width >= 44 && exitBox.height >= 44, `Exit Focus button is ${exitBox?.width ?? 0}×${exitBox?.height ?? 0}px, expected at least 44×44px`)
    assert(exitBox.x + exitBox.width > PHONE.width - 80 && exitBox.y < 100, 'Exit Focus button is not fixed at the top right')
    await hidden(more, 'Top bar stayed visible in Focus mode')
    await hidden(page.locator(TAG).first(), 'Tag chips stayed visible in Focus mode')
    await hidden(page.getByRole('button', { name: 'Open asset yard' }), 'Asset yard tab stayed visible in Focus mode')
    await hidden(thumbBar, 'Thumb bar stayed visible in Focus mode')
    await hidden(add, 'Compact Add button stayed visible in Focus mode')
    await hidden(tools, 'Compact Tools button stayed visible in Focus mode')
    await hidden(toast, 'Toast stayed visible in Focus mode')
    await page.screenshot({ path: shotPath(theme, 'phase2-web-focus.png') })

    await exit.tap()
    await visible(more, 'Exiting Focus mode did not restore the top bar')
    await visible(page.locator(TAG).first(), 'Exiting Focus mode did not restore the tag chips')
    await visible(add, 'Exiting Focus mode did not restore the compact Add button')
    await visible(tools, 'Exiting Focus mode did not restore the compact Tools button')
    await visible(thumbBar, 'Exiting Focus mode did not restore the thumb bar')
    await hidden(exit, 'Exit Focus button stayed visible after leaving Focus mode')

    await more.tap()
    await page.getByRole('button', { name: 'Focus mode', exact: true }).tap()
    await visible(exit, 'Focus mode did not reopen')
    await exit.focus()
    assert(await exit.evaluate((el) => document.activeElement === el), 'Exit Focus button did not take keyboard focus')
    await page.keyboard.press('Enter')
    await hidden(exit, 'Enter on Exit Focus did not exit Focus mode')
    await visible(more, 'Enter on Exit Focus did not restore the top bar')

    await more.tap()
    await page.getByRole('button', { name: 'Focus mode', exact: true }).tap()
    await visible(exit, 'Focus mode did not reopen before Escape')
    await page.keyboard.press('Escape')
    await hidden(exit, 'Escape did not exit Focus mode')
    await visible(more, 'Escape did not restore the top bar')

    await more.tap()
    await page.getByRole('button', { name: 'Focus mode', exact: true }).tap()
    await visible(exit, 'Focus mode did not reopen before resize')
    await page.setViewportSize({ width: 391, height: 844 })
    await hidden(exit, 'Changing screen width did not exit Focus mode')
    await visible(more, 'Changing screen width did not restore the top bar')

    assert(pageErrors.length === 0, `Page errors: ${pageErrors.join(' | ')}`)
  } finally {
    await context.close()
  }

  const reduced = await openStudio(browser, { theme, reducedMotion: 'reduce' })
  try {
    const { page } = reduced
    const toolsWord = page.locator('[data-testid="corner-tools-word"]')
    const tools = page.locator('[data-testid="corner-tools-button"]')
    await visible(toolsWord, 'Reduced-motion run has no Tools word canvas')
    await waitForAttr(toolsWord, 'data-ready', '1', 'Reduced-motion Tools word canvas did not draw')
    assert((await tools.evaluate((el) => getComputedStyle(el).animationName)) === 'none', 'Compact corner button still animates under prefers-reduced-motion')
    const box = await toolsWord.boundingBox()
    assert(box, 'Reduced-motion Tools word has no box')
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5)
    await page.waitForTimeout(100)
    const first = await wordPixelStats(toolsWord, { x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 }, 22)
    const bytesA = await pixelBytes(toolsWord)
    await page.waitForTimeout(180)
    const bytesB = await pixelBytes(toolsWord)
    const second = await wordPixelStats(toolsWord, { x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 }, 22)
    assert(first && first.coloredIn > 0, 'Reduced-motion tool word shows no LUT reveal')
    assert(JSON.stringify(bytesA) === JSON.stringify(bytesB) && second.coloredIn === first.coloredIn, 'Reduced-motion tool word keeps changing while the pointer is still')
    await page.mouse.move(195, 500)
    await page.waitForTimeout(80)
    const rest = await wordPixelStats(toolsWord)
    assert(rest && rest.colored === 0, 'Reduced-motion tool word did not return to grey')
    assert(reduced.pageErrors.length === 0, `Reduced-motion page errors: ${reduced.pageErrors.join(' | ')}`)
  } finally {
    await reduced.context.close()
  }

  const desktop = await openStudio(browser, { theme, viewport: DESKTOP, mobile: false, canvas: false })
  try {
    const { page } = desktop
    const toolsWheel = page.locator('[aria-label="Tools magnetic thermal wheel"]')
    await visible(toolsWheel, 'Desktop Tools wheel is not expanded by default')
    assert((await page.locator('[data-testid="corner-tools-button"]').count()) === 0, 'Desktop shows the phone compact Tools button')
    const more = page.getByRole('button', { name: 'More studio actions', exact: true })
    await more.click()
    const focusRow = page.getByRole('button', { name: 'Focus mode', exact: true })
    await visible(focusRow, 'Desktop More menu has no Focus mode row')
    const rowBox = await focusRow.boundingBox()
    assert(rowBox && rowBox.height >= 44, `Desktop Focus mode row is ${rowBox?.height ?? 0}px tall, expected at least 44px`)
    await focusRow.click()
    const exit = page.getByRole('button', { name: 'Exit Focus mode' })
    await visible(exit, 'Desktop Focus mode did not show the Exit Focus button')
    await hidden(more, 'Desktop TopBar stayed visible in Focus mode')
    await hidden(toolsWheel, 'Desktop wheel stayed visible in Focus mode')
    await hidden(page.locator(TAG).first(), 'Desktop tag chips stayed visible in Focus mode')
    await hidden(page.getByRole('button', { name: 'Undo', exact: true }), 'Desktop bottom bar stayed visible in Focus mode')
    await exit.click()
    await visible(more, 'Desktop Exit Focus did not restore the TopBar')
    await visible(toolsWheel, 'Desktop Tools wheel did not return expanded after Focus mode')
    assert(desktop.pageErrors.length === 0, `Desktop page errors: ${desktop.pageErrors.join(' | ')}`)
  } finally {
    await desktop.context.close()
  }
}

async function scenarioThumbBar(browser, theme) {
  const { context, page, pageErrors } = await openStudio(browser, { theme })
  try {
    const bar = page.locator('[data-testid="mobile-thumb-bar"]')
    await visible(bar, 'Phone thumb bar did not render')
    const barItems = [
      ['undo', 'Undo'],
      ['redo', 'Redo'],
      ['fit', 'Fit'],
      ['layers', 'Layers'],
      ['frame', 'Frame'],
    ]
    for (const [id, label] of barItems) {
      const button = page.locator(`[data-testid="thumb-bar-${id}"]`)
      await visible(button, `Thumb bar is missing the ${label} button`)
      const box = await button.boundingBox()
      assert(box && box.width >= 44 && box.height >= 44, `Thumb bar ${label} button is ${box?.width ?? 0}×${box?.height ?? 0}px, expected at least 44×44px`)
      assert((await button.getAttribute('aria-label')) === label, `Thumb bar ${label} button has the wrong aria-label`)
      const word = page.locator(`[data-testid="thumb-bar-${id}-word"]`)
      await visible(word, `Thumb bar ${label} label is not a tool-word canvas`)
      await waitForAttr(word, 'data-ready', '1', `Thumb bar ${label} word canvas did not draw`)
      assert((await word.getAttribute('data-word')) === label, `Thumb bar ${label} word canvas shows the wrong word`)
    }
    const redoBtn = page.locator('[data-testid="thumb-bar-redo"]')
    assert(await redoBtn.isDisabled(), 'Thumb bar Redo should start disabled')
    assert((await redoBtn.getAttribute('aria-disabled')) === 'true', 'Thumb bar Redo needs aria-disabled="true" when disabled')
    for (const id of ['undo', 'redo']) {
      const button = page.locator(`[data-testid="thumb-bar-${id}"]`)
      const disabled = await button.isDisabled()
      assert((await button.getAttribute('aria-disabled')) === String(disabled), `Thumb bar ${id} aria-disabled must match its disabled state`)
    }
    const barBox0 = await bar.boundingBox()
    assert(barBox0 && barBox0.y + barBox0.height <= PHONE.height - 6, 'Thumb bar is not at the bottom of the phone viewport')
    await page.screenshot({ path: shotPath(theme, 'phase2-web-thumbbar.png') })

    // S15 tool word: resting grey contrast and a LUT reveal under the pointer.
    const fitWord = page.locator('[data-testid="thumb-bar-fit-word"]')
    const rest = await wordPixelStats(fitWord)
    const barBg = theme === 'dark' ? [23, 24, 27] : [255, 255, 255]
    assert(rest && rest.grey > 0, 'Thumb bar Fit label has no grey pixels at rest')
    assert(rest.colored === 0, 'Thumb bar Fit label shows LUT color at rest')
    const restRatio = contrastRatio(rest.greyAvg, barBg)
    assert(restRatio >= 4.5, `Thumb bar Fit rest grey contrast is ${restRatio.toFixed(2)}:1, expected at least 4.5:1`)
    const wordBox = await fitWord.boundingBox()
    assert(wordBox, 'Thumb bar Fit label has no box')
    const beforeBytes = await pixelBytes(fitWord)
    const partialX = wordBox.x + wordBox.width * 0.72
    const partialY = wordBox.y + wordBox.height * 0.34
    await page.mouse.move(partialX, partialY)
    await page.waitForTimeout(120)
    const partial = await wordPixelStats(fitWord, { x: partialX, y: partialY }, 22)
    const outsidePartial = await unchangedOutsideDisc(fitWord, beforeBytes, { x: partialX, y: partialY }, 22)
    assert(partial && partial.coloredIn > 0, 'Thumb bar Fit label shows no LUT color under a partial pointer reveal')
    assert(partial.coloredOut === 0, 'Thumb bar Fit label shows LUT color outside the reveal disc')
    assert(outsidePartial.changed === 0, 'Thumb bar Fit label changed grey pixels outside the reveal disc')
    await page.screenshot({ path: shotPath(theme, 'phase2-web-thumbbar-lut-partial.png') })
    const fullX = wordBox.x + wordBox.width * 0.5
    const fullY = wordBox.y + wordBox.height * 0.5
    await page.mouse.move(fullX, fullY)
    await page.waitForTimeout(120)
    const full = await wordPixelStats(fitWord, { x: fullX, y: fullY }, 22)
    assert(full && full.coloredIn > partial.coloredIn, 'Thumb bar Fit label did not reveal more LUT color at the centre')
    await page.screenshot({ path: shotPath(theme, 'phase2-web-thumbbar-lut-full.png') })
    await page.mouse.move(195, 500)
    await page.waitForTimeout(100)
    const cooled = await wordPixelStats(fitWord)
    assert(cooled && cooled.colored === 0 && cooled.grey > 0, 'Thumb bar Fit label did not cool back to grey after pointer leave')

    // Zoom in/out live in the phone More menu; Fit stays on the bar.
    const more = page.getByRole('button', { name: 'More studio actions', exact: true })
    const fitRow = page.getByRole('button', { name: /Fit Board/ })
    const zoomPercent = async () => {
      await more.tap()
      await visible(fitRow, 'More menu has no Fit Board row with the zoom value')
      const text = await fitRow.innerText()
      await more.tap()
      await page.waitForTimeout(80)
      const m = text.match(/(\d+)%/)
      return m ? Number(m[1]) : 0
    }
    const clickMoreAction = async (name) => {
      await more.tap()
      const row = page.getByRole('button', { name, exact: true })
      await visible(row, `More menu has no ${name} row`)
      await row.tap()
      await page.waitForTimeout(100)
    }
    const z0 = await zoomPercent()
    await more.tap()
    await visible(page.getByRole('button', { name: 'Zoom in', exact: true }), 'More menu has no Zoom in row')
    await visible(page.getByRole('button', { name: 'Zoom out', exact: true }), 'More menu has no Zoom out row')
    await page.getByRole('button', { name: 'Zoom in', exact: true }).tap()
    await page.waitForTimeout(100)
    const z1 = await zoomPercent()
    assert(z1 > z0, `Zoom in did not raise zoom (${z0}% -> ${z1}%)`)
    await clickMoreAction('Zoom out')
    const z2 = await zoomPercent()
    assert(z2 < z1, `Zoom out did not lower zoom (${z1}% -> ${z2}%)`)
    await clickMoreAction('Zoom in')
    await clickMoreAction('Zoom in')
    const zHigh = await zoomPercent()
    assert(zHigh > z0, `Zoom in did not step away from fit (${z0}% -> ${zHigh}%)`)
    await page.locator('[data-testid="thumb-bar-fit"]').tap()
    await page.waitForTimeout(200)
    const zFit = await zoomPercent()
    assert(zFit < zHigh, `Thumb bar Fit did not zoom toward fit (${zHigh}% -> ${zFit}%)`)

    // Keyboard focus moves across the bar (disabled Undo/Redo skipped), shows a
    // focus ring on Layers, and Enter opens the Layers sheet.
    const fitBtn = page.locator('[data-testid="thumb-bar-fit"]')
    await fitBtn.focus()
    assert(await fitBtn.evaluate((el) => document.activeElement === el), 'Thumb bar Fit did not take keyboard focus')
    await page.keyboard.press('Tab')
    const layersBtn = page.locator('[data-testid="thumb-bar-layers"]')
    assert(await layersBtn.evaluate((el) => document.activeElement === el), 'Tab did not move focus from Fit to Layers')
    assert(await layersBtn.evaluate((el) => el.matches(':focus-visible')), 'Thumb bar button did not show a keyboard focus ring')
    await page.keyboard.press('Enter')
    const sheet = page.locator(SHEET)
    await visible(sheet, 'Thumb bar Layers did not open the sheet')
    await visible(page.locator('[data-testid="layers-frame-row"]'), 'Thumb bar Layers did not open the Layers tab')
    await hidden(bar, 'Thumb bar stayed visible behind the Layers sheet')
    await page.waitForTimeout(330)
    await sheet.locator('.ns-top').getByRole('button', { name: 'Close panel' }).tap()
    await hidden(sheet, 'Layers sheet did not close')
    await visible(bar, 'Thumb bar did not return after closing the Layers sheet')

    await page.locator('[data-testid="thumb-bar-frame"]').tap()
    await visible(sheet, 'Thumb bar Frame did not open the sheet')
    await visible(page.locator('[data-testid="frame-current-head"]'), 'Thumb bar Frame did not open the Frame tab')
    await hidden(bar, 'Thumb bar stayed visible behind the Frame sheet')
    await page.waitForTimeout(330)
    await sheet.locator('.ns-top').getByRole('button', { name: 'Close panel' }).tap()
    await hidden(sheet, 'Frame sheet did not close')
    await visible(bar, 'Thumb bar did not return after closing the Frame sheet')

    // Frame change pushes an undo snapshot and shows a toast with Undo.
    const title = page.getByRole('button', { name: /Board name and frame for/ })
    await title.tap()
    await visible(sheet, 'Phone title did not open the Frame tab')
    await page.waitForTimeout(330)
    const iPhoneRow = page.getByRole('button', { name: 'iPhone 16 Pro', exact: true })
    await iPhoneRow.scrollIntoViewIfNeeded()
    await page.waitForTimeout(120)
    await iPhoneRow.tap()
    await hidden(sheet, 'Picking a frame did not close the Frame sheet')
    const newTitle = page.getByRole('button', { name: 'Board name and frame for iPhone 16 Pro' })
    await visible(newTitle, 'Frame change did not update the phone title')
    const barUndo = page.locator('[data-testid="thumb-bar-undo"]')
    assert(!(await barUndo.isDisabled()), 'Thumb bar Undo should enable after a frame change')
    assert((await barUndo.getAttribute('aria-disabled')) === 'false', 'Thumb bar Undo needs aria-disabled="false" when enabled')
    const toast = page.locator('[role="status"]')
    await visible(toast, 'Frame change did not show a status toast')
    const toastText = (await toast.innerText()).replace(/\s+/g, ' ')
    assert(/iPhone 16 Pro/.test(toastText), `Frame toast does not name the frame: "${toastText}"`)
    assert((await toast.getAttribute('aria-live')) === 'polite', 'Toast needs aria-live="polite"')
    const toastUndo = toast.getByRole('button', { name: 'Undo', exact: true })
    await visible(toastUndo, 'Frame toast has no Undo button')
    const undoBox = await toastUndo.boundingBox()
    assert(undoBox && undoBox.width >= 44 && undoBox.height >= 44, `Toast Undo button is ${undoBox?.width ?? 0}×${undoBox?.height ?? 0}px, expected at least 44×44px`)
    assert((await toast.evaluate((el) => getComputedStyle(el).pointerEvents)) === 'none', 'Toast wrapper should not take pointer events')
    assert((await toastUndo.evaluate((el) => getComputedStyle(el).pointerEvents)) === 'auto', 'Toast Undo button needs pointer-events-auto')
    const toastBox = await toast.boundingBox()
    const barBox = await bar.boundingBox()
    assert(toastBox && barBox && toastBox.y + toastBox.height <= barBox.y, 'Toast overlaps the thumb bar')
    await page.screenshot({ path: shotPath(theme, 'phase2-web-undo-toast.png') })
    await toastUndo.tap()
    await page.waitForTimeout(250)
    await visible(page.getByRole('button', { name: 'Board name and frame for My first board' }), 'Undo did not restore the old frame')
    await hidden(toast.getByRole('button', { name: 'Undo', exact: true }), 'Undo button stayed in the toast after Undo ran')

    // Select the starter card, then add the blob with Shift to reach Group.
    await page.touchscreen.tap(135, 495)
    const row = page.locator('[data-testid="mobile-selection-row"]')
    await visible(row, 'Selecting a shape did not show the phone selection row')
    for (const [id, label] of [['edit', 'Edit'], ['duplicate', 'Duplicate'], ['delete', 'Delete'], ['more', 'More']]) {
      const button = page.locator(`[data-testid="sel-action-${id}"]`)
      await visible(button, `Selection row is missing ${label}`)
      const box = await button.boundingBox()
      assert(box && box.width >= 44 && box.height >= 44, `Selection row ${label} is ${box?.width ?? 0}×${box?.height ?? 0}px, expected at least 44×44px`)
    }
    await page.keyboard.down('Shift')
    await page.mouse.click(313, 488)
    await page.keyboard.up('Shift')
    await page.waitForTimeout(150)
    await page.screenshot({ path: shotPath(theme, 'phase2-web-selection.png') })

    const selMore = page.locator('[data-testid="sel-action-more"]')
    await selMore.tap()
    const groupRow = page.getByRole('menuitem', { name: 'Group', exact: true })
    await visible(groupRow, 'Selection More menu has no Group row for 2 selected shapes')
    await visible(page.getByRole('menuitem', { name: 'Arrange in Layers', exact: true }), 'Selection More menu has no Arrange in Layers row')
    await visible(page.getByRole('menuitem', { name: 'Frame options', exact: true }), 'Selection More menu has no Frame options row')
    for (const item of await row.getByRole('menuitem').all()) {
      const box = await item.boundingBox()
      assert(box && box.height >= 44, `Selection More row "${await controlName(item)}" is ${box?.height ?? 0}px tall, expected at least 44px`)
    }
    await groupRow.tap()
    await page.waitForTimeout(150)
    await visible(toast.getByRole('button', { name: 'Undo', exact: true }), 'Grouping did not offer Undo')
    await selMore.tap()
    await visible(page.getByRole('menuitem', { name: 'Ungroup', exact: true }), 'Selection More menu has no Ungroup row after grouping')
    await page.getByRole('menuitem', { name: 'Ungroup', exact: true }).tap()
    await page.waitForTimeout(150)
    await visible(toast.getByRole('button', { name: 'Undo', exact: true }), 'Ungrouping did not offer Undo')

    await selMore.tap()
    await page.getByRole('menuitem', { name: 'Arrange in Layers', exact: true }).tap()
    await visible(sheet, 'Arrange in Layers did not open the sheet')
    await visible(page.locator('[data-testid="layers-frame-row"]'), 'Arrange in Layers did not open the Layers tab')
    await hidden(bar, 'Thumb bar stayed visible behind the selection Layers sheet')
    await hidden(row, 'Selection row stayed visible behind the Layers sheet')
    await hidden(toast, 'Toast stayed visible behind the Layers sheet')
    await page.waitForTimeout(330)
    await sheet.locator('.ns-top').getByRole('button', { name: 'Close panel' }).tap()
    await hidden(sheet, 'Layers sheet did not close from the selection flow')
    await visible(row, 'Selection row did not return after closing the sheet')

    await selMore.tap()
    await page.getByRole('menuitem', { name: 'Frame options', exact: true }).tap()
    await visible(sheet, 'Frame options did not open the sheet')
    await visible(page.locator('[data-testid="frame-current-head"]'), 'Frame options did not open the Frame tab')
    await hidden(row, 'Selection row stayed visible behind the Frame options sheet')
    await page.waitForTimeout(330)
    await sheet.locator('.ns-top').getByRole('button', { name: 'Close panel' }).tap()
    await hidden(sheet, 'Frame options sheet did not close')

    await page.locator('[data-testid="sel-action-edit"]').tap()
    await visible(sheet, 'Edit did not open the inspector sheet')
    await hidden(row, 'Selection row stayed visible behind the inspector sheet')
    await page.waitForTimeout(330)
    await sheet.locator('.ns-top').getByRole('button', { name: 'Close panel' }).tap()
    await hidden(sheet, 'Inspector sheet did not close')

    // Duplicate offers Undo above the selection row; sheets and Focus hide all three.
    await page.locator('[data-testid="sel-action-duplicate"]').tap()
    await page.waitForTimeout(150)
    await visible(toast.getByRole('button', { name: 'Undo', exact: true }), 'Duplicate did not offer Undo')
    const dupToastBox = await toast.boundingBox()
    const rowBox = await row.boundingBox()
    assert(dupToastBox && rowBox && dupToastBox.y + dupToastBox.height <= rowBox.y, 'Toast overlaps the selection row')
    await page.locator('[data-testid="thumb-bar-layers"]').tap()
    await visible(sheet, 'Layers bar did not open while a selection toast was visible')
    await hidden(bar, 'Thumb bar stayed visible behind the sheet with a toast')
    await hidden(row, 'Selection row stayed visible behind the sheet with a toast')
    await hidden(toast, 'Toast stayed visible behind the sheet')
    await page.waitForTimeout(330)
    await sheet.locator('.ns-top').getByRole('button', { name: 'Close panel' }).tap()
    await hidden(sheet, 'Layers sheet did not close after the toast check')
    await visible(toast.getByRole('button', { name: 'Undo', exact: true }), 'Undo toast did not return after closing the sheet')
    await toast.getByRole('button', { name: 'Undo', exact: true }).tap()
    await page.waitForTimeout(200)

    await more.tap()
    await page.getByRole('button', { name: 'Focus mode', exact: true }).tap()
    const exit = page.getByRole('button', { name: 'Exit Focus mode' })
    await visible(exit, 'Focus mode did not open')
    await hidden(bar, 'Thumb bar stayed visible in Focus mode')
    await hidden(row, 'Selection row stayed visible in Focus mode')
    await hidden(toast, 'Toast stayed visible in Focus mode')
    await exit.tap()
    await visible(bar, 'Exiting Focus mode did not restore the thumb bar')
    await visible(row, 'Exiting Focus mode did not restore the selection row')

    // 343px width: the bar, selection row, corners and toast fit without overlap.
    await page.setViewportSize({ width: 343, height: 844 })
    await page.waitForTimeout(300)
    await visible(bar, 'Thumb bar is missing at 343px')
    await visible(row, 'Selection row is missing at 343px')
    const addCorner = page.locator('[data-testid="corner-add-button"]')
    const toolsCorner = page.locator('[data-testid="corner-tools-button"]')
    await visible(addCorner, 'Compact Add button is missing at 343px with a selection')
    await visible(toolsCorner, 'Compact Tools button is missing at 343px with a selection')
    const narrowBar = await bar.boundingBox()
    const narrowRow = await row.boundingBox()
    const overlaps = (a, b) => !!a && !!b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
    for (const [label, loc] of [['Add', addCorner], ['Tools', toolsCorner]]) {
      const box = await loc.boundingBox()
      assert(box && box.width >= 44 && box.height >= 44, `Compact ${label} button is ${box?.width ?? 0}×${box?.height ?? 0}px at 343px, expected at least 44×44px`)
      assert(box && box.x >= 0 && box.x + box.width <= 343 + 1, `Compact ${label} button leaves the viewport at 343px: ${JSON.stringify(box)}`)
      assert(!overlaps(box, narrowRow), `Compact ${label} button overlaps the selection row at 343px`)
      assert(!overlaps(box, narrowBar), `Compact ${label} button overlaps the thumb bar at 343px`)
    }
    assert((await addCorner.getAttribute('aria-label')) === 'Add', 'Compact Add button lost its accessible name at 343px')
    assert((await toolsCorner.getAttribute('aria-label')) === 'Tools', 'Compact Tools button lost its accessible name at 343px')
    assert(narrowBar && narrowBar.x >= 0 && narrowBar.x + narrowBar.width <= 343 + 1, `Thumb bar leaves the viewport at 343px: ${narrowBar?.x ?? 0}..${(narrowBar?.x ?? 0) + (narrowBar?.width ?? 0)}`)
    assert(narrowRow && narrowRow.x >= 0 && narrowRow.x + narrowRow.width <= 343 + 1, `Selection row leaves the viewport at 343px: ${narrowRow?.x ?? 0}..${(narrowRow?.x ?? 0) + (narrowRow?.width ?? 0)}`)
    assert(narrowRow && narrowBar && narrowRow.y + narrowRow.height <= narrowBar.y, 'Selection row overlaps the thumb bar at 343px')
    await page.locator('[data-testid="sel-action-duplicate"]').tap()
    await page.waitForTimeout(150)
    await visible(toast.getByRole('button', { name: 'Undo', exact: true }), 'Duplicate at 343px did not offer Undo')
    const narrowToast = await toast.boundingBox()
    assert(narrowToast && narrowToast.x >= 0 && narrowToast.x + narrowToast.width <= 343 + 1, `Toast leaves the viewport at 343px: ${narrowToast?.x ?? 0}..${(narrowToast?.x ?? 0) + (narrowToast?.width ?? 0)}`)
    assert(narrowToast && narrowRow && narrowToast.y + narrowToast.height <= narrowRow.y, 'Toast overlaps the selection row at 343px')

    assert(pageErrors.length === 0, `Page errors: ${pageErrors.join(' | ')}`)
  } finally {
    await context.close()
  }

  const reduced = await openStudio(browser, { theme, reducedMotion: 'reduce' })
  try {
    const { page } = reduced
    const fitWord = page.locator('[data-testid="thumb-bar-fit-word"]')
    await visible(fitWord, 'Reduced-motion run has no thumb bar Fit label')
    await waitForAttr(fitWord, 'data-ready', '1', 'Reduced-motion thumb bar label did not draw')
    const box = await fitWord.boundingBox()
    assert(box, 'Reduced-motion thumb bar label has no box')
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5)
    await page.waitForTimeout(100)
    const first = await wordPixelStats(fitWord, { x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 }, 22)
    const bytesA = await pixelBytes(fitWord)
    await page.waitForTimeout(180)
    const bytesB = await pixelBytes(fitWord)
    const second = await wordPixelStats(fitWord, { x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 }, 22)
    assert(first && first.coloredIn > 0, 'Reduced-motion thumb bar label shows no LUT reveal')
    assert(JSON.stringify(bytesA) === JSON.stringify(bytesB) && second.coloredIn === first.coloredIn, 'Reduced-motion thumb bar label keeps changing while the pointer is still')
    assert((await page.locator('[data-testid="thumb-bar-fit"]').evaluate((el) => getComputedStyle(el).animationName)) === 'none', 'Thumb bar button still animates under prefers-reduced-motion')
    assert(reduced.pageErrors.length === 0, `Reduced-motion page errors: ${reduced.pageErrors.join(' | ')}`)
  } finally {
    await reduced.context.close()
  }
}

async function touchStart(page, x, y) {
  const client = await page.context().newCDPSession(page)
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y, id: 1, radiusX: 6, radiusY: 6, force: 1 }],
  })
  return client
}

async function touchDrag(page, x1, y1, x2, y2, { duration = 420, steps = 8, hold = 40 } = {}) {
  const client = await touchStart(page, x1, y1)
  try {
    await page.waitForTimeout(hold)
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t, id: 1, radiusX: 6, radiusY: 6, force: 1 }],
      })
      await page.waitForTimeout(Math.max(16, duration / steps))
    }
  } finally {
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await client.detach()
  }
}

async function touchLongPress(page, x, y, ms = 560) {
  const client = await touchStart(page, x, y)
  try {
    await page.waitForTimeout(ms)
  } finally {
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await client.detach()
  }
}

async function scenarioGestures(browser, theme) {
  const { context, page, pageErrors } = await openStudio(browser, { theme })
  const toast = page.locator('[data-testid="status-toast"]')
  const thumbBar = page.locator('[data-testid="mobile-thumb-bar"]')
  const sheet = page.locator(SHEET)
  const quickMenu = page.locator('[data-testid="canvas-quick-menu"]')
  const row = page.locator('[data-testid="mobile-selection-row"]')
  const hud = page.locator('[data-testid="rotate-hud"]')
  const emptyX = 195
  const emptyY = 700
  const waitToastGone = async () => {
    try { await toast.waitFor({ state: 'hidden', timeout: 4500 }) } catch { /* timing only */ }
  }
  const openEmptyMenu = async (x = emptyX, y = emptyY) => {
    await touchLongPress(page, x, y)
    await visible(quickMenu, 'Long-press on empty canvas did not open the quick menu')
    return quickMenu
  }
  const openSelectionMenu = async () => {
    await touchLongPress(page, 135, 495)
    await visible(quickMenu, 'Long-press on the selected card did not open the quick menu')
    return quickMenu
  }
  const closeSheet = async () => {
    await page.waitForTimeout(360)
    await sheet.locator('.ns-top').getByRole('button', { name: 'Close panel' }).tap()
    await hidden(sheet, 'Sheet did not close')
    await page.waitForTimeout(330)
  }
  const menuRow = async (label) => {
    const item = page.getByRole('menuitem', { name: label, exact: true })
    await visible(item, `Quick menu has no "${label}" row`)
    const box = await item.boundingBox()
    assert(box && box.width >= 44 && box.height >= 44, `Quick menu row "${label}" is ${box?.width ?? 0}×${box?.height ?? 0}px, expected at least 44×44px`)
    return item
  }
  try {
    await page.evaluate(() => {
      window.__vibrations = []
      try {
        Object.defineProperty(navigator, 'vibrate', {
          configurable: true,
          value: (pattern) => { window.__vibrations.push(pattern); return true },
        })
      } catch { /* keep native vibrate */ }
    })

    const more = page.getByRole('button', { name: 'More studio actions', exact: true })
    const fitRow = page.getByRole('button', { name: /Fit Board/ })
    const zoomPercent = async () => {
      await more.tap()
      await visible(fitRow, 'More menu has no Fit Board row with the zoom value')
      const text = await fitRow.innerText()
      await more.tap()
      await page.waitForTimeout(80)
      const m = text.match(/(\d+)%/) 
      return m ? Number(m[1]) : 0
    }
    const clickMoreAction = async (name) => {
      await more.tap()
      const item = page.getByRole('button', { name, exact: true })
      await visible(item, `More menu has no ${name} row`)
      await item.tap()
      await page.waitForTimeout(100)
    }
    const viewportTransform = async () =>
      page.evaluate(() => document.querySelector('#board-svg > g')?.getAttribute('transform') ?? '')

    // 1. Empty-canvas drag pans; a tap does not select.
    const t0 = await viewportTransform()
    await touchDrag(page, emptyX, emptyY, emptyX - 80, emptyY - 24, { duration: 420, steps: 10 })
    await page.waitForTimeout(180)
    const t1 = await viewportTransform()
    assert(t1 && t1 !== t0, 'Empty-canvas drag did not change the viewport pan')
    assert((await quickMenu.isVisible().catch(() => false)) === false, 'Empty-canvas drag opened the quick menu')
    assert((await row.isVisible().catch(() => false)) === false, 'Empty-canvas drag left a selection row')
    assert((await sheet.isVisible().catch(() => false)) === false, 'Empty-canvas drag opened a sheet')
    await page.locator('[data-testid="thumb-bar-fit"]').tap()
    await page.waitForTimeout(320)
    await waitToastGone()
    const zFit = await zoomPercent()
    await clickMoreAction('Zoom in')
    await clickMoreAction('Zoom in')
    const zHigh = await zoomPercent()
    assert(zHigh > zFit, `Zoom in did not step away from fit (${zFit}% -> ${zHigh}%)`)

    // 2. Double-tap empty fits the board again.
    await page.touchscreen.tap(emptyX, emptyY)
    await page.waitForTimeout(90)
    await page.touchscreen.tap(emptyX, emptyY)
    await page.waitForTimeout(360)
    const zAfterDouble = await zoomPercent()
    assert(zAfterDouble < zHigh, `Double-tap empty did not fit (${zHigh}% -> ${zAfterDouble}%)`)
    await waitToastGone()

    // 3. Long-press empty opens the four-row menu; outside tap and Escape dismiss it.
    await openEmptyMenu()
    const emptyRows = ['Add text', 'Shapes', 'Frame', 'Fit']
    for (const label of emptyRows) await menuRow(label)
    const barBox = await thumbBar.boundingBox()
    const emptyMenuBox = await quickMenu.boundingBox()
    assert(barBox && emptyMenuBox && emptyMenuBox.y + emptyMenuBox.height <= barBox.y + 1, 'Empty quick menu overlaps the thumb bar')
    const addTextWord = page.locator('[data-testid="quick-menu-add-text-word-0"]')
    await visible(addTextWord, 'Quick menu Add text row label is not a tool-word canvas')
    await waitForAttr(addTextWord, 'data-ready', '1', 'Quick menu Add text word did not draw')
    const restWord = await wordPixelStats(addTextWord)
    assert(restWord && restWord.grey > 0 && restWord.colored === 0, 'Quick menu word should be grey at rest')
    const restRatio = contrastRatio(restWord.greyAvg, theme === 'dark' ? [23, 24, 27] : [255, 255, 255])
    assert(restRatio >= 4.5, `Quick menu word contrast is ${restRatio.toFixed(2)}:1, expected at least 4.5:1`)
    await page.screenshot({ path: shotPath(theme, 'phase3-web-gestures.png') })

    await page.touchscreen.tap(20, 300)
    await page.waitForTimeout(220)
    await hidden(quickMenu, 'Outside tap did not dismiss the quick menu')
    await openEmptyMenu()
    await page.keyboard.press('Escape')
    await hidden(quickMenu, 'Escape did not dismiss the quick menu')
    assert((await page.locator(TAG).first().isVisible()), 'Escape closed the editor instead of the quick menu')

    // 4. Each empty menu action works.
    await clickMoreAction('Zoom in')
    await clickMoreAction('Zoom in')
    const zBeforeMenuFit = await zoomPercent()
    await openEmptyMenu()
    await (await menuRow('Fit')).tap()
    await hidden(quickMenu, 'Fit row left the quick menu open')
    await page.waitForTimeout(320)
    const zMenuFit = await zoomPercent()
    assert(zMenuFit < zBeforeMenuFit, `Quick-menu Fit did not fit (${zBeforeMenuFit}% -> ${zMenuFit}%)`)

    await openEmptyMenu()
    await (await menuRow('Shapes')).tap()
    await visible(sheet, 'Shapes row did not open the Shapes sheet')
    await visible(sheet.getByRole('button', { name: 'Shapes', exact: true }), 'Shapes sheet has no Shapes tab')
    await hidden(quickMenu, 'Shapes row left the quick menu open')
    await closeSheet()

    await openEmptyMenu()
    await (await menuRow('Frame')).tap()
    await visible(sheet, 'Frame row did not open the Frame sheet')
    await visible(page.locator('[data-testid="frame-current-head"]'), 'Frame row did not show the Frame tab body')
    await hidden(quickMenu, 'Frame row left the quick menu open')
    await closeSheet()

    await openEmptyMenu()
    await (await menuRow('Add text')).tap()
    await hidden(quickMenu, 'Add text row left the quick menu open')
    await page.waitForTimeout(250)
    await touchLongPress(page, emptyX, emptyY, 560)
    await page.waitForTimeout(300)
    await hidden(quickMenu, 'Long-press still opens the menu while the Text tool is active')
    const barUndo = page.locator('[data-testid="thumb-bar-undo"]')
    assert(!(await barUndo.isDisabled()), 'Add text did not switch away from Select tool')
    await barUndo.tap()
    await page.waitForTimeout(320)
    await waitToastGone()
    // Return to Select before selecting the card (existing keyboard shortcut).
    await page.keyboard.press('v')
    await page.waitForTimeout(180)

    // 5. Long-press the selected card shows the selection menu with haptic.
    await page.touchscreen.tap(135, 495)
    await page.waitForTimeout(160)
    await visible(row, 'Selecting the card did not show the selection row')
    await visible(hud, 'Selecting one card did not show the rotate HUD')
    await page.waitForTimeout(450)
    await page.evaluate(() => { window.__vibrations.length = 0 })
    await openSelectionMenu()
    const selectionRows = ['Duplicate', 'Delete', 'Edit', 'Arrange']
    for (const label of selectionRows) await menuRow(label)
    const selectionMenuBox = await quickMenu.boundingBox()
    const rowBox = await row.boundingBox()
    assert(selectionMenuBox && rowBox && selectionMenuBox.y + selectionMenuBox.height <= rowBox.y + 1, `Selection quick menu overlaps the selection row (${JSON.stringify(selectionMenuBox)} vs ${JSON.stringify(rowBox)})`)
    const vibLong = await page.evaluate(() => window.__vibrations.slice())
    assert(vibLong.includes(8), `Long-press did not fire navigator.vibrate(8): ${JSON.stringify(vibLong)}`)

    // 6. Selection menu actions work.
    await (await menuRow('Edit')).tap()
    await visible(sheet, 'Edit row did not open the Inspector sheet')
    await hidden(hud, 'Rotate HUD stayed visible behind a sheet')
    await hidden(quickMenu, 'Edit row left the quick menu open')
    await closeSheet()
    await visible(hud, 'Rotate HUD did not return after closing a sheet')

    await openSelectionMenu()
    await (await menuRow('Arrange')).tap()
    await visible(sheet, 'Arrange row did not open the Layers sheet')
    await visible(page.locator('[data-testid="layers-frame-row"]'), 'Arrange row did not open Layers')
    await closeSheet()
    await visible(hud, 'Rotate HUD did not return after closing Layers')

    await openSelectionMenu()
    await (await menuRow('Duplicate')).tap()
    await hidden(quickMenu, 'Duplicate row left the quick menu open')
    await visible(toast.getByRole('button', { name: 'Undo', exact: true }), 'Duplicate row did not offer Undo')
    assert(/Duplicated/i.test(await toast.innerText()), 'Duplicate toast has the wrong message')
    await toast.getByRole('button', { name: 'Undo', exact: true }).tap()
    await page.waitForTimeout(320)
    await visible(hud, 'Rotate HUD did not return after undoing Duplicate')

    await openSelectionMenu()
    await (await menuRow('Delete')).tap()
    await hidden(quickMenu, 'Delete row left the quick menu open')
    await hidden(hud, 'Rotate HUD stayed visible after Delete removed the selection')
    await visible(toast.getByRole('button', { name: 'Undo', exact: true }), 'Delete row did not offer Undo')
    assert(/Deleted/i.test(await toast.innerText()), 'Delete toast has the wrong message')
    await toast.getByRole('button', { name: 'Undo', exact: true }).tap()
    await page.waitForTimeout(320)
    await visible(row, 'Selection row did not return after undoing Delete')
    await visible(hud, 'Rotate HUD did not return after undoing Delete')

    // 7. A touch 20px outside the SE corner resizes the card; Undo restores it.
    await waitToastGone()
    const seHandle = page.locator('[data-testid="selection-handle-se"]')
    const seBox0 = await seHandle.boundingBox()
    assert(seBox0, 'SE resize handle is missing from the selection chrome')
    const seCx0 = seBox0.x + seBox0.width / 2
    const seCy0 = seBox0.y + seBox0.height / 2
    await touchDrag(page, seCx0 + 20, seCy0, seCx0 + 20 + 48, seCy0 + 48, { duration: 460, steps: 10 })
    await page.waitForTimeout(280)
    const seBox1 = await seHandle.boundingBox()
    assert(seBox1, 'SE resize handle disappeared after resize')
    const seCx1 = seBox1.x + seBox1.width / 2
    const seCy1 = seBox1.y + seBox1.height / 2
    assert(seCx1 > seCx0 + 8 && seCy1 > seCy0 + 8, `Resize from 20px outside the corner did not grow the card (${seCx0.toFixed(1)},${seCy0.toFixed(1)} -> ${seCx1.toFixed(1)},${seCy1.toFixed(1)})`)
    await visible(toast.getByRole('button', { name: 'Undo', exact: true }), 'Resize did not offer Undo')
    await toast.getByRole('button', { name: 'Undo', exact: true }).tap()
    await page.waitForTimeout(320)
    const seBox2 = await seHandle.boundingBox()
    assert(seBox2 && Math.abs(seBox2.x + seBox2.width / 2 - seCx0) < 2 && Math.abs(seBox2.y + seBox2.height / 2 - seCy0) < 2, 'One Undo did not restore the resized card')

    // 8. Rotate HUD: 44px controls, slider drag with one Undo, +/-15 buttons, haptic.
    await waitToastGone()
    const slider = page.locator('[data-testid="rotate-slider"]')
    await visible(slider, 'Rotate slider is missing')
    for (const id of ['rotate-minus-15', 'rotate-plus-15']) {
      const button = page.locator(`[data-testid="${id}"]`)
      await visible(button, `Rotate button ${id} is missing`)
      const box = await button.boundingBox()
      assert(box && box.width >= 44 && box.height >= 44, `Rotate button ${id} is ${box?.width ?? 0}×${box?.height ?? 0}px, expected at least 44×44px`)
    }
    const sliderBox = await slider.boundingBox()
    assert(sliderBox && sliderBox.height >= 44, `Rotate slider touch height is ${sliderBox?.height ?? 0}px, expected at least 44px`)
    const rot0 = Number(await slider.inputValue())
    await page.evaluate(() => { window.__vibrations.length = 0 })
    await touchDrag(page, sliderBox.x + sliderBox.width / 2, sliderBox.y + sliderBox.height / 2, sliderBox.x + sliderBox.width / 2 + 24, sliderBox.y + sliderBox.height / 2, { duration: 520, steps: 12 })
    await page.waitForTimeout(300)
    const rot1 = Number(await slider.inputValue())
    assert(Math.abs(rot1 - rot0) > 5, `Rotate slider drag did not change rotation (${rot0} -> ${rot1})`)
    const vibSlider = await page.evaluate(() => window.__vibrations.slice())
    assert(vibSlider.length >= 1 && vibSlider.length <= 5, `Rotate slider fired ${vibSlider.length} haptics for one drag (${JSON.stringify(vibSlider)})`)
    await visible(toast.getByRole('button', { name: 'Undo', exact: true }), 'Rotate slider drag did not offer Undo')
    await toast.getByRole('button', { name: 'Undo', exact: true }).tap()
    await page.waitForTimeout(340)
    assert(Math.abs(Number(await slider.inputValue()) - rot0) < 0.6, 'One Undo did not restore the slider rotation')

    await page.locator('[data-testid="rotate-plus-15"]').tap()
    await page.waitForTimeout(220)
    assert(Math.abs(Number(await slider.inputValue()) - 15) < 0.6, '+15° button did not rotate to 15°')
    await page.locator('[data-testid="rotate-minus-15"]').tap()
    await page.waitForTimeout(220)
    assert(Math.abs(Number(await slider.inputValue())) < 0.6, '-15° button did not rotate back to 0°')
    await page.locator('[data-testid="rotate-plus-15"]').tap()
    await page.waitForTimeout(320)
    assert(Math.abs(Number(await slider.inputValue()) - 15) < 0.6, '+15° button did not set 15° before proof')
    const hudBox = await hud.boundingBox()
    const toastBox = await toast.boundingBox()
    assert(hudBox && toastBox && hudBox.y + hudBox.height <= toastBox.y + 1, 'Rotate HUD overlaps the Undo toast')
    assert(hudBox && rowBox && hudBox.y + hudBox.height < rowBox.y + 1, 'Rotate HUD overlaps the selection row')
    await page.screenshot({ path: shotPath(theme, 'phase3-web-rotate.png') })

    // 9. At 343px both the HUD and the quick menu stay inside the viewport.
    await page.setViewportSize({ width: 343, height: 844 })
    await page.waitForTimeout(380)
    const hudNarrow = await hud.boundingBox()
    assert(hudNarrow && hudNarrow.x >= -0.5 && hudNarrow.x + hudNarrow.width <= 343.5, `Rotate HUD leaves the 343px viewport: ${hudNarrow?.x ?? 0}..${(hudNarrow?.x ?? 0) + (hudNarrow?.width ?? 0)}`)
    await waitToastGone()
    await touchLongPress(page, 300, 600, 560)
    await visible(quickMenu, 'Long-press at 343px did not open the quick menu')
    const narrowMenu = await quickMenu.boundingBox()
    const narrowBar = await thumbBar.boundingBox()
    assert(narrowMenu && narrowMenu.x >= -0.5 && narrowMenu.x + narrowMenu.width <= 343.5, `Quick menu leaves the 343px viewport: ${narrowMenu?.x ?? 0}..${(narrowMenu?.x ?? 0) + (narrowMenu?.width ?? 0)}`)
    assert(narrowMenu && narrowBar && narrowMenu.y + narrowMenu.height <= narrowBar.y + 1, 'Quick menu overlaps the thumb bar at 343px')
    await page.keyboard.press('Escape')
    await hidden(quickMenu, 'Escape did not close the quick menu at 343px')

    assert(pageErrors.length === 0, `Page errors: ${pageErrors.join(' | ')}`)
  } finally {
    await context.close()
  }
}


async function scenarioRename(browser, theme) {
  const { context, page, pageErrors } = await openStudio(browser, { theme })
  const sheet = page.locator(SHEET)
  const input = page.locator('[data-testid="frame-name-input"]')
  const save = page.locator('[data-testid="frame-name-save"]')
  const cancel = page.locator('[data-testid="frame-name-cancel"]')
  const tag = page.locator(TAG).first()
  const toast = page.locator('[data-testid="status-toast"]')
  const waitNameFocus = async (message, selected = true) => {
    try {
      await page.waitForFunction(() => document.activeElement?.getAttribute('data-testid') === 'frame-name-input', null, { timeout: 3000 })
    } catch {
      throw new Error(message)
    }
    if (selected) {
      const sel = await input.evaluate((el) => ({ start: el.selectionStart, end: el.selectionEnd, len: el.value.length }))
      assert(sel.start === 0 && sel.end === sel.len, `Board name field is focused but not fully selected (${sel.start}..${sel.end}/${sel.len})`)
    }
  }
  const closeSheet = async () => {
    await page.waitForTimeout(330)
    await sheet.locator('.ns-top').getByRole('button', { name: 'Close panel' }).tap()
    await hidden(sheet, 'Sheet did not close')
  }
  try {
    const title = page.getByRole('button', { name: 'Board name and frame for My first board', exact: true })
    await visible(title, 'Phone title button is missing')
    await title.tap()
    await visible(sheet, 'Phone title did not open the Frame sheet')
    await visible(page.locator('[data-testid="frame-current-head"]'), 'Phone title did not open the Frame tab body')
    await waitNameFocus('Phone title did not focus the board name field')
    assert((await input.inputValue()) === 'My first board', `Board name field has the wrong value: "${await input.inputValue()}"`)
    assert((await input.getAttribute('maxlength')) === '60', 'Board name field maxlength is not 60')
    for (const [label, button] of [['Save', save], ['Cancel', cancel]]) {
      const box = await button.boundingBox()
      assert(box && box.width >= 44 && box.height >= 44, `${label} button is ${box?.width ?? 0}×${box?.height ?? 0}px, expected at least 44×44px`)
    }
    await input.fill('')
    assert(await save.isDisabled(), 'Save is enabled when the name field is empty')
    await input.fill('   ')
    assert(await save.isDisabled(), 'Save is enabled when the name field is only spaces')
    await input.fill('Samsung Galaxy Tab S9 Landscape')
    assert(!(await save.isDisabled()), 'Save is disabled with a changed board name')
    const titleStyle = await title.evaluate((el) => {
      const cs = getComputedStyle(el)
      return { fontSize: parseFloat(cs.fontSize), color: cs.color, fontWeight: cs.fontWeight }
    })
    assert(titleStyle.fontSize >= 15, `Phone title font size is ${titleStyle.fontSize}px, expected at least 15px`)
    await page.waitForTimeout(360)
    await page.screenshot({ path: shotPath(theme, 'phase3-web-rename.png') })
    await save.tap()
    await hidden(sheet, 'Save did not close the Frame sheet')
    const renamed = page.getByRole('button', { name: 'Board name and frame for Samsung Galaxy Tab S9 Landscape', exact: true })
    await visible(renamed, 'Save did not update the phone title')
    assert((await renamed.innerText()).trim() === 'Samsung Galaxy Tab S9 Landscape', 'Phone title text did not change to the new name')
    assert((await tag.locator('text').textContent()).trim() === 'SAMSUNG', `Tag chip did not update: "${(await tag.locator('text').textContent()).trim()}"`)
    await visible(toast.getByRole('button', { name: 'Undo', exact: true }), 'Rename did not offer Undo')
    assert(/Renamed board to Samsung Galaxy Tab S9 Landscape/i.test(await toast.innerText()), `Rename toast has the wrong message: "${await toast.innerText()}"`)
    await toast.getByRole('button', { name: 'Undo', exact: true }).tap()
    await page.waitForTimeout(260)
    await visible(title, 'Undo did not restore the old board name')
    assert((await tag.locator('text').textContent()).trim() === 'MY', 'Undo did not restore the tag chip text')

    await title.tap()
    await visible(sheet, 'Title did not reopen the Frame sheet')
    await waitNameFocus('Second title tap did not focus the board name field')
    await input.fill('Escape draft name')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(180)
    assert(await sheet.isVisible().catch(() => false), 'Escape closed the Frame sheet')
    assert((await input.inputValue()) === 'My first board', `Escape did not restore the board name field: "${await input.inputValue()}"`)
    assert((await page.evaluate(() => document.activeElement?.getAttribute('data-testid') || '')) !== 'frame-name-input', 'Escape did not remove focus from the name field')
    await input.fill('Cancel draft name')
    await cancel.tap()
    await page.waitForTimeout(160)
    assert(await sheet.isVisible().catch(() => false), 'Cancel closed the Frame sheet')
    assert((await input.inputValue()) === 'My first board', 'Cancel did not restore the board name field')
    await closeSheet()

    await tag.tap()
    await visible(sheet, 'Tag chip did not open the Frame sheet')
    await visible(input, 'Tag chip opened Frame without the name field')
    await page.waitForTimeout(180)
    assert((await page.evaluate(() => document.activeElement?.getAttribute('data-testid') || '')) !== 'frame-name-input', 'Opening Frame from the tag chip focused the name field')
    await closeSheet()
    assert(pageErrors.length === 0, `Page errors: ${pageErrors.join(' | ')}`)
  } finally {
    await context.close()
  }

  const desktop = await openStudio(browser, { theme, viewport: { width: 1024, height: 800 }, mobile: false, canvas: false })
  try {
    const { page } = desktop
    await page.locator('header button').filter({ hasText: 'My first board' }).first().click()
    const renameRow = page.getByRole('button', { name: 'Rename board...', exact: true })
    await visible(renameRow, 'Desktop board menu has no "Rename board..." row')
    await renameRow.click()
    await visible(page.locator(SHEET), 'Rename board... did not open the Frame sheet')
    await visible(page.locator('[data-testid="frame-name-input"]'), 'Desktop Frame tab has no name field')
    try {
      await page.waitForFunction(() => document.activeElement?.getAttribute('data-testid') === 'frame-name-input', null, { timeout: 3000 })
    } catch {
      throw new Error('Desktop Rename board... did not focus the name field')
    }
    const sel = await page.locator('[data-testid="frame-name-input"]').evaluate((el) => ({ start: el.selectionStart, end: el.selectionEnd, len: el.value.length }))
    assert(sel.start === 0 && sel.end === sel.len, 'Desktop Rename board... did not select the name')
    assert(desktop.pageErrors.length === 0, `Desktop page errors: ${desktop.pageErrors.join(' | ')}`)
  } finally {
    await desktop.context.close()
  }
}


async function scenarioSheetType(browser, theme) {
  const { context, page, pageErrors } = await openStudio(browser, { theme })
  const sheet = page.locator(SHEET)
  const scrim = page.locator('[data-testid="sheet-scrim"]')
  const body = page.locator('[data-testid="sheet-body"]')
  const title = page.getByRole('button', { name: 'Board name and frame for My first board', exact: true })
  const nameInput = page.locator('[data-testid="frame-name-input"]')
  const save = page.locator('[data-testid="frame-name-save"]')
  const typePath = () => path.join(outDir, `phase4-web-type-${theme}.png`)
  const checkContrast = (label, fg, bg, min = 4.5) => {
    const a = parseColor(fg)
    const b = parseColor(bg)
    assert(a && b, `${label} colors could not be parsed (${fg} on ${bg})`)
    const ratio = contrastRatio(a, b)
    assert(ratio >= min, `${label} contrast is ${ratio.toFixed(2)}:1, expected at least ${min}:1 (${fg} on ${bg})`)
    return ratio
  }
  try {
    await visible(title, 'Phone title button is missing')
    const tag = page.locator(TAG).first()
    const titleMetrics = await page.evaluate(() => {
      const btn = document.querySelector('button[aria-label^="Board name and frame"]')
      const span = document.querySelector('[data-testid="phone-board-title"]')
      const chip = document.querySelector('[data-testid^="artboard-tag-"]')
      const text = chip?.querySelector('text')
      const rects = chip?.querySelectorAll('rect') || []
      return {
        titleSize: parseFloat(getComputedStyle(span || btn).fontSize),
        titleColor: getComputedStyle(span || btn).color,
        titleMaxWidth: parseFloat(getComputedStyle(btn).maxWidth),
        canvasBg: getComputedStyle(document.body).backgroundColor,
        chipSize: text ? parseFloat(getComputedStyle(text).fontSize) : 0,
        chipFill: text?.getAttribute('fill') || '',
        chipBg: rects[1]?.getAttribute('fill') || '',
        chipText: (text?.textContent || '').trim(),
      }
    })
    assert(titleMetrics.titleSize >= 15, `Phone title font size is ${titleMetrics.titleSize}px, expected at least 15px`)
    assert(titleMetrics.titleMaxWidth >= 200 && titleMetrics.titleMaxWidth <= 230, `Phone title max width is ${titleMetrics.titleMaxWidth}px, expected about 56vw (218px)`)
    assert(titleMetrics.chipSize >= 11, `Tag chip font size is ${titleMetrics.chipSize}px, expected at least 11px`)
    assert(titleMetrics.chipText === 'MY', `Tag chip does not show the full first word: "${titleMetrics.chipText}"`)
    checkContrast('Phone title', titleMetrics.titleColor, titleMetrics.canvasBg)
    checkContrast('Tag chip', titleMetrics.chipFill, titleMetrics.chipBg)

    await tag.tap()
    await visible(sheet, 'Tag chip did not open the Frame sheet')
    await visible(nameInput, 'Frame sheet has no board name field')
    await page.waitForTimeout(360)
    const sheetBox = await sheet.boundingBox()
    const viewportH = await page.evaluate(() => document.documentElement.clientHeight)
    assert(sheetBox && Math.abs(sheetBox.height / viewportH - 0.5) <= 0.04, `Phone sheet opens at ${(((sheetBox?.height ?? 0) / viewportH) * 100).toFixed(1)}% height, expected about 50%`)
    await visible(scrim, 'Phone sheet has no scrim')
    const scrimBox = await scrim.boundingBox()
    assert(scrimBox && scrimBox.width >= 389 && scrimBox.height >= viewportH - 1, `Sheet scrim does not cover the phone viewport (${scrimBox?.width ?? 0}×${scrimBox?.height ?? 0})`)
    const dragHandle = page.getByRole('separator', { name: 'Resize panel' })
    await visible(dragHandle, 'Phone sheet drag handle is hidden')
    for (const control of await sheet.locator('.ns-top button').all()) {
      const box = await control.boundingBox()
      assert(box && box.width >= 44 && box.height >= 44, `Sheet top control is ${box?.width ?? 0}×${box?.height ?? 0}px, expected at least 44×44px`)
    }
    for (const control of await sheet.locator('.ns-tabs .ns-tab').all()) {
      if (!(await control.isVisible())) continue
      const box = await control.boundingBox()
      assert(box && box.height >= 44, `Sheet tab "${await controlName(control)}" is ${box?.height ?? 0}px tall, expected at least 44px`)
    }
    const metaMetrics = await sheet.evaluate((el) => {
      const meta = el.querySelector('.ns-title span')
      const currentMeta = el.querySelector('[data-testid="frame-current-head"] div:last-child')
      const chipName = el.querySelector('[data-testid="frame-current-head"] b')
      return {
        metaColor: meta ? getComputedStyle(meta).color : '',
        metaSize: meta ? parseFloat(getComputedStyle(meta).fontSize) : 0,
        metaBg: getComputedStyle(el).backgroundColor,
        currentMetaSize: currentMeta ? parseFloat(getComputedStyle(currentMeta).fontSize) : 0,
        chipNameSize: chipName ? parseFloat(getComputedStyle(chipName).fontSize) : 0,
      }
    })
    assert(metaMetrics.metaSize >= 11, `Sheet meta label font size is ${metaMetrics.metaSize}px, expected at least 11px`)
    assert(metaMetrics.currentMetaSize >= 11, `Frame header meta font size is ${metaMetrics.currentMetaSize}px, expected at least 11px`)
    assert(metaMetrics.chipNameSize >= 11, `Frame chip label font size is ${metaMetrics.chipNameSize}px, expected at least 11px`)
    checkContrast('Sheet meta label', metaMetrics.metaColor, metaMetrics.metaBg)
    await page.screenshot({ path: shotPath(theme, 'phase4-web-sheet.png') })

    await page.touchscreen.tap(120, 140)
    await hidden(sheet, 'Tapping the scrim did not close the sheet')
    await hidden(scrim, 'Scrim stayed visible after closing the sheet')

    // 24-character name fits the phone title without an ellipsis.
    await title.tap()
    await visible(sheet, 'Title did not open the Frame sheet')
    try {
      await page.waitForFunction(() => document.activeElement?.getAttribute('data-testid') === 'frame-name-input', null, { timeout: 3000 })
    } catch {
      throw new Error('Title did not focus the board name field')
    }
    const longName = 'Mobile Board 01234567890'
    assert(longName.length === 24, 'longName fixture is not 24 characters')
    await nameInput.fill(longName)
    await page.waitForTimeout(360)
    await save.tap()
    await hidden(sheet, 'Saving the long board name did not close the sheet')
    const renamedTitle = page.getByRole('button', { name: `Board name and frame for ${longName}`, exact: true })
    await visible(renamedTitle, 'Long board name did not reach the phone title')
    const titleSpan = page.locator('[data-testid="phone-board-title"]')
    const longMetrics = await titleSpan.evaluate((el) => ({
      text: (el.textContent || '').trim(),
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    }))
    assert(longMetrics.text === longName, `Phone title text is "${longMetrics.text}"`)
    assert(longMetrics.scrollWidth <= longMetrics.clientWidth + 1, `24-character title overflows horizontally (${longMetrics.scrollWidth} > ${longMetrics.clientWidth})`)
    assert(longMetrics.scrollHeight <= longMetrics.clientHeight + 1, `24-character title is clipped vertically (${longMetrics.scrollHeight} > ${longMetrics.clientHeight})`)

    await page.locator('[data-testid="corner-tools-button"]').tap()
    const toolsWheel = page.locator('[data-testid="corner-tools-wheel"]')
    await visible(toolsWheel, 'Tools wheel did not open for the caption check')
    const caption = page.locator('[data-testid="wheel-caption"]')
    await visible(caption, 'Tools wheel has no caption')
    const captionMetrics = await caption.evaluate((el) => ({
      color: getComputedStyle(el).color,
      opacity: getComputedStyle(el).opacity,
      canvasBg: getComputedStyle(document.body).backgroundColor,
    }))
    assert(Number(captionMetrics.opacity) === 1, `Wheel caption opacity is ${captionMetrics.opacity}, expected 1`)
    checkContrast('Wheel caption', captionMetrics.color, captionMetrics.canvasBg)
    await page.screenshot({ path: typePath() })
    await page.mouse.click(195, 560)
    await hidden(toolsWheel, 'Tools wheel did not close after the outside click')

    // Layers remembers its scroll offset between tabs.
    await page.locator('[data-testid="thumb-bar-layers"]').tap()
    await visible(sheet, 'Thumb bar Layers did not open the sheet')
    await visible(page.locator('[data-testid="layers-frame-row"]'), 'Layers tab did not open')
    await page.waitForTimeout(400)
    const scrolled = await body.evaluate((el) => {
      el.scrollTop = 120
      return el.scrollTop
    })
    assert(scrolled > 20, `Layers content did not scroll enough to test memory (scrollTop=${scrolled})`)
    const tabs = sheet.locator('.ns-tabs')
    await tabs.getByRole('button', { name: 'Frame', exact: true }).tap()
    await visible(nameInput, 'Frame tab did not open from Layers')
    await tabs.getByRole('button', { name: 'Layers', exact: true }).tap()
    await visible(page.locator('[data-testid="layers-frame-row"]'), 'Layers tab did not reopen')
    await page.waitForTimeout(200)
    const restored = await body.evaluate((el) => el.scrollTop)
    assert(Math.abs(restored - scrolled) <= 4, `Layers scroll offset was not restored (${scrolled} -> ${restored})`)
    await page.touchscreen.tap(120, 140)
    await hidden(sheet, 'Scrim tap did not close Layers')

    // Opening Layers with a far-down selected row reveals that row.
    let selectedOnCanvas = false
    for (const [x, y] of [[110, 260], [160, 305]]) {
      await page.touchscreen.tap(x, y)
      await page.waitForTimeout(240)
      if (await page.locator('[data-testid="mobile-selection-row"]').isVisible().catch(() => false)) {
        selectedOnCanvas = true
        break
      }
    }
    assert(selectedOnCanvas, 'Could not select a far-down board layer on the phone canvas')
    await page.locator('[data-testid="thumb-bar-layers"]').tap()
    await visible(sheet, 'Layers did not open for the selected-row reveal')
    await visible(page.locator('[data-testid="layers-frame-row"]'), 'Layers tab body missing for the selected-row reveal')
    await page.waitForTimeout(500)
    const reveal = await page.evaluate(() => {
      const bodyEl = document.querySelector('[data-testid="sheet-body"]')
      const row = document.querySelector('[data-layer-row][data-selected="true"]')
      if (!bodyEl || !row) return null
      const b = bodyEl.getBoundingClientRect()
      const r = row.getBoundingClientRect()
      return { scrollTop: bodyEl.scrollTop, rowTop: r.top, rowBottom: r.bottom, bodyTop: b.top, bodyBottom: b.bottom }
    })
    assert(reveal, 'Layers has no selected layer row')
    assert(reveal.scrollTop > 0, `Layers did not scroll to reveal the selected row (scrollTop=${reveal.scrollTop})`)
    assert(reveal.rowTop >= reveal.bodyTop - 1 && reveal.rowBottom <= reveal.bodyBottom + 1, `Selected layer row is outside the visible sheet body (${JSON.stringify(reveal)})`)

    // The same 50vh sheet and 44px controls fit at 343px.
    await page.touchscreen.tap(50, 120)
    await hidden(sheet, 'Scrim tap did not close Layers before the 343px check')
    await page.setViewportSize({ width: 343, height: 844 })
    await page.waitForTimeout(360)
    await tag.tap()
    await visible(sheet, 'Tag chip did not open the Frame sheet at 343px')
    await visible(nameInput, 'Frame name field is missing at 343px')
    await page.waitForTimeout(360)
    const narrowSheetBox = await sheet.boundingBox()
    assert(narrowSheetBox && narrowSheetBox.x >= -0.5 && narrowSheetBox.x + narrowSheetBox.width <= 343.5, `Sheet leaves the 343px viewport: ${narrowSheetBox?.x ?? 0}..${(narrowSheetBox?.x ?? 0) + (narrowSheetBox?.width ?? 0)}`)
    assert(Math.abs(narrowSheetBox.height / 844 - 0.5) <= 0.04, `Sheet opens at ${((narrowSheetBox.height / 844) * 100).toFixed(1)}% height at 343px`)
    for (const [label, loc] of [['name field', nameInput], ['Save', save], ['Cancel', page.locator('[data-testid="frame-name-cancel"]')]]) {
      const box = await loc.boundingBox()
      assert(box && box.x >= -0.5 && box.x + box.width <= 343.5, `${label} leaves the 343px viewport: ${JSON.stringify(box)}`)
      if (label !== 'name field') assert(box.height >= 44, `${label} is ${box.height}px tall at 343px, expected at least 44px`)
    }
    const narrowScrimBox = await scrim.boundingBox()
    assert(narrowScrimBox && narrowScrimBox.width >= 342, `Scrim does not cover the 343px viewport (${narrowScrimBox?.width ?? 0})`)
    await page.touchscreen.tap(50, 120)
    await hidden(sheet, 'Scrim tap did not close the sheet at 343px')
    assert(pageErrors.length === 0, `Page errors: ${pageErrors.join(' | ')}`)
  } finally {
    await context.close()
  }
}


async function scenarioGuide(browser, theme) {
  const steps = [
    ['Change the frame', 'Tap the title or Frame chip to pick a device frame.'],
    ['One-thumb bar', 'Undo, Redo, Fit, Layers and Frame sit at the bottom.'],
    ['Move the board', 'Drag empty canvas to pan. Double-tap to fit.'],
  ]
  const guide = (page) => page.locator('[data-testid="mobile-guide"]')
  const dialog = (page) => page.getByRole('dialog')
  const nextBtn = (page) => page.locator('[data-testid="guide-next"]')
  const skipBtn = (page) => page.locator('[data-testid="guide-skip"]')
  const waitPrimaryFocus = async (page, message) => {
    try {
      await page.waitForFunction(() => document.activeElement?.getAttribute('data-testid') === 'guide-next', null, { timeout: 3000 })
    } catch {
      throw new Error(message)
    }
  }
  const checkGuideMatrices = async (page) => {
    const metrics = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]')
      const backdrop = document.querySelector('[data-testid="mobile-guide"]')
      if (!dlg || !backdrop) return null
      const title = dlg.querySelector('[data-testid="guide-title"]')
      const body = dlg.querySelector('[data-testid="guide-body"]')
      const primary = dlg.querySelector('[data-testid="guide-next"]')
      const skip = dlg.querySelector('[data-testid="guide-skip"]')
      const cs = (el) => getComputedStyle(el)
      return {
        backdrop: backdrop.getBoundingClientRect().toJSON(),
        cardBg: cs(dlg).backgroundColor,
        titleColor: cs(title).color,
        titleSize: parseFloat(cs(title).fontSize),
        bodyColor: cs(body).color,
        bodySize: parseFloat(cs(body).fontSize),
        primaryColor: cs(primary).color,
        primaryBg: cs(primary).backgroundColor,
        skipColor: cs(skip).color,
        skipBg: cs(skip).backgroundColor,
        modal: dlg.getAttribute('aria-modal'),
        labelled: dlg.getAttribute('aria-labelledby'),
        titleId: title?.id || '',
      }
    })
    assert(metrics, 'Guide dialog metrics are missing')
    assert(metrics.modal === 'true', 'Guide dialog is not aria-modal')
    assert(metrics.labelled && metrics.labelled === metrics.titleId, 'Guide dialog is not labelled by its step title')
    assert(metrics.backdrop.width >= 389 && metrics.backdrop.height >= 843, `Guide backdrop does not cover the phone viewport (${metrics.backdrop.width}×${metrics.backdrop.height})`)
    const ratio = (label, fg, bg) => {
      const a = parseColor(fg)
      const b = parseColor(bg)
      assert(a && b, `${label} colors could not be parsed (${fg} on ${bg})`)
      const r = contrastRatio(a, b)
      assert(r >= 4.5, `${label} contrast is ${r.toFixed(2)}:1, expected at least 4.5:1`)
    }
    ratio('Guide title', metrics.titleColor, metrics.cardBg)
    ratio('Guide body', metrics.bodyColor, metrics.cardBg)
    ratio('Guide primary button', metrics.primaryColor, metrics.primaryBg)
    ratio('Guide skip button', metrics.skipColor, metrics.skipBg)
    return metrics
  }
  const assertButtons = async (page) => {
    for (const [label, loc] of [['Skip', skipBtn(page)], ['primary', nextBtn(page)]]) {
      const box = await loc.boundingBox()
      assert(box && box.width >= 44 && box.height >= 44, `Guide ${label} button is ${box?.width ?? 0}×${box?.height ?? 0}px, expected at least 44×44px`)
    }
  }

  const { context, page, pageErrors } = await openStudio(browser, { theme, freshGuide: true })
  try {
    await visible(dialog(page), 'Fresh phone visit did not show the first-run guide')
    await visible(guide(page), 'Guide backdrop is missing')
    await checkGuideMatrices(page)
    for (let i = 0; i < steps.length; i += 1) {
      const [title, body] = steps[i]
      await visible(dialog(page).getByText(title, { exact: true }), `Guide step ${i + 1} title is missing`)
      await visible(dialog(page).getByText(body, { exact: true }), `Guide step ${i + 1} body copy is wrong`)
      assert((await page.locator('[data-testid="guide-step"]').innerText()).trim() === `Step ${i + 1} of 3`, `Guide step counter is wrong on step ${i + 1}`)
      assert((await nextBtn(page).innerText()).trim() === (i === 2 ? 'Start' : 'Next'), `Guide primary button label is wrong on step ${i + 1}`)
      assert((await skipBtn(page).innerText()).trim() === 'Skip', 'Guide secondary button is not Skip')
      await assertButtons(page)
      await waitPrimaryFocus(page, `Guide primary button did not get focus on step ${i + 1}`)
      await checkGuideMatrices(page)
      if (i === 0) {
        await page.screenshot({ path: shotPath(theme, 'phase4-web-guide.png') })
      }
      if (i < steps.length - 1) {
        await nextBtn(page).tap()
        await page.waitForTimeout(160)
      }
    }
    await nextBtn(page).tap()
    await hidden(guide(page), 'Start did not close the guide')
    await page.waitForFunction(() => localStorage.getItem('ink-mobile-guide-v1') === 'done', null, { timeout: 2000 }).catch(() => {
      throw new Error('Start did not persist the guide done flag')
    })
    await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'application', null, { timeout: 2000 }).catch(() => {
      throw new Error('Guide did not return focus to the canvas after Start')
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await visible(page.locator(TAG).first(), 'Studio canvas did not load after reload', 15000)
    await page.waitForTimeout(350)
    await hidden(guide(page), 'Guide showed again after reload once marked done')
    assert(pageErrors.length === 0, `Page errors: ${pageErrors.join(' | ')}`)
  } finally {
    await context.close()
  }

  const esc = await openStudio(browser, { theme, freshGuide: true })
  try {
    await visible(dialog(esc.page), 'Fresh phone visit did not show the guide before Escape')
    await esc.page.keyboard.press('Escape')
    await hidden(guide(esc.page), 'Escape did not close the guide')
    const stored = await esc.page.evaluate(() => localStorage.getItem('ink-mobile-guide-v1'))
    assert(stored === 'done', `Escape did not mark the guide done (${stored})`)
    assert(esc.pageErrors.length === 0, `Escape context page errors: ${esc.pageErrors.join(' | ')}`)
  } finally {
    await esc.context.close()
  }

  const skipped = await openStudio(browser, { theme, freshGuide: true })
  try {
    await visible(dialog(skipped.page), 'Fresh phone visit did not show the guide before Skip')
    await skipBtn(skipped.page).tap()
    await hidden(guide(skipped.page), 'Skip did not close the guide')
    const stored = await skipped.page.evaluate(() => localStorage.getItem('ink-mobile-guide-v1'))
    assert(stored === 'done', `Skip did not mark the guide done (${stored})`)
    await skipped.page.reload({ waitUntil: 'domcontentloaded' })
    await visible(skipped.page.locator(TAG).first(), 'Studio canvas did not load after Skip reload', 15000)
    await skipped.page.waitForTimeout(300)
    await hidden(guide(skipped.page), 'Guide showed again after Skip + reload')
    assert(skipped.pageErrors.length === 0, `Skip context page errors: ${skipped.pageErrors.join(' | ')}`)
  } finally {
    await skipped.context.close()
  }

  const desktop = await openStudio(browser, { theme, viewport: { width: 1024, height: 800 }, mobile: false, canvas: true, freshGuide: true })
  try {
    await visible(desktop.page.locator(TAG).first(), 'Desktop studio did not load', 15000)
    await desktop.page.waitForTimeout(400)
    assert(!(await guide(desktop.page).isVisible().catch(() => false)), 'First-run guide showed on desktop')
    assert((await dialog(desktop.page).count()) === 0, 'Guide dialog exists in the desktop DOM')
    assert(desktop.pageErrors.length === 0, `Desktop page errors: ${desktop.pageErrors.join(' | ')}`)
  } finally {
    await desktop.context.close()
  }
}


async function scenarioReduced(browser, theme) {
  const { context, page, pageErrors } = await openStudio(browser, { theme, reducedMotion: 'reduce', freshGuide: true })
  const guide = page.locator('[data-testid="mobile-guide"]')
  const sheet = page.locator(SHEET)
  const timeMs = (value) => {
    const text = String(value).trim()
    if (text.endsWith('ms')) return parseFloat(text)
    if (text.endsWith('s')) return parseFloat(text) * 1000
    return parseFloat(text) || 0
  }
  try {
    await visible(page.getByRole('dialog'), 'Reduced-motion fresh visit did not show the guide')
    try {
      await page.waitForFunction(() => document.activeElement?.getAttribute('data-testid') === 'guide-next', null, { timeout: 3000 })
    } catch {
      throw new Error('Reduced-motion guide did not focus its primary button')
    }
    await page.keyboard.press('Enter')
    await page.waitForTimeout(140)
    assert((await page.locator('[data-testid="guide-step"]').innerText()).trim() === 'Step 2 of 3', 'Reduced-motion guide Next did not advance')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(140)
    await page.keyboard.press('Enter')
    await hidden(guide, 'Reduced-motion Start did not close the guide')

    await page.locator('[data-testid="corner-tools-button"]').tap()
    const toolsWheel = page.locator('[data-testid="corner-tools-wheel"]')
    await visible(toolsWheel, 'Tools wheel did not open under reduced motion')
    const wheelMotion = await toolsWheel.evaluate((el) => {
      const cs = getComputedStyle(el)
      return { name: cs.animationName, duration: cs.animationDuration, transition: cs.transitionDuration }
    })
    assert(wheelMotion.name === 'none' || timeMs(wheelMotion.duration) <= 50, `Wheel animation is not reduced under prefers-reduced-motion: ${JSON.stringify(wheelMotion)}`)
    await page.mouse.click(195, 560)
    await hidden(toolsWheel, 'Tools wheel did not close under reduced motion')

    const tag = page.locator(TAG).first()
    await tag.tap()
    await visible(sheet, 'Sheet did not open under reduced motion')
    await page.waitForTimeout(360)
    const sheetMotion = await sheet.evaluate((el) => {
      const cs = getComputedStyle(el)
      return { animation: cs.animationDuration, transition: cs.transitionDuration, height: el.getBoundingClientRect().height }
    })
    assert(timeMs(sheetMotion.animation) <= 50, `Sheet animation is not reduced under prefers-reduced-motion (${sheetMotion.animation})`)
    for (const part of String(sheetMotion.transition).split(',')) {
      assert(timeMs(part) <= 50, `Sheet transition is not reduced under prefers-reduced-motion (${sheetMotion.transition})`)
    }
    assert(Math.abs(sheetMotion.height / 844 - 0.5) <= 0.04, `Reduced-motion sheet height is ${sheetMotion.height}px, expected about 422px`)
    await page.touchscreen.tap(50, 120)
    await hidden(sheet, 'Scrim tap did not close the sheet under reduced motion')
    assert(pageErrors.length === 0, `Reduced-motion page errors: ${pageErrors.join(' | ')}`)
  } finally {
    await context.close()
  }
}

async function scenarioKeyboard(browser, theme) {
  const { context, page, pageErrors } = await openStudio(browser, { theme, freshGuide: true })
  const activeInfo = () => page.evaluate(() => {
    const el = document.activeElement
    return {
      testid: el?.getAttribute('data-testid') || '',
      label: el?.getAttribute('aria-label') || '',
      role: el?.getAttribute('role') || '',
      tag: el?.tagName || '',
      text: (el?.textContent || '').trim().slice(0, 60),
    }
  })
  const waitFocus = async (predicate, message, timeout = 3000) => {
    try {
      await page.waitForFunction(predicate, null, { timeout })
    } catch {
      throw new Error(message)
    }
  }
  const tabUntil = async (predicate, message, { max = 180, shift = false } = {}) => {
    for (let i = 0; i < max; i += 1) {
      await page.keyboard.press(shift ? 'Shift+Tab' : 'Tab')
      const info = await activeInfo()
      if (predicate(info)) return info
    }
    throw new Error(message)
  }
  const guide = page.locator('[data-testid="mobile-guide"]')
  const sheet = page.locator(SHEET)
  try {
    // Guide: Enter advances and starts; Escape/Skip covered in the guide check.
    await visible(page.getByRole('dialog'), 'Fresh keyboard visit did not show the guide')
    await waitFocus(() => document.activeElement?.getAttribute('data-testid') === 'guide-next', 'Guide primary button is not focused for keyboard use')
    assert(await page.evaluate(() => document.getElementById('root')?.hasAttribute('inert') === true), 'Guide does not mark the app background inert')
    await page.keyboard.press('Tab')
    assert((await activeInfo()).testid === 'guide-skip', 'Tab from the guide primary button did not wrap to Skip')
    await page.keyboard.press('Tab')
    assert((await activeInfo()).testid === 'guide-next', 'Tab from Skip did not move to the guide primary button')
    await page.keyboard.press('Shift+Tab')
    assert((await activeInfo()).testid === 'guide-skip', 'Shift+Tab from the guide primary button did not move to Skip')
    await page.keyboard.press('Shift+Tab')
    assert((await activeInfo()).testid === 'guide-next', 'Shift+Tab from Skip did not wrap to the guide primary button')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(140)
    assert((await page.locator('[data-testid="guide-step"]').innerText()).trim() === 'Step 2 of 3', 'Guide Enter did not advance to step 2')
    await waitFocus(() => document.activeElement?.getAttribute('data-testid') === 'guide-next', 'Guide primary button lost focus after step 2')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(140)
    assert((await page.locator('[data-testid="guide-step"]').innerText()).trim() === 'Step 3 of 3', 'Guide Enter did not advance to step 3')
    assert((await page.locator('[data-testid="guide-next"]').innerText()).trim() === 'Start', 'Guide last primary button is not Start')
    await page.keyboard.press('Enter')
    await hidden(guide, 'Guide Start did not close under keyboard use')
    assert(await page.evaluate(() => !document.getElementById('root')?.hasAttribute('inert')), 'Guide left the app inert after closing')
    await waitFocus(() => document.activeElement?.getAttribute('role') === 'application', 'Guide did not return focus to the canvas after keyboard Start')

    // Quick menu: Shift+F10 opens it with the first row focused; Escape returns to canvas; Tab+Enter activates Fit.
    await page.keyboard.press('Shift+F10')
    const menu = page.locator('[data-testid="canvas-quick-menu"]')
    await visible(menu, 'Shift+F10 did not open the quick menu on the phone canvas')
    await waitFocus(() => {
      const el = document.activeElement
      return el?.getAttribute('role') === 'menuitem' && (el.getAttribute('data-testid') || '').startsWith('quick-menu-')
    }, 'Quick menu did not focus its first row')
    const firstRow = await activeInfo()
    assert(firstRow.testid === 'quick-menu-add-text', `Quick menu first focused row is ${firstRow.testid}, expected quick-menu-add-text`)
    await page.keyboard.press('Escape')
    await hidden(menu, 'Escape did not close the quick menu from the keyboard')
    await waitFocus(() => document.activeElement?.getAttribute('role') === 'application', 'Quick menu Escape did not return focus to the canvas')
    await page.keyboard.press('Shift+F10')
    await visible(menu, 'Shift+F10 did not reopen the quick menu')
    await waitFocus(() => document.activeElement?.getAttribute('role') === 'menuitem', 'Quick menu did not focus a row on reopen')
    for (let i = 0; i < 3; i += 1) await page.keyboard.press('Tab')
    const fitRow = await activeInfo()
    assert(fitRow.testid === 'quick-menu-fit', `Quick menu Tab order reached ${fitRow.testid}, expected quick-menu-fit`)
    await page.keyboard.press('Enter')
    await hidden(menu, 'Enter on the Fit quick-menu row did not close the menu')
    await page.waitForTimeout(420)

    // Rename: Tab to the title, Enter opens Frame with the name focused, type, Tab to Save, Enter commits.
    await tabUntil((info) => info.label === 'Board name and frame for My first board', 'Keyboard Tab did not reach the phone title')
    await page.keyboard.press('Enter')
    await visible(sheet, 'Enter on the phone title did not open the Frame sheet')
    await waitFocus(() => document.activeElement?.getAttribute('data-testid') === 'frame-name-input', 'Frame name field was not focused after keyboard-open')
    await page.keyboard.type('Keyboard renamed board')
    await page.keyboard.press('Tab')
    const saveFocus = await activeInfo()
    assert(saveFocus.testid === 'frame-name-save', `Tab from the name field reached ${saveFocus.testid}, expected frame-name-save`)
    await page.keyboard.press('Enter')
    await hidden(sheet, 'Enter on Save did not close the Frame sheet')
    const renamedTitle = page.getByRole('button', { name: 'Board name and frame for Keyboard renamed board', exact: true })
    await visible(renamedTitle, 'Keyboard rename did not update the phone title')
    await page.waitForTimeout(420)

    // Selection More: selecting the card, then Tab to More, Enter opens, Tab reaches a row, Escape closes.
    await page.touchscreen.tap(135, 495)
    await visible(page.locator('[data-testid="mobile-selection-row"]'), 'Selecting the card did not show the selection row')
    await page.waitForTimeout(180)
    await tabUntil((info) => info.label === 'More selection actions', 'Keyboard Tab did not reach the selection More button')
    await page.keyboard.press('Enter')
    const selMenu = page.getByRole('menu', { name: 'Selection actions', exact: true })
    await visible(selMenu, 'Enter on selection More did not open its menu')
    await page.keyboard.press('Tab')
    const menuFocus = await activeInfo()
    assert(menuFocus.role === 'menuitem', `Tab from selection More reached role ${menuFocus.role}, expected menuitem`)
    assert(await selMenu.getByRole('menuitem').first().evaluate((el) => el === document.activeElement), 'Selection More menu did not move focus to its first item')
    await page.keyboard.press('Escape')
    await hidden(selMenu, 'Escape did not close the selection More menu')

    // Sheet scrim: open Frame from the title, wait past the ghost-click guard, Shift+Tab to the scrim, Enter closes.
    await tabUntil((info) => info.label === 'Board name and frame for Keyboard renamed board', 'Keyboard Tab did not reach the renamed title')
    await page.keyboard.press('Enter')
    await visible(sheet, 'Enter on the renamed title did not open the Frame sheet')
    await waitFocus(() => document.activeElement?.getAttribute('data-testid') === 'frame-name-input', 'Frame name field was not focused for the scrim check')
    await page.waitForTimeout(380)
    await tabUntil((info) => info.testid === 'sheet-scrim', 'Shift+Tab did not reach the sheet scrim', { max: 80, shift: true })
    await page.keyboard.press('Enter')
    await hidden(sheet, 'Enter on the sheet scrim did not close the sheet')
    assert(pageErrors.length === 0, `Keyboard page errors: ${pageErrors.join(' | ')}`)
  } finally {
    await context.close()
  }
}

const SCENARIOS = { frame: scenarioFrame, wheels: scenarioWheels, thumbbar: scenarioThumbBar, gestures: scenarioGestures, rename: scenarioRename, sheettype: scenarioSheetType, guide: scenarioGuide, reduced: scenarioReduced, keyboard: scenarioKeyboard }
const selected = only ? Object.keys(SCENARIOS).filter((name) => only.includes(name)) : Object.keys(SCENARIOS)
if (selected.length === 0) {
  console.error(`No scenario matches --only ${only?.join(',')}. Known: ${Object.keys(SCENARIOS).join(', ')}`)
  process.exit(2)
}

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
const chromiumPath = await findChromium()
if (!chromiumPath) {
  console.error('No Chromium found. Run `npx playwright-core install chromium` or set CHROME_PATH.')
  process.exit(2)
}
await mkdir(outDir, { recursive: true })
const response = await fetch(`${base}/`).catch(() => null)
if (!response?.ok) {
  console.error(`The dev host is not answering at ${base}. Start \`npm run dev\` or check --base.`)
  process.exit(2)
}

const browser = await chromium.launch({
  executablePath: chromiumPath,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
})
let failed = 0
for (const theme of THEMES) {
  for (const name of selected) {
    try {
      await SCENARIOS[name](browser, theme)
      console.log(`PASS ${name} [${theme}]`)
    } catch (error) {
      failed += 1
      console.error(`FAIL ${name} [${theme}]: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
}
await browser.close()
process.exit(failed === 0 ? 0 : 1)
