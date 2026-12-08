import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] })
const context = await browser.newContext({ viewport: { width: 343, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'light' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1200)
await page.getByRole('button', { name: 'Catalogue' }).first().click()
await page.waitForTimeout(2500)
const card = page.locator('[data-catalogue-item][data-studio-item="blocksso-dashboard-01"]').first()
await card.scrollIntoViewIfNeeded()
await page.waitForTimeout(4000)
const triggers = card.locator('[aria-haspopup], [role="combobox"]')
const n = await triggers.count()
console.log('triggers', n)
for (let i = 0; i < n; i++) {
  const t = triggers.nth(i)
  const label = (await t.getAttribute('aria-label')) || (await t.textContent() || '').trim().slice(0, 20)
  const vis = await t.isVisible()
  const box = await t.boundingBox()
  console.log(i, JSON.stringify({ label, vis, box: box && { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height) }, expanded: await t.getAttribute('aria-expanded') }))
  if (box) {
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForTimeout(700)
    const surf = await page.evaluate(() => [...document.querySelectorAll('[role="menu"], [role="dialog"], [role="listbox"]')].map((el) => { const r = el.getBoundingClientRect(); return { role: el.getAttribute('role'), y: Math.round(r.y), x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height), txt: (el.textContent||'').trim().slice(0, 20) } }))
    console.log('   surfaces', JSON.stringify(surf))
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
  }
}
await browser.close()
