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

async function openStudio(browser, { theme, viewport = PHONE, mobile = true, canvas = true, reducedMotion = 'no-preference' }) {
  const context = await browser.newContext({
    viewport,
    hasTouch: mobile,
    isMobile: mobile,
    deviceScaleFactor: 1,
    colorScheme: theme,
    reducedMotion,
  })
  await context.addInitScript(({ theme: nextTheme, canvas: nextCanvas }) => {
    try {
      localStorage.setItem('lab:theme', nextTheme)
      if (nextCanvas) sessionStorage.setItem('ink-studio-restore-nav', 'canvas')
    } catch { /* storage off */ }
  }, { theme, canvas })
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
    await page.waitForTimeout(150)
    await boardOptions.tap()
    await visible(page.locator('#artboard-panel'), 'Board options did not open ArtboardPanel')
    await hidden(sheet, 'Frame sheet did not close before opening Board options')
    await page.getByRole('button', { name: 'Close artboard options' }).tap()
    await hidden(page.locator('#artboard-panel'), 'ArtboardPanel did not close')

    await page.getByRole('button', { name: 'More studio actions' }).tap()
    const layersRow = page.getByRole('button', { name: 'Layers', exact: true })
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

    const zoomFit = page.getByRole('button', { name: 'Zoom to fit', exact: true })
    await zoomFit.tap()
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
    await hidden(zoomFit, 'Bottom zoom controls stayed visible in Focus mode')
    await hidden(page.getByRole('button', { name: 'Undo', exact: true }), 'Bottom undo control stayed visible in Focus mode')
    await hidden(add, 'Compact Add button stayed visible in Focus mode')
    await hidden(tools, 'Compact Tools button stayed visible in Focus mode')
    await hidden(toast, 'Toast stayed visible in Focus mode')
    await page.screenshot({ path: shotPath(theme, 'phase2-web-focus.png') })

    await exit.tap()
    await visible(more, 'Exiting Focus mode did not restore the top bar')
    await visible(page.locator(TAG).first(), 'Exiting Focus mode did not restore the tag chips')
    await visible(add, 'Exiting Focus mode did not restore the compact Add button')
    await visible(tools, 'Exiting Focus mode did not restore the compact Tools button')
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

const SCENARIOS = { frame: scenarioFrame, wheels: scenarioWheels }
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
