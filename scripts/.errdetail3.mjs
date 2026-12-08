import { chromium } from 'playwright-core'
const browser = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox','--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 343, height: 844 } })
page.setDefaultTimeout(120000)
let phase = 'boot'
const pageErrors = []
const consoleErrors = []
page.on('pageerror', (e) => pageErrors.push({ phase, type: e?.constructor?.name, msg: String(e).slice(0, 100) }))
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push({ phase, text: m.text().slice(0, 100) }) })
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1200)
await page.getByRole('button', { name: 'Catalogue', exact: true }).first().evaluate((el) => el.click())
await page.waitForTimeout(800)
phase = 'seed'
await page.evaluate(async ({ start, end }) => {
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
  const tab = () => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Catalogue')
  for (let i = start; i < end; i += 1) {
    tab()?.click(); await frame()
    const card = document.querySelectorAll('[data-catalogue-item]')[i]
    const add = card && [...card.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Add to editor')
    if (add) add.click(); await frame()
  }
}, { start: 360, end: 420 })
await page.getByRole('button', { name: 'Editor', exact: true }).first().evaluate((el) => el.click())
await page.waitForTimeout(1500)
phase = 'measure'
const rows = page.locator('main [data-studio-block]')
const total = await rows.count()
for (const width of [320, 430]) {
  await page.setViewportSize({ width, height: 844 })
  await page.waitForTimeout(400)
  for (let i = 0; i < total; i += 1) {
    await rows.nth(i).evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }))
    await page.waitForTimeout(250)
  }
}
console.log('rows', total)
console.log('pageErrors', pageErrors.length, JSON.stringify(pageErrors.slice(0, 8)))
console.log('consoleErrors', consoleErrors.length, JSON.stringify(consoleErrors.slice(0, 12)))
await browser.close()
