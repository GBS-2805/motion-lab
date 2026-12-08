import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
const context = await browser.newContext({ viewport: { width: 343, height: 900 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'light' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Catalogue' }).first().tap()
const card = page.locator('[data-catalogue-item][data-studio-item="beui-context-menu"]').first()
await card.scrollIntoViewIfNeeded()
await page.waitForTimeout(2500)
await card.screenshot({ path: 'artifacts/cm-card.png' })
const box = await card.locator('button').first().boundingBox()
await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
await page.waitForTimeout(200)
await card.locator('button').first().evaluate((el, p) => {
  const init = { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, pointerType: 'touch', pointerId: 1, isPrimary: true, buttons: 1 }
  el.dispatchEvent(new PointerEvent('pointerdown', init))
  setTimeout(() => el.dispatchEvent(new PointerEvent('pointerup', { ...init, buttons: 0 })), 700)
}, { x: box.x + box.width / 2, y: box.y + box.height / 2 })
await page.waitForTimeout(1200)
console.log(JSON.stringify(await page.evaluate(() => {
  const m = [...document.querySelectorAll('[role="menu"]')].filter((e) => e.getBoundingClientRect().width > 1)
  return m.map((e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width) } })
})))
await page.screenshot({ path: 'artifacts/cm-open.png' })
await browser.close()
