import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 343, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1200)
await page.getByRole('button', { name: 'Catalogue' }).first().click()
await page.waitForTimeout(2500)
const card = page.locator('[data-catalogue-item][data-studio-item="blocksso-dashboard-01"]').first()
await card.scrollIntoViewIfNeeded()
await page.waitForTimeout(4000)
const out = await card.evaluate((el) => {
  const f = el.querySelector('[data-preview-frame]')
  const pick = (sel, n = 4) => [...f.querySelectorAll(sel)].slice(0, n).map((x) => { const r = x.getBoundingClientRect(); return { t: Math.round(r.top), l: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), pos: getComputedStyle(x).position, txt: (x.textContent||'').trim().slice(0,18) } })
  return {
    frame: (() => { const r = f.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) } })(),
    wrapper: pick('[data-slot="sidebar-wrapper"]', 1),
    header: pick('header', 1),
    inset: pick('[data-slot="sidebar-inset"]', 1),
    h2: pick('h2', 3),
    abs: pick('[class*="absolute"]', 5),
  }
})
console.log(JSON.stringify(out, null, 1))
await browser.close()
