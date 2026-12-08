import { chromium } from 'playwright-core'
const browser = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox','--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 343, height: 844 } })
page.setDefaultTimeout(120000)
await page.addInitScript(() => {
  window.__errs = []
  addEventListener('error', (e) => window.__errs.push({ kind: 'error', msg: e.message, file: e.filename, line: e.lineno, col: e.colno, stack: e.error?.stack?.slice(0, 400) ?? null }))
  addEventListener('unhandledrejection', (e) => window.__errs.push({ kind: 'rejection', reason: String(e.reason), stack: e.reason?.stack?.slice(0, 400) ?? null }))
})
page.on('console', (m) => { if (m.type() === 'error') console.log('console-error', m.text().slice(0, 300)) })
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1200)
await page.getByRole('button', { name: 'Catalogue', exact: true }).first().evaluate((el) => el.click())
await page.waitForTimeout(800)
await page.evaluate(async ({ start, end }) => {
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
  const tab = () => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Catalogue')
  for (let i = start; i < end; i += 1) {
    tab()?.click()
    await frame()
    const card = document.querySelectorAll('[data-catalogue-item]')[i]
    const add = card && [...card.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Add to editor')
    if (add) add.click()
    await frame()
  }
}, { start: 360, end: 420 })
await page.getByRole('button', { name: 'Editor', exact: true }).first().evaluate((el) => el.click())
await page.waitForTimeout(1200)
const rows = page.locator('main [data-studio-block]')
const total = await rows.count()
for (const width of [320, 430]) {
  await page.setViewportSize({ width, height: 844 })
  await page.waitForTimeout(400)
  for (let i = 0; i < total; i += 1) {
    const row = rows.nth(i)
    await row.evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }))
    await page.waitForTimeout(250)
  }
}
const errs = await page.evaluate(() => window.__errs)
console.log('rows', total, 'errors', errs.length)
console.log(JSON.stringify(errs.slice(0, 10), null, 1))
await browser.close()
