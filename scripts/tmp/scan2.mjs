import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const theme = process.argv[2] || 'dark'
const start = Number(process.argv[3] || 0)
const count = Number(process.argv[4] || 200)
const context = await browser.newContext({ viewport: { width: 343, height: 780 }, isMobile: true, hasTouch: true, colorScheme: theme })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Catalogue' }).first().click()
await page.waitForTimeout(3500)
const cards = await page.locator('[data-catalogue-item]').all()
const end = Math.min(start + count, cards.length)
const out = []
for (let i = start; i < end; i++) {
  const c = cards[i]
  await c.scrollIntoViewIfNeeded()
  await page.waitForTimeout(650)
  const r = await c.evaluate((el) => {
    const f = el.querySelector('[data-preview-frame]')
    if (!f) return { id: el.getAttribute('data-studio-item'), missing: true }
    return {
      id: el.getAttribute('data-studio-item'),
      nodes: f.querySelectorAll('*').length,
      media: f.querySelectorAll('canvas,img,svg,video').length,
      text: (f.textContent || '').trim().length,
      noPrev: !!el.querySelector('[data-no-preview]'),
      h: Math.round(f.getBoundingClientRect().height),
      placeholder: (f.textContent || '').includes('needs its own demo props'),
    }
  })
  out.push(r)
}
const blank = out.filter((r) => !r.noPrev && !r.missing && r.nodes < 3 && r.media === 0 && r.h < 10)
console.log(JSON.stringify({ theme, start, end, blank: blank.map((b) => b.id), zeroHeight: out.filter((r) => r.h === 0).map((r) => r.id), placeholder: out.filter((r) => r.placeholder).map((r) => r.id) }))
await browser.close()
