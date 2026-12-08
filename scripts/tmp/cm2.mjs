import { chromium } from 'playwright-core'
const exe = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] })
const context = await browser.newContext({ viewport: { width: 343, height: 900 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: 'light' })
const page = await context.newPage()
await page.goto('http://127.0.0.1:3000/lab', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Catalogue' }).first().tap()
const card = page.locator('[data-catalogue-item][data-studio-item="beui-context-menu"]').first()
await card.scrollIntoViewIfNeeded()
await page.waitForTimeout(2500)
const box = await card.locator('button').first().boundingBox()
await card.locator('button').first().evaluate((el, p) => {
  el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, button: 2 }))
}, { x: box.x + box.width / 2, y: box.y + box.height / 2 })
await page.waitForTimeout(900)
console.log(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role="menu"]')].map((e) => {
  const r = e.getBoundingClientRect(); const s = getComputedStyle(e)
  return { top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), pos: s.position, cls: e.className.toString().slice(0, 60), tag: e.tagName }
}))))
await browser.close()
