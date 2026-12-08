import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 343, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Catalogue' }).first().click()
await page.waitForTimeout(3000)
const card = page.locator('[data-catalogue-item][data-studio-item="blocksso-dashboard-01"]').first()
await card.scrollIntoViewIfNeeded()
await page.waitForTimeout(6000)
await page.screenshot({ path: '/tmp/viewport.png', timeout: 60000 })
const info = await page.evaluate(() => {
  const fixed = []
  for (const el of document.querySelectorAll('body *')) {
    const s = getComputedStyle(el)
    if (s.position === 'fixed' && el.getBoundingClientRect().width > 200 && el.getBoundingClientRect().height > 200) {
      const r = el.getBoundingClientRect()
      fixed.push({ cls: (el.className || '').toString().slice(0, 70), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), z: s.zIndex, vis: s.visibility })
    }
  }
  return fixed.slice(0, 12)
})
console.log(JSON.stringify(info, null, 1))
await browser.close()
