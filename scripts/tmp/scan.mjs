import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const theme = process.argv[2] || 'light'
const context = await browser.newContext({ viewport: { width: 343, height: 780 }, isMobile: true, hasTouch: true, colorScheme: theme })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Catalogue' }).first().click()
await page.waitForTimeout(4000)
const total = await page.locator('[data-catalogue-item]').count()
for (let y = 0; y < 360000; y += 2400) {
  await page.evaluate((v) => window.scrollTo(0, v), y)
  await page.waitForTimeout(230)
}
await page.waitForTimeout(12000)
const rows = await page.evaluate(() => [...document.querySelectorAll('[data-catalogue-item]')].map((c) => {
  const f = c.querySelector('[data-preview-frame]')
  return {
    id: c.getAttribute('data-studio-item'),
    noPrev: !!c.querySelector('[data-no-preview]'),
    nodes: f ? f.querySelectorAll('*').length : 0,
    media: f ? f.querySelectorAll('canvas,img,svg,video,iframe').length : 0,
    text: f ? (f.textContent || '').trim().length : 0,
    h: f ? Math.round(f.getBoundingClientRect().height) : 0,
  }
}))
const blank = rows.filter((r) => !r.noPrev && r.nodes < 3 && r.media === 0)
const noPrev = rows.filter((r) => r.noPrev).map((r) => r.id)
console.log(JSON.stringify({ theme, total, blank: blank.map((b) => b.id), noPrev }, null, 1))
await browser.close()
