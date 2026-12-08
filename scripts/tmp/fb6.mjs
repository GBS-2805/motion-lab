import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox'] })
const context = await browser.newContext({ viewport: { width: 343, height: 900 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: 'light' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Catalogue' }).first().tap()
const card = page.locator('[data-catalogue-item][data-studio-item="beui-feedback-widget"]').first()
await card.scrollIntoViewIfNeeded()
await page.waitForTimeout(2500)
await card.locator('[aria-haspopup], [role="combobox"]').first().tap()
await page.waitForTimeout(900)
console.log(JSON.stringify(await page.evaluate(() => {
  const ta = document.querySelector('textarea')
  let p = ta.parentElement
  for (let i = 0; i < 6 && p; i += 1) {
    const s = getComputedStyle(p); const r = p.getBoundingClientRect()
    if (r.width > 160 && r.height > 100) return { i, left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), cls: (p.className||'').slice(0,60), bg: s.backgroundColor }
    p = p.parentElement
  }
  return 'none'
})))
await browser.close()
