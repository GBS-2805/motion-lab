import { chromium } from 'playwright-core'
const browser = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox','--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 343, height: 844 } })
page.setDefaultTimeout(120000)
let t = 0
const mark = () => `${Date.now() % 100000}`
page.on('pageerror', (e) => console.log('PAGEERROR', mark(), 'name:', e?.name, 'msg:', String(e).slice(0,120), 'stack:', (e?.stack ?? '').split('\n')[0]))
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', mark(), JSON.stringify(m.args().map(a => { try { return a.jsonValue ? 'arg' : 'x' } catch { return 'x' } })), m.text().slice(0, 80)) })
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1200)
await page.getByRole('button', { name: 'Catalogue', exact: true }).first().evaluate((el) => el.click())
await page.waitForTimeout(800)
await page.evaluate(async ({ start, end }) => {
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()))
  const tab = () => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Catalogue')
  for (let i = start; i < end; i += 1) {
    tab()?.click(); await frame()
    const card = document.querySelectorAll('[data-catalogue-item]')[i]
    const add = card && [...card.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Add to editor')
    if (add) add.click(); await frame()
  }
}, { start: 380, end: 390 })
await page.getByRole('button', { name: 'Editor', exact: true }).first().evaluate((el) => el.click())
await page.waitForTimeout(4000)
console.log('done')
await browser.close()
