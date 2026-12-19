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

async function openStudio(browser, { theme, viewport = PHONE, mobile = true, canvas = true }) {
  const context = await browser.newContext({
    viewport,
    hasTouch: mobile,
    isMobile: mobile,
    deviceScaleFactor: 1,
    colorScheme: theme,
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

    await page.getByRole('button', { name: 'iPhone 16 Pro', exact: true }).tap()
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

    await boardOptions.tap()
    await visible(page.locator('#artboard-panel'), 'Board options did not open ArtboardPanel')
    await hidden(sheet, 'Frame sheet did not close before opening Board options')
    await page.getByRole('button', { name: 'Close artboard options' }).tap()
    await hidden(page.locator('#artboard-panel'), 'ArtboardPanel did not close')

    await page.getByRole('button', { name: 'More studio actions' }).tap()
    await page.getByRole('button', { name: 'Layers', exact: true }).tap()
    const layerFrameRow = page.locator('[data-testid="layers-frame-row"]')
    await visible(layerFrameRow, 'Layers tab has no Frame shortcut row')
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

const SCENARIOS = { frame: scenarioFrame }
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
