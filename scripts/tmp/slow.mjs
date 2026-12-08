import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 343, height: 780 }, isMobile: true, hasTouch: true, colorScheme: 'dark' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Catalogue' }).first().click()
await page.waitForTimeout(4000)
const limit = Number(process.argv[2] || 80)
const out = []
const cards = await page.locator('[data-catalogue-item]').all()
for (let i = 0; i < Math.min(limit, cards.length); i++) {
  const c = cards[i]
  await c.scrollIntoViewIfNeeded()
  await page.waitForTimeout(900)
  const r = await c.evaluate((el) => {
    const f = el.querySelector('[data-preview-frame]')
    return {
      id: el.getAttribute('data-studio-item'),
      nodes: f.querySelectorAll('*').length,
      media: f.querySelectorAll('canvas,img,svg,video').length,
      text: (f.textContent || '').trim().length,
      noPrev: !!el.querySelector('[data-no-preview]'),
      h: Math.round(f.getBoundingClientRect().height),
    }
  })
  out.push(r)
}
const blank = out.filter((r) => !r.noPrev && r.nodes < 3 && r.media === 0 && r.h < 10)
console.log(JSON.stringify({ checked: out.length, blank: blank.map((b) => b.id), zeroHeight: out.filter((r) => r.h === 0).map((r) => r.id) }))
await browser.close()
